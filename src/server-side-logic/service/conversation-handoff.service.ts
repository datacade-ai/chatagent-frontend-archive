import { ConversationQueue, getConversationQueueManager } from "../models/conversation-queue.repository";
import { getConversationQueueUserLedgerManager } from "../models/conversation-queue-user-ledger";
import { conversationService } from "./conversation.service";
import { ConversationChannel, ConversationHandoverBy, ConversationStatus } from "../models/conversation.repository";
import { getOrganizationManager } from "../models/organization.repository";
import { APISource } from "@/enum/api.channel.enum";
import { userService } from "./user.service";
import { supabaseChannels } from "../models/supabase.channels";
import { conversationTagService } from "./conversation-tag.service";
import { ConversationTransferLog, getConversationTransferLogManager, LogAction } from "../models/conversation_transfer_log.repository";
import { UserRole  } from "../models/user.repository";
import { inngest } from "@/inngest/client";

class ConversationHandoffService {
    
    async handOffConversation(conversationId: string) {
        const conversationQueueManager = getConversationQueueManager(true);
        const conversationQueueUserLedgerManager = getConversationQueueUserLedgerManager(true);
        const organizationManager = getOrganizationManager(true);
        
        const conversation = await conversationService.getConversationById(conversationId);


        const [organization, userId] = await Promise.all([
            organizationManager.getById(conversation.organization_id),
            userService.findLeastLoadedUser(conversation.organization_id)
        ]);

        await Promise.all([
            conversationQueueManager.insertConversationQueue(conversationId, new Date(Date.now() + organization.time_to_offer_conversation * 1000), userId),
            ...( userId ? [ conversationQueueUserLedgerManager.insertConversationQueueUserLedger(conversationId, userId, 1) ] : [] ),
            conversationService.updateConversation(conversationId, { status: ConversationStatus.HUMAN }),
            ...( userId ? [ supabaseChannels.offerConversationToUser(userId, conversationId, organization.time_to_offer_conversation) ] : [] )
        ]);
    }

    async followUpConversations(){
        const conversationQueueManager = getConversationQueueManager(true);
        const conversationQueueUserLedgerManager = getConversationQueueUserLedgerManager(true);
        const availableUsersByOrganizationId = new Map<string, string[]>();
        const organizationIdsSet = new Set<string>();
        const offlineUsers = new Set<string>();
    
        const conversationInQueue = await conversationQueueManager.getCuttoffConversations();
    
        for (const queueConversation of conversationInQueue as ConversationQueue[]) {
            organizationIdsSet.add(queueConversation?.conversation?.organization_id);

            if ( queueConversation.last_offered_to ) {
                offlineUsers.add(queueConversation.last_offered_to);
            }
        }

        await userService.makeUsersOffline(Array.from(offlineUsers));
        const organizationIds = Array.from(organizationIdsSet);

        if (!organizationIds.length) return;
    
        const users = await userService.findAllAvailableUsers(organizationIds);
       
        for (const user of users) {
            const list = availableUsersByOrganizationId.get(user.organization_id) || [];
            list.push(user.user_id);
            availableUsersByOrganizationId.set(user.organization_id, list);
        }
    
        for (const queueConversation of conversationInQueue as ConversationQueue[]) {
            
            const orgId = queueConversation?.conversation?.organization_id;
            const {id:conversationId, conversation_queue_user_ledger:conversationQueueUserLedger,organization:organization} = queueConversation?.conversation;
            const {time_to_offer_conversation:timeToOfferConversation} = organization;
            
            if (!orgId) continue;

            const available = availableUsersByOrganizationId.get(orgId) || [];

            if (! available.length){
                conversationQueueManager.updateConversationQueue(conversationId, {last_offered_to: null })
                continue;
            }
    
            const ledgerList = conversationQueueUserLedger || [];
            const ledgerMap = new Map<string, number>();
            for (const l of ledgerList) ledgerMap.set(l.user_id, l.count);

            let selectedUserId: string | null = null;
            let minCount = Number.POSITIVE_INFINITY;
           
            for (const userId of available) {
                const c = ledgerMap.get(userId) ?? 0;
                if (c < minCount) {
                    minCount = c;
                    selectedUserId = userId;
                }
            }

            if (!selectedUserId) continue;
    
            const existing = ledgerList.find((l: any) => l.user_id === selectedUserId);
            let operations: Promise<unknown>[] = [ 
                supabaseChannels.offerConversationToUser(selectedUserId, conversationId,timeToOfferConversation),
                conversationQueueManager.updateConversationQueue(conversationId, { cut_off_time: new Date(Date.now() + timeToOfferConversation * 1000), last_offered_to: selectedUserId })
            ];
            
            if (existing) {
                operations.push( conversationQueueUserLedgerManager.updateConversationQueueUserLedger(conversationId, selectedUserId, existing.count + 1) );
                await Promise.all(operations);
                continue;
            } 
                
            operations.push( conversationQueueUserLedgerManager.insertConversationQueueUserLedger(conversationId, selectedUserId, 1) );
            await Promise.all(operations);
        }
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
        console.log('--------------conversationId from handoff service-----------', conversationId);
        console.log('--------------conversation log from handoff service-----------', conversation);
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

        const trasnferLog: Partial<ConversationTransferLog> = {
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
            conversationTransferLogManager.insertConversationTransferLog(trasnferLog)
        ]);
    }

    async declineConversation(conversationId: string, fromUserId: string) {
        const conversationTransferLogManager = getConversationTransferLogManager(true);
        
        const trasnferLog: Partial<ConversationTransferLog> = {
            conversation_id: conversationId,
            from_user_id: fromUserId,
            action: LogAction.DECLINE,
            action_executor_user_id: fromUserId
        }

        Promise.all([
            conversationTransferLogManager.insertConversationTransferLog(trasnferLog),
            userService.makeUserOffline(fromUserId)
        ]);
    }
}

export const conversationHandoffService = new ConversationHandoffService();