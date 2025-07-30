import { SenderDetailType } from "../models/conversation-detail.repository";
import { ConversationDetail } from "../models/conversation-detail.repository";
import { ConversationStatus, conversationManager, CreateConversation, ConversationChannel,conversationManagerAdmin, ConversationManager, ConversationCloser, ConversationHandoverBy } from "../models/conversation.repository";
import { fastApiRestApiService} from "./fast-api.rest-api.service";
import { whatsappAccountManagerAdmin } from "../models/whatsapp_account.repository";
import { CreateInstagramCustomer, CreateWhatsappCustomer, Customer, customerManager } from "../models/customer.repository";
import { APISource } from "@/enum/api.channel.enum";
import { subscriptionOrganizationManagerAdmin } from "../models/subscription_organization.repository";
import { BaseConversation } from "./conversation-factory/base.conversation";
import { ConversationChannelFactory } from "./conversation-factory/factory";
import { WidgetMessage } from "../interface/widget.message.interface";
import { instagramAccountManagerAdmin } from "../models/instagram-account.repository";
import { conversationTagService } from "./conversation-tag.service";
import { agentService } from "./agent.service";

class ConversationService {

    private async sendNotificationToChannel(message: string, channel:ConversationChannel, conversationId: string) {
        const conversationAdapter = ConversationChannelFactory.create(channel)
        conversationAdapter.sendNotificationToChannel(message, conversationId)
    }

    async summarizeConversation(conversationId: string) {
        const { summary,tags,sentiment } = await fastApiRestApiService.summarizeConversation(conversationId)
        return { summary, tags, sentiment }
    }

    async summarizeAndUpdateConversation(conversationId: string) {
        const { summary,tags,sentiment } = await this.summarizeConversation(conversationId)
        await conversationTagService.untagAllConversation(conversationId);
        await Promise.all(tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags)))
        await conversationManagerAdmin.updateConversation(conversationId, { summary, sentiment });
        
        return conversationManagerAdmin.getConversationById(conversationId)
    }

    async summarizeAndUpdateBulkConversations(agentId: string) {
        const conversations = await conversationManagerAdmin.getConversationsByAgentId(agentId)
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
        let conversationStatus = ConversationStatus.AI
        const subscriptionOrganization = await subscriptionOrganizationManagerAdmin.getSubscriptionOrganizationByOrganizationId(organizationId)

        if ( ! subscriptionOrganization ) throw new Error("Subscription for organization not found")

        const agent = await agentService.getAgentDetailsById(agentId)

        const { feature_consumption, feature_capacity } = subscriptionOrganization

        if ( feature_consumption.conversations >= feature_capacity.conversations || ! agent.is_active ) conversationStatus = ConversationStatus.HUMAN

        const createConversation: CreateConversation = {
            agent_id: agentId,
            status: conversationStatus,
            organization_id: organizationId,
            channel: conversationAdapter.channel,
            customer_id: customerId
        }

        const conversation = await conversationManagerAdmin.createConversation(createConversation)

        const conversationDetail = await conversationAdapter.processIcomingMessages(conversation,metadata)

        return {
            id: conversation.id,
            status: conversation.status,
            message: conversationDetail.message
        }
    }

    async sendMessageToConversation(conversationId: string, conversationAdapter: BaseConversation, metadata:object ) {
        const conversation = await conversationManagerAdmin.getConversationById(conversationId)

        if( ! conversation ) throw new Error("Conversation not found")

        const conversationDetail = await conversationAdapter.processIcomingMessages(conversation,metadata)

        return conversationDetail;
    }

    async handleWidgetMessage(agentId: string, organizationId: string, message: WidgetMessage, conversationChannel: ConversationChannel, conversationId?: string) {
        try {
            const widgetConversationAdapter = ConversationChannelFactory.create( conversationChannel )
            const widgetMessage: WidgetMessage = { ...message , organizationId }
            await widgetConversationAdapter.mapIncomingPayload(widgetMessage)

            if (!conversationId) {
                const response = await this.initiateConversation(agentId, organizationId, {} , widgetConversationAdapter);
                return response;
            } else {
                const response = await this.sendMessageToConversation(conversationId, widgetConversationAdapter,{});
                return response;
            }
        } catch (error) {
            console.error('Error handling widget message:', error);
            throw error;
        }
    }

    async handleWhatsappMessage( phoneNumberId: string, customerPhone: string ) {  
        let newCustomer: Customer | null = null
        const whatsappAccount = await whatsappAccountManagerAdmin.getWhatsappAccountByPhoneNumberId( phoneNumberId )  
        const customer = await customerManager.getCustomerByPhoneNumberAndPhoneNumberId(customerPhone, phoneNumberId)

        if ( ! whatsappAccount ) throw new Error("Whatsapp account not  found")

        const { agent_id, organization_id } = whatsappAccount
        if ( ! customer ) {
            const createCustomer: CreateWhatsappCustomer = {
                whatsapp_phone_number: customerPhone,
                whatsapp_phone_number_id: phoneNumberId
            }

            newCustomer = await customerManager.createCustomer(createCustomer)
        }
        const customerId = newCustomer ? newCustomer.id : customer.id
        const conversation = await conversationManagerAdmin.getConversationByCustomerId(customerId)
        const whatsappConversationAdapter = ConversationChannelFactory.create(ConversationChannel.WHATSAPP, { phoneNumberId, customerPhone })
        await whatsappConversationAdapter.mapIncomingPayload()

        if ( ! conversation ) {
            await this.initiateConversation(agent_id, organization_id,{phone_number:customerPhone}, whatsappConversationAdapter,customerId )
            return
        }

        await this.sendMessageToConversation(conversation.id, whatsappConversationAdapter,{phone_number:customerPhone})
    }

    async handleInstagramMessage( instagramAccountId: string, senderId: string ) {
        console.log("==============================")
        console.log("instagramAccountId",instagramAccountId)
        console.log("senderId",senderId)
        console.log("==============================")

        let newCustomer: Customer | null = null
        const instagramAccount = await instagramAccountManagerAdmin.getInstagramAccountByAccountId( instagramAccountId )  
        const customer = await customerManager.getCustomerByInstagramAccountId(senderId)

        if ( ! instagramAccount ) throw new Error("Instagram account not found")

        const { agent_id, organization_id } = instagramAccount

        if ( ! customer ) {
            const createCustomer: CreateInstagramCustomer = {
                instagram_account_id: senderId
            }

            newCustomer = await customerManager.createCustomer(createCustomer)
        }

        const customerId = newCustomer ? newCustomer.id : customer.id
        const conversation = await conversationManagerAdmin.getConversationByCustomerId(customerId)
        const instagramConversationAdapter = ConversationChannelFactory.create(ConversationChannel.INSTAGRAM, { instagramAccountId, senderId })
        await instagramConversationAdapter.mapIncomingPayload()
        console.log("==============================")
        console.log("conversation",conversation)
        console.log("==============================")
        if ( ! conversation ) {
            await this.initiateConversation(agent_id, organization_id, {instagram_account_id:senderId}, instagramConversationAdapter,customerId )
            return
        }
        console.log("==============================")
        console.log("SENDING MESSAGE TO CONVERSATION")
        console.log("==============================")
        await this.sendMessageToConversation(conversation.id, instagramConversationAdapter,{instagram_account_id:senderId})
    }
        
    async sendHumanMessageToConversation(conversationId: string, message: string) {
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
        await conversationAdapter.sendMessageToChannel(createHumanConversationDetail)

        return createHumanConversationDetail
    }

    async changeStatusToHuman(conversationId: string, apiChannel:APISource ) {
        let manager:ConversationManager = conversationManager
        let handedoffBy:ConversationHandoverBy = ConversationHandoverBy.AI

        if ( apiChannel === APISource.INTERNAL ) {
            manager = conversationManagerAdmin
            handedoffBy = ConversationHandoverBy.AI
        } 

        else if ( apiChannel === APISource.USER ) {
            manager = conversationManager
            handedoffBy = ConversationHandoverBy.HUMAN
        }

        const conversation = await manager.getConversationById(conversationId) 

        if( ! conversation ) throw new Error("Conversation not found")

        const { status, channel } = conversation

        if (status !== ConversationStatus.AI) throw new Error("Conversation is not an AI conversation")
        
        const summary = await this.summarizeConversation(conversationId)
        await Promise.all([
            manager.updateConversation(conversationId, { status: ConversationStatus.HUMAN, summary: summary.summary, sentiment: summary.sentiment, handoff_by: handedoffBy, handoff_at: new Date()  }),
            this.sendNotificationToChannel( "Conversation is being handed off to a human", channel, conversationId),
            ...summary.tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags))
        ])

        return conversation
    }

    async changeConversationResolution(conversationId: string, isClosed: boolean, apiChannel: APISource ) {
        let manager:ConversationManager = conversationManager
        let closedBy:ConversationCloser = ConversationCloser.AI

        if ( apiChannel === APISource.INTERNAL ) {
            manager = conversationManagerAdmin
            closedBy = ConversationCloser.AI
        } 

        else if ( apiChannel === APISource.USER ) {
            manager = conversationManager
            closedBy = ConversationCloser.HUMAN
        }

        else if ( apiChannel === APISource.CRON ) {
            manager = conversationManagerAdmin
            closedBy = ConversationCloser.MAX_TIME_REACHED
        }

        const conversation = await manager.getConversationById(conversationId) 

        if( ! conversation ) throw new Error("Conversation not found")

        const { is_closed, channel } = conversation

        if ( is_closed === isClosed) throw new Error(`Conversation is already ${ isClosed ? "open" : "closed" }`)
       
        const summary = await this.summarizeConversation(conversationId)
        await Promise.all([
            manager.updateConversation(conversationId, { is_closed: isClosed, summary: summary.summary, sentiment: summary.sentiment, closed_by: closedBy, closed_at: new Date() }),
            this.sendNotificationToChannel( `Conversation is ${isClosed ? "now closed" : "now open"}`, channel, conversationId ),
            ...summary.tags.map(tag => conversationTagService.tagConversation(conversationId, tag.tagName, tag.subTags))
        ])

        if ( ! isClosed ) return conversation

        return conversation
    }

    async closeOpenConversation() {
        const openConversations = await conversationManagerAdmin.getOpenConversations()
        const now = new Date()
        
        for (const conversation of openConversations) {
            try {
                if (!conversation.conversation_details || conversation.conversation_details.length === 0 ) continue

                const lastMessage = conversation.conversation_details[conversation.conversation_details.length - 1]

                const lastMessageTime = new Date( lastMessage.created_at || 0 )
                const timeSinceLastMessage = now.getTime() - lastMessageTime.getTime()
                const timeWindowMs = conversation.agents.max_time_to_close * 60 * 60 * 1000

                if (
                    timeSinceLastMessage > timeWindowMs &&
                    (lastMessage.sender_type === SenderDetailType.AI || lastMessage.sender_type === SenderDetailType.HUMAN)
                ) {
                    await this.changeConversationResolution(conversation.id, true, APISource.CRON)
                }
            } catch (error) {
                console.error(`Failed to process conversation ${conversation.id}:`, error)
                continue
            }
        }

        return {
            success: true,
            message: "All open conversations have been closed"
        }
    }
    
    async sendNotificationToConversation(conversationId: string, message: string) {
        const conversation = await conversationManagerAdmin.getConversationById(conversationId)

        if ( ! conversation ) throw new Error("Conversation not found")

        const { channel } = conversation

        await this.sendNotificationToChannel(message, channel, conversationId)
    }


    async getAiConversationsByAgentId(agentId: string) {
        return conversationManagerAdmin.getOpenAiConversationsByAgentId(agentId)
    }
}

export const conversationService = new ConversationService();