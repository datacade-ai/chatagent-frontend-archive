import { SenderDetailType } from "../models/conversation-detail.repository";
import { ConversationDetail } from "../models/conversation-detail.repository";
import { 
    ConversationStatus, 
    CreateConversation, 
    ConversationChannel, 
    ConversationManager, 
    ConversationCloser, 
    ConversationHandoverBy,
    getConversationManager,
    Conversation
} from "../models/conversation.repository";
import { fastApiRestApiService} from "./fast-api.rest-api.service";
import { getWhatsappAccountManager } from "../models/whatsapp_account.repository";
import { CreateInstagramCustomer, Customer, getCustomerManager } from "../models/customer.repository";
import { APISource } from "@/enum/api.channel.enum";
import { getSubscriptionOrganizationManager } from "../models/subscription_organization.repository";
import { BaseConversation } from "./conversation-factory/base.conversation";
import { ConversationChannelFactory } from "./conversation-factory/factory";
import { WidgetMessage } from "../interface/widget.message.interface";
import { getInstagramAccountManager } from "../models/instagram-account.repository";
import { conversationTagService } from "./conversation-tag.service";
import { agentService } from "./agent.service";
import { inngest } from "@/inngest/client";
import { SendEventOutput } from "inngest/types";
import { rpcService } from "../models/rpc.service";
import { getMessengerAccountManager } from "../models/messenger.repository";
import { NotificationType, supabaseChannels } from "../models/supabase.channels";

class ConversationService {

    private async sendNotificationToChannel(message: string, channel:ConversationChannel, conversationId: string,organizationId:string) {
        const conversationAdapter = ConversationChannelFactory.create(channel)
        const conversationDetail: ConversationDetail = {
            conversation_id: conversationId,
            message: message,
            sender_type: SenderDetailType.AI,
            organization_id: organizationId,
        }
        await Promise.all([
            conversationAdapter.sendNotificationToChannel(message, conversationId),
            conversationAdapter.saveConversationDetail(conversationDetail)
        ])
    }

    async summarizeConversation(conversationId: string) {
        const { summary,tags,sentiment } = await fastApiRestApiService.summarizeConversation(conversationId)
        return { summary, tags, sentiment }
    }

    async summarizeAndUpdateConversation(conversationId: string) {
        const conversationManager = getConversationManager();

        const { summary,tags,sentiment } = await this.summarizeConversation(conversationId)
        await conversationTagService.untagAllConversation(conversationId);
        const {organization_id} = await conversationManager.getConversationById(conversationId)
        await Promise.all(tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags, organization_id)))
        await conversationManager.updateConversation(conversationId, { summary, sentiment });
        
        return conversationManager.getConversationById(conversationId)
    }

    async summarizeAndUpdateBulkConversations(agentId: string) {
        const conversationManager = getConversationManager();

        const conversations = await conversationManager.getConversationsByAgentId(agentId)
        let promises = []

        for (const conversation of conversations) {
            promises.push(this.summarizeAndUpdateConversation(conversation.id))

            if (promises.length >= 10) {
                await Promise.all(promises)
                promises = []
            }
        }

        await Promise.all(promises)

        return {
            success: true,
            message: "All conversations have been summarized and updated"
        }
    }

    async initiateConversation(agentId: string, organizationId: string, metadata:object,conversationAdapter: BaseConversation, customerId?: number ) {
        const initiateConversationStart = Date.now()
        let conversationStatus = ConversationStatus.AI
        const subscriptionOrganizationManagerAdmin = getSubscriptionOrganizationManager(true);

        const subscriptionOrganization = await subscriptionOrganizationManagerAdmin.getSubscriptionOrganizationByOrganizationId(organizationId)

        if ( ! subscriptionOrganization ) throw new Error("Subscription for organization not found")

        const agent = await agentService.getAgentDetailsById(agentId)
        const { feature_consumption, feature_capacity } = subscriptionOrganization

        if ( feature_consumption.conversations >= feature_capacity.conversations || ! agent.is_active ) conversationStatus = ConversationStatus.HUMAN

        const subscriptionOrganizationEnd = Date.now()
        console.log("Subscription organization took", subscriptionOrganizationEnd - initiateConversationStart, "ms")

        const createConversation: CreateConversation = {
            agent_id: agentId,
            status: conversationStatus,
            organization_id: organizationId,
            channel: conversationAdapter.channel,
            customer_id: customerId
        }

        const createConversationStart = Date.now()

        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.createConversation(createConversation)

        const conversationCreatedEnd = Date.now()
        console.log("conversation created took", conversationCreatedEnd - createConversationStart, "ms")

        const conversationDetail = await conversationAdapter.processIcomingMessages(conversation,metadata)

        const conversationDetailProcessedEnd = Date.now()
        console.log("conversation detail processed took", conversationDetailProcessedEnd - conversationCreatedEnd, "ms")
        return {
            id: conversation.id,
            status: conversation.status,
            message: conversationDetail.message
        }
    }

    async sendMessageToConversation(conversation: Conversation, conversationAdapter: BaseConversation, metadata:object ) {
        const conversationDetail = await conversationAdapter.processIcomingMessages(conversation,metadata)
            
        if ( conversation.is_followed_up ) {
            const conversationManager = getConversationManager(true);
            await conversationManager.updateConversation(conversation.id, { is_followed_up: false, is_followed_up_date: null })
        }

        return conversationDetail;
    }

    async handleWidgetMessage(agentId: string, organizationId: string, message: WidgetMessage, widgetUserId: string) {
        let customer: Customer | null = null
        const customerManager = getCustomerManager(true)

        customer = await customerManager.getCustomerByWidgetUserId(widgetUserId)

        if ( ! customer ) {
            customer = await customerManager.createCustomer({ widget_user_id: widgetUserId })
        }

        const customerId = customer.id
        const conversationManager = getConversationManager(true)
        const conversation = await conversationManager.getConversationByCustomerIdAndAgentId(customerId, agentId)

        const widgetConversationAdapter = ConversationChannelFactory.create( ConversationChannel.WIDGET )
        const widgetMessage: WidgetMessage = { ...message , organizationId }
        await widgetConversationAdapter.mapIncomingPayload(widgetMessage)

        if ( ! conversation) {
            const response = await this.initiateConversation(agentId, organizationId, {} , widgetConversationAdapter, customerId );
            return response;
        }

        const response = await this.sendMessageToConversation(conversation, widgetConversationAdapter,{});
        return response;
    }

    async handlePlaygroundConversations(agentId: string, organizationId: string, message: WidgetMessage, conversationId?: string) {
        const conversationStartedAt = Date.now()

        const widgetConversationAdapter = ConversationChannelFactory.create( ConversationChannel.PLAYGROUND )
        const widgetMessage: WidgetMessage = { ...message , organizationId }
        await widgetConversationAdapter.mapIncomingPayload(widgetMessage)

        if (!conversationId) {
            const response = await this.initiateConversation(agentId, organizationId, {} , widgetConversationAdapter);
            return response;
        } 

        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getConversationById(conversationId)
        const response = await this.sendMessageToConversation(conversation, widgetConversationAdapter,{});
        const conversationEndedAt = Date.now()
        console.log("conversation ended at", conversationEndedAt - conversationStartedAt, "ms")
        return response;
    }

    async handleWhatsappMessage( phoneNumberId: string, customerPhone: string, customerName?: string ) {
        console.log("=== handleWhatsappMessage started at", Date.now())
        let newCustomer: Customer | null = null
        const customerManager = getCustomerManager(true)
        const conversationManager = getConversationManager(true);

        const customer = await customerManager.upsertAndReturn({
            whatsapp_phone_number: customerPhone,
            whatsapp_phone_number_id: phoneNumberId,
            name: customerName
        },"whatsapp_phone_number_id,whatsapp_phone_number")


        const conversation = await conversationManager.getConversationByCustomerId(customer.id)
        const whatsappConversationAdapter = ConversationChannelFactory.create(ConversationChannel.WHATSAPP, { phoneNumberId, customerPhone })

        const mapIncomingPayloadStart = Date.now()
        await whatsappConversationAdapter.mapIncomingPayload()
        const mapIncomingPayloadEnd = Date.now()

        console.log("Mapping incoming whatsapp messages took", mapIncomingPayloadEnd - mapIncomingPayloadStart, "ms")

        if ( ! conversation ) {
            const whatsappAccountManagerAdmin = getWhatsappAccountManager(true);
             const whatsappAccount = await whatsappAccountManagerAdmin.getWhatsappAccountByPhoneNumberId( phoneNumberId )
            if ( ! whatsappAccount ) throw new Error("Whatsapp account not found")
            const { agent_id, organization_id } = whatsappAccount
            await this.initiateConversation(agent_id, organization_id,{phone_number:customerPhone}, whatsappConversationAdapter,customer.id )
            return
        }
        
        await this.sendMessageToConversation(conversation, whatsappConversationAdapter,{phone_number:customerPhone})
    }

    async handleMessengerMessage( messengerPageId: string, senderId: string ) {
        const customerManager = getCustomerManager(true)
        const conversationManager = getConversationManager(true);
        const messengerAccountManagerAdmin = getMessengerAccountManager(true);

        const customer = await customerManager.upsertAndReturn({
            messenger_user_id: senderId,
        },"messenger_user_id")

        const messengerAccount = await messengerAccountManagerAdmin.getMessengerAccountByMessengerPageId( messengerPageId )
        const conversation = await conversationManager.getConversationByCustomerIdAndAgentId(customer.id, messengerAccount.agent_id)
        const  messengerConversationAdapter = ConversationChannelFactory.create(ConversationChannel.MESSENGER, { messengerPageId, senderId })

        await messengerConversationAdapter.mapIncomingPayload()

        if ( ! conversation ) {
            if ( ! messengerAccount ) throw new Error("Messenger account not found")

            const { agent_id, organization_id } = messengerAccount
            await this.initiateConversation(agent_id, organization_id,{messenger_user_id:senderId}, messengerConversationAdapter,customer.id )
           
            return
        }
        
        await this.sendMessageToConversation(conversation, messengerConversationAdapter, { messenger_user_id:senderId })
    }

    // async handleInstagramMessage( instagramAccountId: string, senderId: string ) {
    //     let newCustomer: Customer | null = null
    //     const customerManager = getCustomerManager(true)
    //     const instagramAccountManagerAdmin = getInstagramAccountManager(true);  
    //     const conversationManager = getConversationManager(true);

    //     const start = Date.now()

    //     const [instagramAccount, customer] = await Promise.all([
    //         instagramAccountManagerAdmin.getInstagramAccountByAccountId( instagramAccountId ),
    //         customerManager.getCustomerByInstagramAccountId(senderId)
    //     ])

    //     const instagramAccountEnd = Date.now()
    //     console.log("intsagram and customer found at", instagramAccountEnd - start, "ms")

    //     if ( ! instagramAccount ) throw new Error("Instagram account not found")

    //     const { agent_id, organization_id } = instagramAccount

    //     if ( ! customer ) {
    //         const createCustomer: CreateInstagramCustomer = {
    //             instagram_account_id: senderId
    //         }

    //         newCustomer = await customerManager.createCustomer(createCustomer)
    //     }

    //     const customerId = newCustomer ? newCustomer.id : customer.id
    //     const conversation = await conversationManager.getConversationByCustomerIdAndAgentId( customerId, agent_id )

    //     const customerEnd = Date.now()
    //     console.log("customer found at", customerEnd - instagramAccountEnd, "ms")
        
    //     const instagramConversationAdapter = ConversationChannelFactory.create(ConversationChannel.INSTAGRAM, { instagramAccount, senderId })
    //     await instagramConversationAdapter.mapIncomingPayload()
        
    //     const instagramConversationAdapterEnd = Date.now()
    //     console.log("instagram conversation adapter mapped at", instagramConversationAdapterEnd - customerEnd, "ms")

    //     if ( ! conversation ) {
    //         await this.initiateConversation(agent_id, organization_id, { instagram_account_id:senderId }, instagramConversationAdapter,customerId )
    //         return
    //     }

    //     await this.sendMessageToConversation(conversation, instagramConversationAdapter,{ instagram_account_id:senderId })
    //     console.log("=== handleInstagramMessage ended at", Date.now() - start, "ms")
    // }

    async handleInstagramMessage( instagramAccountId: string, senderId: string ) {
        const customerManager = getCustomerManager(true)
        const instagramAccountManagerAdmin = getInstagramAccountManager(true);  
    
        const start = Date.now()

        const instagramAccount = await instagramAccountManagerAdmin.getInstagramAccountByAccountId( instagramAccountId )

        const instagramAccountEnd = Date.now()
        console.log("instagram account found at", instagramAccountEnd - start, "ms")

        if ( ! instagramAccount ) throw new Error("Instagram account not found")

        const { agent_id, organization_id } = instagramAccount

        const customerWithOpenConversationStart = Date.now()
        const joined = await customerManager.getCustomerWithOpenConversationByInstagramId(senderId, agent_id)
        console.log("joined->", joined)
        const customerWithOpenConversationEnd = Date.now()
        console.log("customer with open conversation found at", customerWithOpenConversationEnd - customerWithOpenConversationStart, "ms")

        const instagramConversationAdapter = ConversationChannelFactory.create(ConversationChannel.INSTAGRAM, { instagramAccount, senderId })
        await instagramConversationAdapter.mapIncomingPayload()

        if (!joined) {
            const customer = await customerManager.upsertAndReturn(
                { instagram_account_id: senderId },
                "instagram_account_id"
            )
            await this.initiateConversation(agent_id, organization_id, { instagram_account_id:senderId }, instagramConversationAdapter, customer.id )
            return
        }

        const customerId = joined.id
        const openConv = (joined.conversations && joined.conversations[0]) || null

        if (! openConv ) {
            await this.initiateConversation(agent_id, organization_id, { instagram_account_id:senderId }, instagramConversationAdapter, customerId )
            return
        }

        await this.sendMessageToConversation(openConv, instagramConversationAdapter,{ instagram_account_id:senderId })
        console.log("=== handleInstagramMessage ended at", Date.now() - start, "ms")
    }
        
    async sendHumanMessageToConversation(conversationId: string, message: string) {
        const conversationManager = getConversationManager();
        const conversation = await conversationManager.getConversationById(conversationId)
        
        if( ! conversation ) throw new Error("Conversation not found")
        
        const { organization_id, status,channel} = conversation

        if (status !== ConversationStatus.HUMAN) throw new Error("Conversation is not a human conversation")

        const createHumanConversationDetail: ConversationDetail = {
            conversation_id: conversationId,
            message: message,
            sender_type: SenderDetailType.HUMAN,
            organization_id: organization_id,
        }

        const conversationAdapter = ConversationChannelFactory.create(channel)
        await conversationAdapter.sendHumanMessageToChannel(createHumanConversationDetail)

        return createHumanConversationDetail
    }

    async changeStatusToHuman(conversationId: string, apiChannel:APISource ) {
        let manager:ConversationManager = getConversationManager();
        let handedoffBy:ConversationHandoverBy = ConversationHandoverBy.AI
        let sendNotificationToChannel:boolean = true

        if ( apiChannel === APISource.INTERNAL ) {
            manager = getConversationManager(true);
            handedoffBy = ConversationHandoverBy.AI
            sendNotificationToChannel = false
        } 

        else if ( apiChannel === APISource.USER ) {
            manager = getConversationManager();
            handedoffBy = ConversationHandoverBy.HUMAN
        }
        
        const conversation = await manager.getConversationById(conversationId) 

        if( ! conversation ) throw new Error("Conversation not found")

        const { status, channel, organization_id, agent_id } = conversation

        if (status !== ConversationStatus.AI) throw new Error("Conversation is not an AI conversation")
        
        const summary = await this.summarizeConversation(conversationId)
        await Promise.all([
            manager.updateConversation(conversationId, { status: ConversationStatus.HUMAN, summary: summary.summary, sentiment: summary.sentiment, handoff_by: handedoffBy, handoff_at: new Date()  }),
            ...( sendNotificationToChannel ? [this.sendNotificationToChannel( "Conversation is being handed off to a human", channel, conversationId, organization_id)] : []),
            ...summary.tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags, organization_id)),
            ...( !sendNotificationToChannel ? [ supabaseChannels.sendOrganizationMessage(organization_id, conversationId, NotificationType.HUMAN_HANDOFF, agent_id )] : [])
        ])

        return conversation
    }

    async changeConversationResolution(conversationId: string, isClosed: boolean, apiChannel: APISource ) {
        let manager:ConversationManager = getConversationManager();
        let closedBy:ConversationCloser = ConversationCloser.AI
        let sendNotificationToChannel:boolean = true

        if ( apiChannel === APISource.INTERNAL ) {
            manager = getConversationManager(true);
            closedBy = ConversationCloser.AI
            sendNotificationToChannel = false
        } 

        else if ( apiChannel === APISource.USER ) {
            manager = getConversationManager();
            closedBy = ConversationCloser.HUMAN
        }

        else if ( apiChannel === APISource.CRON ) {
            manager = getConversationManager(true);
            closedBy = ConversationCloser.MAX_TIME_REACHED
        }

        const conversation = await manager.getConversationById(conversationId) 

        if( ! conversation ) throw new Error("Conversation not found")

        const { is_closed, channel, organization_id } = conversation

        if ( is_closed === isClosed) throw new Error(`Conversation is already ${ isClosed ? "open" : "closed" }`)
       
        const summary = await this.summarizeConversation(conversationId)
        await Promise.all([
            manager.updateConversation(conversationId, { is_closed: isClosed, summary: summary.summary, sentiment: summary.sentiment, closed_by: closedBy, closed_at: new Date() }),
            ...( sendNotificationToChannel ? [ this.sendNotificationToChannel( `Conversation is ${isClosed ? "now closed" : "now open" }`, channel, conversationId, organization_id )] : [] ),
            ...summary.tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags, organization_id))
        ])

        if ( ! isClosed ) return conversation

        return conversation
    }

    async closeOpenConversation() {
        const openConversations = await rpcService.getConversationsToClose()

        const closeConversationPromises:Promise<SendEventOutput<{id:string}>>[] = []
        const followUpConversationPromises:Promise<SendEventOutput<{id:string}>>[] = []
                
        for (const conversation of openConversations) {

            const { id, is_followed_up:isFollowedUp, is_followed_up_date:isFollowedUpDate } = conversation

            try {

                if ( ! isFollowedUp ) {

                    console.log("conversation at the cron job ->", conversation)

                    followUpConversationPromises.push( inngest.send({
                        name: 'conversation/follow-up',
                        data: {
                            conversationId: id
                        }
                    }) )

                    continue
                }

                const twentyMinutesAgoUTC = new Date(Date.now() - 1000 * 60 * 20)
                const followedUpDate = new Date(isFollowedUpDate)
   
             
                if ( isFollowedUp && followedUpDate < twentyMinutesAgoUTC ) {

                    closeConversationPromises.push( inngest.send({
                        name: 'conversation/close',
                        data: {
                            conversationId: conversation.id
                        }
                    }) )

                }
            
            } catch (error) {
                continue
            }
        }

        await Promise.all(closeConversationPromises)
        await Promise.all(followUpConversationPromises)

        return {
            success: true,
            message: "All open conversations have been closed"
        }
    }
    
    async sendNotificationToConversation(conversationId: string, message: string) {
        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getConversationById(conversationId)

        if ( ! conversation ) throw new Error("Conversation not found")

        const { channel, organization_id } = conversation

        await this.sendNotificationToChannel(message, channel, conversationId, organization_id)
    }


    async getAiConversationsByAgentId(agentId: string) {
        const conversationManager = getConversationManager(true);
        return conversationManager.getOpenAiConversationsByAgentId(agentId)
    }

    async sendFollowUpMessageToConversation(conversationId: string) {
        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getConversationById(conversationId)

        if ( ! conversation ) throw new Error("Conversation not found")
        
        if ( conversation.is_followed_up ) throw new Error("Conversation is already followed up")

        const { channel, organization_id } = conversation

        const followUpMessageResponse = await fastApiRestApiService.getFollowUpMessages(conversationId) as { followUpMessage: string }
        const followUpMessage = followUpMessageResponse.followUpMessage
        await Promise.all([
            conversationManager.updateConversation(conversationId, { is_followed_up: true, is_followed_up_date: new Date() }),
            this.sendNotificationToChannel(followUpMessage , channel, conversationId, organization_id)
        ])
    }

    async getOpenConversationsByWidgetUserId(widgetUserId: string, agentId: string) {
        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getOpenConversationsByWidgetUserId(widgetUserId, agentId)

        if (!conversation) return null

        return {
            conversationId: conversation.id,
            conversation_details: (conversation.conversation_details || []).map(d => ({
                message: d.message,
                sender_type: d.sender_type,
                created_at: d.created_at,
            })),
        }
    }
}

export const conversationService = new ConversationService();