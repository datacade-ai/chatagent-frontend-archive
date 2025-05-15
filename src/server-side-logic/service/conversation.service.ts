import { SenderDetailType } from "../models/conversation-detail.repository";
import { ConversationDetail } from "../models/conversation-detail.repository";
import { ConversationStatus, conversationManager, CreateConversation } from "../models/conversation.repository";
import { conversationDetailManager } from "../models/conversation-detail.repository";
import { fastApiRestApiService } from "./fast-api.rest-api.service";
import { supabaseChannels, SupabaseEvent } from "../models/supabase.channels";

class ConversationService {
    
    private async saveAndBroadcast(detail: ConversationDetail) {
        await Promise.all([
            conversationDetailManager.createConversationDetail(detail),
            supabaseChannels.sendMessageToChannels(detail.conversation_id, detail, SupabaseEvent.NEW_MESSAGE)
        ]);
    }

    // create a conversation for the widget
    async initiateConversation(agentId: string, organizationId: string, message: string) {
        const aiResponse = await fastApiRestApiService.forwardMessageToAI(agentId, message)

        const createConversation: CreateConversation = {
            thread_id: aiResponse.thread_id,
            agent_id: agentId,
            status: ConversationStatus.AI,
            organization_id: organizationId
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

    // send subsequent messages to the conversation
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

        if ( status !== ConversationStatus.AI) return createHumanConversationDetail;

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
        
    // send human message to the conversation
    async sendHumanMessageToConversation(conversationId: string, message: string) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if(conversation.length === 0) throw new Error("Conversation not found")
        
        const { organization_id, status } = conversation[0]

        if (status !== ConversationStatus.HUMAN) throw new Error("Conversation is not a human conversation")

        const createHumanConversationDetail: ConversationDetail = {
            conversation_id: conversationId,
            message: message,
            sender_type: SenderDetailType.HUMAN,
            organization_id: organization_id,
        }

        await this.saveAndBroadcast(createHumanConversationDetail)
        return createHumanConversationDetail
    }

    async changeStatusToHuman(conversationId: string) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if(conversation.length === 0) throw new Error("Conversation not found")

        const { status } = conversation[0]

        if (status !== ConversationStatus.AI) throw new Error("Conversation is not an AI conversation")

        await Promise.all([
            conversationManager.updateConversation(conversationId, { status: ConversationStatus.HUMAN }),
            supabaseChannels.sendMessageToChannels( conversationId, { message: "Conversation is being handed off to a human" }, SupabaseEvent.NOTIFICATION )
        ])

        return conversation[0]
    }

    async changeConversationResolution(conversationId: string, isClosed: boolean) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if(conversation.length === 0) throw new Error("Conversation not found")

        const { is_resolved } = conversation[0]

        if (is_resolved === isClosed) throw new Error(`Conversation is already ${ isClosed ? "open" : "closed" }`)

        await Promise.all([
            conversationManager.updateConversation(conversationId, { is_resolved: isClosed }),
            supabaseChannels.sendMessageToChannels( conversationId, { message: `Conversation is ${isClosed ? "now open" : "now closed"}` }, SupabaseEvent.NOTIFICATION )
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
}

export const conversationService = new ConversationService();