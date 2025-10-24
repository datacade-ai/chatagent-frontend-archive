import { ConversationQueue, ConversationQueueStatus, getConversationQueueManager } from "../models/conversation-queue.repository";
import { getConversationQueueUserLedgerManager } from "../models/conversation-queue-user-ledger";
import { conversationService } from "./conversation.service";
import { Conversation, ConversationChannel, ConversationHandoverBy, ConversationStatus } from "../models/conversation.repository";
import { getOrganizationManager } from "../models/organization.repository";
import { APISource } from "@/enum/api.channel.enum";
import { userService } from "./user.service";
import { supabaseChannels } from "../models/supabase.channels";
import { conversationTagService } from "./conversation-tag.service";
import { ConversationTransferLog, getConversationTransferLogManager, LogAction } from "../models/conversation_transfer_log.repository";
import { User, UserRole, UserStatus  } from "../models/user.repository";
import { inngest } from "@/inngest/client";
import { promise } from "zod";
import { createAdminClient } from "../../../supabase/server";
// import { supabase } from "../../../supabase/supabase";


interface OfferConversationData {
    userId: string;
    conversationQueue:ConversationQueue;
    organizationId: string;
    timeInSeconds: number;
}

class ConversationHandoffService {

    pickMinUser(availableUsers: User[],usersNotifiedCountMap: Map<string, number>){
        let minUserId: string | null = null;
        let minCount = Infinity;
    
        for (const u of availableUsers) {
          const uid = u.user_id;
        
          const c = usersNotifiedCountMap.get(uid) ?? 0;
          if (c < minCount) {
            minCount = c;
            minUserId = uid;
          }

        }

        return minUserId;
    };

    async addConversationToQueue( conversationId: string ) {
        const conversationQueueManager = getConversationQueueManager(true);
        const conversation = await conversationService.getConversationById(conversationId);

        if ( ! conversation) throw new Error("Conversation not found");

        const { organization_id: organizationId } = conversation;
        await conversationQueueManager.insertConversationQueue(conversationId, organizationId),

        await Promise.all([
            inngest.send({
                name: 'conversation/queue/process',
                data: {
                    organizationId: organizationId
                }
            }),
            conversationService.updateConversation(conversationId, { status: ConversationStatus.HUMAN, handoff_by: ConversationHandoverBy.AI})
        ]);
    }

    async handleConversationAcceptance( conversationId: string,apiChannel: APISource, userId: string ) {
        await inngest.send({
            name: 'conversation/acceptance',
            data: {
                conversationId,
                userId,
                apiChannel
            }
        });
    }

    async changeStatusToHuman( conversationId: string, apiChannel: APISource, userId: string ) {
        const conversationQueueManager = getConversationQueueManager(true);
        const conversationTransferLogManager = getConversationTransferLogManager(true);
        let handedoffBy: ConversationHandoverBy = ConversationHandoverBy.AI;
        let sendNotificationToChannel: boolean = true;

        let { isAvailable, handedOffCount } = await userService.checkIfUserIsAvailable(userId);
        
        if (!isAvailable) throw new Error("User is not available");

        handedOffCount = handedOffCount + 1;

        if (apiChannel === APISource.INTERNAL) {
            handedoffBy = ConversationHandoverBy.AI;
            sendNotificationToChannel = false;
        } 

        else if (apiChannel === APISource.USER) {
            handedoffBy = ConversationHandoverBy.HUMAN;
        }

        const conversation = await conversationService.getConversationById(conversationId);

        if (! conversation) throw new Error("Conversation not found");

        const {  channel, organization_id } = conversation;


        const summary = await conversationService.summarizeConversation( conversationId );

        const conversationUpdate = {
            status: ConversationStatus.HUMAN,
            summary: summary.summary,
            sentiment: summary.sentiment,
            handoff_by: handedoffBy,
            handoff_at: new Date(),
            handed_off_to: userId
        };

        const operations = [
            conversationService.updateConversation(conversationId, conversationUpdate),
            ...( sendNotificationToChannel || [ ConversationChannel.WIDGET, ConversationChannel.PLAYGROUND ].includes( channel )
                ?  [ conversationService.sendNotificationToChannel( "Conversation is being handed off to a human", channel, conversationId, organization_id, { apiSource: apiChannel } ) ] : [] ),
            ...summary.tags.map(( tag ) => conversationTagService.tagConversation( conversationId, tag.tagName, tag.subTags, organization_id )),
            userService.updateUserHandOffCount(userId, handedOffCount),
            conversationTransferLogManager.insertConversationTransferLog({ conversation_id: conversationId, to_user_id: userId, action: LogAction.ACCEPT, action_executor_user_id: userId }),
            conversationQueueManager.deleteConversationQueue(conversationId)
        ];

        await Promise.all(operations);

        return conversation;
    }

    async tranferConversation(conversationId: string,toUserId: string, actionExecutorUserId: string ) {
        const conversationTransferLogManager = getConversationTransferLogManager(true);
        
        const [newAssignee, actionExecutor] = await Promise.all([
            userService.checkIfUserIsAvailable(toUserId),
            userService.findUserById(actionExecutorUserId)
        ])
        
        const { isAvailable: isNewAssigneeAvailable, handedOffCount: newAssigneeHandedOffCount } = newAssignee;
        if (! isNewAssigneeAvailable) throw new Error("Assignee is not available");

        if ( ! [ UserRole.ADMIN,UserRole.OWNER ].includes(actionExecutor.role)) {
            throw new Error("Action executor is not authorized to transfer conversations");
        }

        const conversation = await conversationService.getConversationById(conversationId);
        
        if ( ! conversation ) throw new Error("Conversation not found");

        const transferLog: Partial<ConversationTransferLog> = {
            conversation_id: conversationId,
            to_user_id: toUserId,
            from_user_id: conversation.handed_off_to ?? "",
            action: LogAction.TRANSFER,
            action_executor_user_id: actionExecutorUserId
        }

        if ( ! conversation.handed_off_to ) {
            await this.handleConversationAcceptance(conversationId, APISource.INTERNAL, toUserId);
            return;
        }

        await inngest.send({
            name: 'user/handoff-count-update',
            data: {
                userId: conversation.handed_off_to,
                operation: "decrement"
            }
        });
        
        await Promise.all([
            conversationService.updateConversation(conversationId, { handed_off_to: toUserId }),
            inngest.send({
                name: 'user/handoff-count-update',
                data: {
                    userId: toUserId,
                    operation: "increment"
                }
            }),
            conversationTransferLogManager.insertConversationTransferLog(transferLog)
        ]);
    }

    async rejectConversation(conversationId: string,organizationId: string, userId: string) {
        console.log("rejectConversation", conversationId, organizationId, userId);
        
        const conversationQueueManager = getConversationQueueManager(true);
        const conversationTransferLogManager = getConversationTransferLogManager(true);

        const transferLog: Partial<ConversationTransferLog> = {
            conversation_id: conversationId,
            from_user_id: userId,
            action: LogAction.DECLINE,
            action_executor_user_id: userId
        }

        await userService.makeUserOffline(userId);
        await Promise.all([
            inngest.send({
                name: 'conversation/queue/process',
                data: {
                    organizationId: organizationId
                }
            }),
            conversationQueueManager.updateConversationQueue(conversationId, { status: ConversationQueueStatus.PENDING, last_offered_to: null }),
            conversationTransferLogManager.insertConversationTransferLog(transferLog),
        ])
    }
}

export const conversationHandoffService = new ConversationHandoffService();


export const processConversationQueueByOrganization = inngest.createFunction(
    {
      id: 'process-conversation-queue-by-organization',
      retries:2,
      concurrency:{
        limit:1,
        key:'event.data.organizationId'
      }
    },
    { event: 'conversation/queue/process' },
    async ({ event, step }) => {
        console.log("processConversationQueueByOrganization event received", event.data);

        const { organizationId } = event.data;
        const conversationQueueManager = getConversationQueueManager(true);
        const usersNotifiedCountMap = new Map<string, number>();
        const usersLimit = new Map<string, number>();
      
        const conversations = await step.run('fetch-pending-conversations', async () => {
          return await conversationQueueManager.getPendingConversationsByOrganization(organizationId);
        });

        console.log("conversations fetched queue", conversations);
      
        let availableUsers = await step.run('find-available-users', async () => {
          return await userService.findAllAvailableUsers([organizationId]);
        });
      
        if (!availableUsers.length) return;
      
        for (const user of availableUsers) {
          const numberOfOfferedConversations = await conversationQueueManager.getNumberOfOfferedConversationByUserId(user.user_id);
          
          console.log("numberOfOfferedConversations by user", user.user_id, numberOfOfferedConversations);
          
          usersLimit.set(user.user_id, user.max_conversations_count - ( user.handed_off_count + numberOfOfferedConversations.length ));
          usersNotifiedCountMap.set(user.user_id, 0);
        }

        console.log("---userLimit--", usersLimit);
        

        for (const conversationQueue of conversations) {
          const { conversation_id } = conversationQueue;
          const userId = conversationHandoffService.pickMinUser(availableUsers, usersNotifiedCountMap);
          
          if (!userId) continue;
      

          console.log(`marking conversation as offered ${conversation_id} to user ${userId}`);

          await step.run(`mark-offered-${conversation_id}`, async () => {
            await conversationQueueManager.updateConversationQueue(conversation_id, {
              status: ConversationQueueStatus.OFFERED,
              last_offered_to: userId,
            });
          });
      
          await step.sendEvent(`offer-conversation-${conversation_id}`, {
            name: 'conversation/offer',
            data: {
              userId,
              conversationQueue,
              organizationId,
              timeInSeconds: conversationQueue.conversation.organization.time_to_offer_conversation,
            },
          });
      
          const count = usersNotifiedCountMap.get(userId) ?? 0;

          console.log(`incrementing usersNotifiedCountMap for user ${userId} to ${count + 1}`);

          usersNotifiedCountMap.set(userId, count + 1);


          if (count + 1 >= (usersLimit.get(userId) ?? 0)) {
            console.log(`removing user ${userId} from availableUsers because they have reached their limit`);
            availableUsers = availableUsers.filter((u) => u.user_id !== userId);
          }
        }

        console.log("processConversationQueueByOrganization completed", usersNotifiedCountMap);
    });

export const offerConversation = inngest.createFunction(
    {
      id: 'offer-conversation',
      retries:2,
      concurrency:{
        limit:1,
        key:'event.data.userId'
      }
    },
    { event: 'conversation/offer' },
    async ({ event, step }) => {      
        console.log("offerConversation event received", event.data);
        const { userId,conversationQueue,organizationId,timeInSeconds } : OfferConversationData  = event.data;
        const conversationQueueUserLedgerManager = getConversationQueueUserLedgerManager(true);

        await step.run("send-notification-to-user", async () => {
            const user = await userService.findUserById(userId);

            if ( ! user ) throw new Error("User not found");
    
            if ( user.status !== UserStatus.ONLINE ) {
                await conversationHandoffService.rejectConversation(conversationQueue.conversation_id,organizationId, userId);
                return;
            }
    
            const doesUserExistInLedger = conversationQueue.conversation.conversation_queue_user_ledger.find((ledger) => ledger.user_id === userId);
    
            if ( ! doesUserExistInLedger ) {
                await conversationQueueUserLedgerManager.insertConversationQueueUserLedger(conversationQueue.conversation_id, userId, 1);
            }
            else {
                await conversationQueueUserLedgerManager.updateConversationQueueUserLedger(conversationQueue.conversation_id, userId, doesUserExistInLedger.count + 1);
            }
    
            console.log("offering conversation to user", userId, conversationQueue.conversation_id, timeInSeconds);
    
            await supabaseChannels.offerConversationToUser(userId, conversationQueue.conversation_id, timeInSeconds);
        })
        

    // Create a promise that can be resolved early when handoff occurs
    let handoffResolver: (() => void) | null = null;
    let timeoutResolver: (() => void) | null = null;

    const handoffPromise = new Promise<void>((resolve) => {
        handoffResolver = resolve;
    });

    const timeoutPromise = new Promise<void>((resolve) => {
        timeoutResolver = resolve;
        setTimeout(() => resolve(), (timeInSeconds + 10) * 1000);
    });
    const supabase = createAdminClient();
    // Set up the listener BEFORE starting the promises
console.log(`Setting up listener for conversation ${conversationQueue.conversation_id} with timeout ${timeInSeconds + 10} seconds`);

    const channel = supabase.channel(`conversation-handoff-${conversationQueue.conversation_id}`)
        .on("postgres_changes", {
            event: "UPDATE",
            schema: "public",
            table: "conversations",
            filter: `id=eq.${conversationQueue.conversation_id}`
        },
        (payload:any) => {

            const newHandedOffTo = payload.new.handed_off_to;
            
            // Check if handed_off_to changed from null/undefined to a non-null value
            if (newHandedOffTo !== null && newHandedOffTo !== undefined) {
                
                console.log(`Conversation ${conversationQueue.conversation_id} was handed off to ${newHandedOffTo} - breaking promise`);
                
                // Resolve the handoff promise to break the timeout
                if (handoffResolver) {
                    handoffResolver();
                }
            }
        }).subscribe();

        console.log('listener was setup correctly')

    const handoffResolved = await Promise.race([
        handoffPromise.then(() => 'handoff'),
        timeoutPromise.then(() => 'timeout')
    ]);

    // Clean up the channel
    supabase.removeChannel(channel);

    if (handoffResolved === 'handoff') {
        console.log('Handoff occurred - doing specific actions');
        return; 
    }

    // Continue with existing logic only if timeout occurred
    const m = getConversationQueueManager(true);
    const stillQueued = await m.getConversationQueue(conversationQueue.conversation_id);

    if (stillQueued) {
        await conversationHandoffService.rejectConversation(
            conversationQueue.conversation_id,
            organizationId,
            userId
        );
    }
    }
);