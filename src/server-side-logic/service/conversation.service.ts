import { SenderDetailType } from "../models/conversation-detail.repository";
import { ConversationDetail } from "../models/conversation-detail.repository";
import { ConversationStatus, conversationManager, CreateConversation, ConversationChannel, WhatsappMetadata, Conversation } from "../models/conversation.repository";
import { conversationDetailManager } from "../models/conversation-detail.repository";
import { fastApiRestApiService } from "./fast-api.rest-api.service";
import { supabaseChannels, SupabaseEvent } from "../models/supabase.channels";
import { whatsappAccountManager } from "../models/whatsapp_account.repository";
import { whatsappRestService, SendMessageParams } from "./whatsapp-rest.service";
class ConversationService {
    
    private async saveAndBroadcast(detail: ConversationDetail) {
        await Promise.all([
            conversationDetailManager.createConversationDetail(detail),
            supabaseChannels.sendMessageToChannels(detail.conversation_id, detail, SupabaseEvent.NEW_MESSAGE)
        ]);
    }

    private async sendWhatsappMessage( message: string, phone_number_id: string,customerPhone: string ) {
        const whatsappAccounts = await whatsappAccountManager.getWhatsappAccountByPhoneNumberId( phone_number_id )  

        if ( whatsappAccounts.length === 0 ) throw new Error("Whatsapp account not found")
        
        const whatsappAccount = whatsappAccounts[0]

        const whatsappSendMessagePayload : SendMessageParams = {
            phoneNumber: customerPhone,
            message,
            accessToken: whatsappAccount.access_token,
            phoneNumberId: whatsappAccount.phone_number_id
        }

        await whatsappRestService.sendMessage(whatsappSendMessagePayload)
    }

    private async sendMessageToChannel(detail: ConversationDetail, channel: ConversationChannel, metadata?: WhatsappMetadata | {} ) {

        if ( channel === ConversationChannel.WHATSAPP ) {

            if (!metadata || !('phone_number' in metadata)) {
                throw new Error("Invalid WhatsApp metadata: phone_number is required")
            }
            
            await this.sendWhatsappMessage(detail.message, metadata.phone_number_id,metadata.phone_number)
        }

        else if ( channel === ConversationChannel.WIDGET ) {
            supabaseChannels.sendMessageToChannels(detail.conversation_id, detail, SupabaseEvent.NEW_MESSAGE)
        }

        await conversationDetailManager.createConversationDetail(detail)
    }

    private async sendNotificationToChannel(message: string, channel: string, conversationId: string, metadata?: WhatsappMetadata | {} ) {

        if ( channel === ConversationChannel.WHATSAPP ) {

            if (!metadata || !('phone_number' in metadata)) {
                throw new Error("Invalid WhatsApp metadata: phone_number is required")
            }
            
            await this.sendWhatsappMessage(message, metadata.phone_number_id,metadata.phone_number)
        }

        else if ( channel === ConversationChannel.WIDGET ) {
            supabaseChannels.sendMessageToChannels( conversationId, { message }, SupabaseEvent.NOTIFICATION )
        }
    }

    async initiateConversation(agentId: string, organizationId: string, message: string, channel: ConversationChannel, metadata: WhatsappMetadata | {} ) {
        console.log("initiateConversation->", agentId, organizationId, message, channel, metadata)
        const aiResponse = await fastApiRestApiService.forwardMessageToAI(agentId, message)

        const createConversation: CreateConversation = {
            thread_id: aiResponse.thread_id,
            agent_id: agentId,
            status: ConversationStatus.AI,
            organization_id: organizationId,
            channel,
            metadata
        }

        const conversation = await conversationManager.createConversation(createConversation)

        const createHumanConversationDetail: ConversationDetail = {
            conversation_id: conversation.id,
            message: message,
            sender_type: SenderDetailType.USER,
            organization_id: organizationId,
        }

        const createAIChatbotConversationDetail: ConversationDetail = {
            conversation_id: conversation.id,
            message: aiResponse.message,
            sender_type: SenderDetailType.AI,
            organization_id: organizationId,
        }

        await this.saveAndBroadcast(createHumanConversationDetail)
        await this.saveAndBroadcast(createAIChatbotConversationDetail)
        console.log("conversation->", conversation)
        return {
            id: conversation.id,
            thread_id: aiResponse.thread_id,
            status: conversation.status,
            message: aiResponse.message
        }
    }

    // send subsequent messages to the conversation for widget
    async sendMessageToConversation(conversationId: string, message: string) {
        const conversations = await conversationManager.getConversationById(conversationId)

        if(conversations.length === 0) throw new Error("Conversation not found")

        const { organization_id, status, agent_id, thread_id } = conversations[0]

        const createHumanConversationDetail: ConversationDetail = {
            conversation_id: conversationId,
            message: message,
            sender_type: SenderDetailType.USER,
            organization_id: organization_id,
        }

        await this.saveAndBroadcast(createHumanConversationDetail)

        if ( status !== ConversationStatus.AI) return createHumanConversationDetail

        const aiResponse = await fastApiRestApiService.forwardMessageToAI(agent_id, message, thread_id)

        const createAIChatbotConversationDetail: ConversationDetail = {
            conversation_id: conversationId,    
            message: aiResponse.message,
            sender_type: SenderDetailType.AI,
            organization_id: organization_id,
        }   
    
        await this.saveAndBroadcast(createAIChatbotConversationDetail)

        return createAIChatbotConversationDetail
    }
        
    async sendHumanMessageToConversation(conversationId: string, message: string) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if(conversation.length === 0) throw new Error("Conversation not found")
        
        const { organization_id, status, metadata, channel  } = conversation[0]

        if (status !== ConversationStatus.HUMAN) throw new Error("Conversation is not a human conversation")

        const createHumanConversationDetail: ConversationDetail = {
            conversation_id: conversationId,
            message: message,
            sender_type: SenderDetailType.HUMAN,
            organization_id: organization_id,
        }

        await this.sendMessageToChannel(createHumanConversationDetail, channel, metadata )
        return createHumanConversationDetail
    }

    async changeStatusToHuman(conversationId: string) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if(conversation.length === 0) throw new Error("Conversation not found")

        const { status, channel, metadata } = conversation[0]

        if (status !== ConversationStatus.AI) throw new Error("Conversation is not an AI conversation")

        await Promise.all([
            conversationManager.updateConversation(conversationId, { status: ConversationStatus.HUMAN }),
            this.sendNotificationToChannel( "Conversation is being handed off to a human", channel, conversationId, metadata )
        ])

        return conversation[0]
    }

    async changeConversationResolution(conversationId: string, isClosed: boolean) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if(conversation.length === 0) throw new Error("Conversation not found")

        const { is_closed: is_closed, channel, metadata } = conversation[0]

        if ( is_closed === isClosed) throw new Error(`Conversation is already ${ isClosed ? "open" : "closed" }`)
        
        await Promise.all([
            conversationManager.updateConversation(conversationId, { is_closed: isClosed }),
            this.sendNotificationToChannel( `Conversation is ${isClosed ? "now open" : "now closed"}`, channel, conversationId, metadata )
        ])

        // TODO: send request to FAST api to summarize the conversation.

        return conversation[0]
    }

    async closeOpenConversation() {
        const openConversations = await conversationManager.getOpenConversations()
        const now = new Date()

        for (const conversation of openConversations) {
            if (!conversation.conversation_details || conversation.conversation_details.length === 0 ) continue

            const lastMessage = conversation.conversation_details[conversation.conversation_details.length - 1]

            const lastMessageTime = new Date( lastMessage.created_at || 0 )
            const timeSinceLastMessage = now.getTime() - lastMessageTime.getTime()
            const timeWindowMs = conversation.agents.max_time_to_close * 60 * 60 * 1000

        
            if (timeSinceLastMessage > timeWindowMs && 
                (lastMessage.sender_type === SenderDetailType.AI || lastMessage.sender_type === SenderDetailType.HUMAN)) {
                await this.changeConversationResolution(conversation.id, true)
            }
        }

        return {
            success: true,
            message: "All open conversations have been closed"
        }
    }

    async handleWhatsappMessage(message: string, phone_number_id: string,customerPhone: string) {  
        const whatsappAccounts = await whatsappAccountManager.getWhatsappAccountByPhoneNumberId( phone_number_id )  

        if ( whatsappAccounts.length === 0 ) throw new Error("Whatsapp account not found")
        
        const whatsappAccount = whatsappAccounts[0]
        const { agent_id, organization_id } = whatsappAccount
        const conversations = await conversationManager.getConversationByWhatsappPhone(whatsappAccount.display_phone_number)

        if ( conversations.length === 0 ) {
            const response = await this.initiateConversation(agent_id, organization_id, message, ConversationChannel.WHATSAPP, { phone_number: customerPhone, phone_number_id: phone_number_id })
            return this.sendWhatsappMessage(response.message, phone_number_id,customerPhone)
        }

        const response = await this.sendMessageToConversation(conversations[0].id, message)

        if ( response.sender_type !== SenderDetailType.AI ) {
            return
        }

        return this.sendWhatsappMessage(response.message, phone_number_id,customerPhone)
    }
}

export const conversationService = new ConversationService();