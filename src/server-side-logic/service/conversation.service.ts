import { SenderDetailType } from "../models/conversation-detail.repository";
import { ConversationDetail } from "../models/conversation-detail.repository";
import { ConversationStatus, conversationManager, CreateConversation, ConversationChannel } from "../models/conversation.repository";
import { conversationDetailManager } from "../models/conversation-detail.repository";
import { fastApiRestApiService } from "./fast-api.rest-api.service";
import { supabaseChannels, SupabaseEvent } from "../models/supabase.channels";
import { whatsappAccountManager } from "../models/whatsapp_account.repository";
import { whatsappRestService, SendMessageParams, WhatsappMetadata } from "./whatsapp-rest.service";
import { CreateCustomer, Customer, customerManager } from "../models/customer.repository";

class ConversationService {

    private async saveAndBroadcast(detail: ConversationDetail) {
        await Promise.all([
            conversationDetailManager.createConversationDetail(detail),
            supabaseChannels.sendMessageToChannels(detail.conversation_id, detail, SupabaseEvent.NEW_MESSAGE)
        ]);
    }

    private async getWhatsappDataFromCustomerId(customerId?: number) {
        if ( ! customerId ) throw new Error("Customer ID is required")

        const customers = await customerManager.findBy({ id: customerId })

        if ( customers.length === 0 ) throw new Error("Customer not found")
        const { whatsapp_phone_number, whatsapp_phone_number_id } = customers[0]

        return { whatsapp_phone_number, whatsapp_phone_number_id }
    }

    private async sendWhatsappMessage( message: string, phone_number_id: string, customerPhone: string ) {
        const whatsappAccounts = await whatsappAccountManager.getWhatsappAccountByPhoneNumberId(phone_number_id)  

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

    private async sendMessageToChannel(detail: ConversationDetail, channel: ConversationChannel, customerId?:number ) {

        if ( channel === ConversationChannel.WHATSAPP ) {
            const { whatsapp_phone_number_id, whatsapp_phone_number } = await this.getWhatsappDataFromCustomerId(customerId)
            await this.sendWhatsappMessage(detail.message, whatsapp_phone_number_id, whatsapp_phone_number)
        }

        else if ( channel === ConversationChannel.WIDGET ) {
            supabaseChannels.sendMessageToChannels(detail.conversation_id, detail, SupabaseEvent.NEW_MESSAGE)
        }

        await conversationDetailManager.createConversationDetail(detail)
    }

    private async sendNotificationToChannel(message: string, channel: string, conversationId: string, customerId?: number ) {

        if ( channel === ConversationChannel.WHATSAPP ) {
            const { whatsapp_phone_number_id, whatsapp_phone_number } = await this.getWhatsappDataFromCustomerId(customerId)            
            await this.sendWhatsappMessage(message, whatsapp_phone_number_id, whatsapp_phone_number)
        }

        else if ( channel === ConversationChannel.WIDGET ) {
            supabaseChannels.sendMessageToChannels( conversationId, { message }, SupabaseEvent.NOTIFICATION )
        }
    }

    private async summarizeConversationOnBackground(threadId: string, conversationId: string) {
        console.log("Summarizing conversation on background", threadId, conversationId)

        fetch('/api/conversation/summarize-conversation', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ threadId, conversationId })
        }).catch(error => {
            console.error('Error triggering background summarization:', error);
        });
    }

    async summarizeConversation(threadId: string, conversationId: string) {
        console.log("Summarizing conversation", threadId, conversationId)

        const { summary } = await fastApiRestApiService.summarizeConversation(threadId)
        await conversationManager.updateConversationSummary(conversationId, summary)

        console.log("Conversation summarized", conversationId)
    }

    async initiateConversation(agentId: string, organizationId: string, message: string, channel: ConversationChannel, customerId?: number ) {
        const aiResponse = await fastApiRestApiService.forwardMessageToAI(agentId, message)

        const createConversation: CreateConversation = {
            thread_id: aiResponse.thread_id,
            agent_id: agentId,
            status: ConversationStatus.AI,
            organization_id: organizationId,
            channel,
            customer_id: customerId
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
        
        const { organization_id, status, customer_id, channel  } = conversation[0]

        if (status !== ConversationStatus.HUMAN) throw new Error("Conversation is not a human conversation")

        const createHumanConversationDetail: ConversationDetail = {
            conversation_id: conversationId,
            message: message,
            sender_type: SenderDetailType.HUMAN,
            organization_id: organization_id,
        }

        await this.sendMessageToChannel(createHumanConversationDetail, channel, customer_id )
        return createHumanConversationDetail
    }

    async changeStatusToHuman(conversationId: string) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if(conversation.length === 0) throw new Error("Conversation not found")

        const { status, channel, customer_id, thread_id } = conversation[0]

        if (status !== ConversationStatus.AI) throw new Error("Conversation is not an AI conversation")

        await Promise.all([
            conversationManager.updateConversation(conversationId, { status: ConversationStatus.HUMAN }),
            this.sendNotificationToChannel( "Conversation is being handed off to a human", channel, conversationId, customer_id )
        ])

        await this.summarizeConversationOnBackground(thread_id, conversationId)

        return conversation[0]
    }

    async changeConversationResolution(conversationId: string, isClosed: boolean) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if(conversation.length === 0) throw new Error("Conversation not found")

        const { is_closed: is_closed, channel, customer_id,thread_id } = conversation[0]

        if ( is_closed === isClosed) throw new Error(`Conversation is already ${ isClosed ? "open" : "closed" }`)
        
        await Promise.all([
            conversationManager.updateConversation(conversationId, { is_closed: isClosed }),
            this.sendNotificationToChannel( `Conversation is ${isClosed ? "now closed" : "now open"}`, channel, conversationId, customer_id )
        ])

        if ( ! isClosed ) return conversation[0]

        await this.summarizeConversationOnBackground(thread_id, conversationId)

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

    async handleWhatsappMessage(message: string, phone_number_id: string, customerPhone: string) {  
        let newCustomer: Customer | null = null
        const whatsappAccounts = await whatsappAccountManager.getWhatsappAccountByPhoneNumberId( phone_number_id )  
        const customers = await customerManager.getCustomerByPhoneNumberAndPhoneNumberId(customerPhone, phone_number_id)

        if ( whatsappAccounts.length === 0 ) throw new Error("Whatsapp account not found")

        if ( customers.length === 0 ) {

            const createCustomer: CreateCustomer = {
                whatsapp_phone_number: customerPhone,
                whatsapp_phone_number_id: phone_number_id
            }

            newCustomer = await customerManager.createCustomer(createCustomer)
        }
        
        const whatsappAccount = whatsappAccounts[0]
        const customerId = newCustomer ? newCustomer.id : customers[0].id
        const { agent_id, organization_id } = whatsappAccount
        const conversations = await conversationManager.getConversationByCustomerId(customerId)

        if ( conversations.length === 0 ) {
            const response = await this.initiateConversation(agent_id, organization_id, message, ConversationChannel.WHATSAPP, customerId )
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