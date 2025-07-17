import { SenderDetailType } from "../models/conversation-detail.repository";
import { ConversationDetail } from "../models/conversation-detail.repository";
import { ConversationStatus, conversationManager, CreateConversation, ConversationChannel,conversationManagerAdmin, ConversationManager, ConversationCloser, ConversationHandoverBy } from "../models/conversation.repository";
import { conversationDetailManager, conversationDetailManagerAdmin } from "../models/conversation-detail.repository";
import { fastApiRestApiService, Message, MessageType, ToolUsed} from "./fast-api.rest-api.service";
import { supabaseChannels, SupabaseEvent } from "../models/supabase.channels";
import {WhatsappAccount, whatsappAccountManagerAdmin } from "../models/whatsapp_account.repository";
import { WhatsAppService, SendMessageParams } from "./whatsapp-rest.service";
import { WidgetService } from "./widget-rest.service";
import { CreateCustomer, Customer, customerManager } from "../models/customer.repository";
import { APISource } from "@/enum/api.channel.enum";
import { subscriptionOrganizationManagerAdmin } from "../models/subscription_organization.repository";
import { conversationDetailToolCallManagerAdmin } from "../models/conversation_detail_tool_call.repository";
import { ConversationDetailToolCall } from "../models/conversation_detail_tool_call.repository";
import { randomUUID } from "crypto";
import { WhatsappWebhookMessage } from "../interface/whatsapp.message.interface";
import { getRedisClient } from "@/utils/redis.client";

class ConversationService {

    private async removeMessagesFromCache(phoneNumberId: string, customerPhone: string,ids:string[]) {
        const redis = await getRedisClient();
        const redisData = await redis.get(`whatsapp:${phoneNumberId}:${customerPhone}`)
        const messages = JSON.parse(redisData as string) as WhatsappWebhookMessage[]
        const filteredMessages = messages.filter((message: WhatsappWebhookMessage) => ! ids.includes(message.messageId))
        await redis.set(`whatsapp:${phoneNumberId}:${customerPhone}`, JSON.stringify(filteredMessages))
    }

    private async mapMessageToMessagepayload(whatsappAccount: WhatsappAccount, channel: ConversationChannel, type: MessageType, body?: string | null, mediaId?: string | null, mimeType?: string, widgetMediaFile?: File, conversationId?: string, organizationId?: string) : Promise<Message> {
        const { phone_number_id: phoneNumberId, access_token: accessToken, organization_id: whatsappOrganizationId } = whatsappAccount


        if (  type === MessageType.TEXT && body ) {
            return {
                channel: channel,
                messageType: type,
                text: body,
                metadata: channel === ConversationChannel.WHATSAPP ? {
                    phoneNumberId: phoneNumberId || ""
                } : undefined
            }
        }

        else if ( channel === ConversationChannel.WHATSAPP && [ MessageType.IMAGE, MessageType.AUDIO ].includes(type) && mediaId && phoneNumberId ) {
            const media = await WhatsAppService.uploadMedia({ mediaId, accessToken: accessToken, organizationId: whatsappOrganizationId, mediaType: type })
            return {
                channel: channel,
                messageType: type,
                text: body || "",
                metadata: {
                    mediaId,
                    phoneNumberId,
                    fileUrl: media.data?.fullPath,
                    media_path: media.data?.fullPath,
                    mime_type: mimeType
                }
            }
        }

        else if ( channel === ConversationChannel.WIDGET && [ MessageType.IMAGE, MessageType.AUDIO ].includes(type) && widgetMediaFile && organizationId ) {
            
            const mediaUploadId = randomUUID();
            
            const media = await WidgetService.uploadMedia({ 
                file: widgetMediaFile, 
                organizationId: organizationId, 
                conversationId: mediaUploadId,
                mediaType: type 
            })
            
            if (!media.data?.path) {
                throw new Error("Failed to upload media file");
            }
            
            const result = {
                channel: channel,
                messageType: type,
                text: body || "",
                metadata: {
                    fileUrl: `/audio-image/${media.data.path}`,
                    fileName: media.data.name,
                    filePath: media.data.path,
                    media_path: `/audio-image/${media.data.path}`,
                    mime_type: mimeType
                }
            };
            return result;
        }

        throw new Error("Invalid message type")
    }

    private async saveAndBroadcast(detail: ConversationDetail, toolUsed?: ToolUsed[]) {
        const [ conversationDetail ] = await Promise.all([
            conversationDetailManagerAdmin.createConversationDetail(detail),
            supabaseChannels.sendMessageToChannels(detail.conversation_id, detail, SupabaseEvent.NEW_MESSAGE)
        ]);

        if ( detail.sender_type !== SenderDetailType.AI || toolUsed?.length === 0  || ! toolUsed ) {
            return 
        }

        await this.createConversationDetailToolCalls( conversationDetail.id as number, toolUsed )
    }

    private async getWhatsappDataFromCustomerId(customerId?: number) {
        if ( ! customerId ) throw new Error("Customer ID is required")

        const customer = await customerManager.findOne({ id: customerId })

        if ( ! customer ) throw new Error("Customer not found")
            
        const { whatsapp_phone_number, whatsapp_phone_number_id } = customer

        return { whatsapp_phone_number, whatsapp_phone_number_id }
    }

    private async sendWhatsappMessage( message: string, phone_number_id: string, customerPhone: string ) {
        const whatsappAccount = await whatsappAccountManagerAdmin.getWhatsappAccountByPhoneNumberId(phone_number_id)  
        if ( ! whatsappAccount ) throw new Error("Whatsapp account not found")

        const whatsappSendMessagePayload : SendMessageParams = {
            phoneNumber: customerPhone,
            message,
            accessToken: whatsappAccount.access_token,
            phoneNumberId: whatsappAccount.phone_number_id
        }

        return WhatsAppService.sendMessage(whatsappSendMessagePayload)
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

    private async createConversationDetailToolCalls(conversationDetailId: number, toolUsed: ToolUsed[]){
        if ( ! conversationDetailId ) throw new Error("Conversation detail ID is required")
        
        if ( toolUsed.length === 0 ) return

        const conversationDetailToolCalls: ConversationDetailToolCall[] = toolUsed.map(tool => ({
            conversation_detail_id: conversationDetailId,
            tool_name: tool.name || "Tool",
            request: tool.request,
            response: tool.response
        }))

        await conversationDetailToolCallManagerAdmin.createConversationDetailToolCalls(conversationDetailToolCalls)
    }

    async summarizeConversation(conversationId: string) {
        const { summary } = await fastApiRestApiService.summarizeConversation(conversationId)
        return summary
    }

    async initiateConversation(agentId: string, organizationId: string, messages: Message[] , customerId?: number ) {
        let conversationStatus = ConversationStatus.AI
        const { channel } = messages[0]

        if ( ! channel ) throw new Error("Channel is required")
            
        const subscriptionOrganization = await subscriptionOrganizationManagerAdmin.getSubscriptionOrganizationByOrganizationId(organizationId)

        if ( ! subscriptionOrganization ) throw new Error("Subscription for organization not found")

        const { feature_consumption, feature_capacity } = subscriptionOrganization

        if ( feature_consumption.conversations >= feature_capacity.conversations ) conversationStatus = ConversationStatus.HUMAN

        // Create conversation first
        const createConversation: CreateConversation = {
            agent_id: agentId,
            status: conversationStatus,
            organization_id: organizationId,
            channel,
            customer_id: customerId
        }

        const conversation = await conversationManagerAdmin.createConversation(createConversation)

        const aiResponse = await fastApiRestApiService.forwardMessageToAI(agentId, messages, conversation.id)

        for (const message of messages) {  
            const { text, messageType, metadata } = message
            const createHumanConversationDetail: ConversationDetail = {
                conversation_id: conversation.id,
                message: text,
                sender_type: SenderDetailType.USER,
                organization_id: organizationId,
                message_type: messageType,
                file_url: metadata?.fileUrl
            }

            await this.saveAndBroadcast(createHumanConversationDetail)
        }

        const createAIChatbotConversationDetail: ConversationDetail = {
            conversation_id: conversation.id,
            message: aiResponse.message,
            sender_type: SenderDetailType.AI,
            organization_id: organizationId,
            request_tokens: aiResponse.usage.request_tokens,
            response_tokens: aiResponse.usage.response_tokens,
            cached_tokens: aiResponse.usage?.details?.cached_tokens || 0,
            no_of_requests: aiResponse.usage.requests,
        }

        await this.saveAndBroadcast(createAIChatbotConversationDetail, aiResponse.tools_used)

        return {
            id: conversation.id,
            status: conversation.status,
            message: aiResponse.message
        }
    }

    async sendMessageToConversation(conversationId: string, messages: Message[] ) {
        let createHumanConversationDetails: Array<ConversationDetail> = []
        const conversation = await conversationManagerAdmin.getConversationById(conversationId)

        if( ! conversation ) throw new Error("Conversation not found")

        const { organization_id, status, agent_id } = conversation

        for (const message of messages) {

            const createHumanConversationDetail: ConversationDetail = {
                conversation_id: conversationId,
                message: message.text,
                sender_type: SenderDetailType.USER,
                organization_id: organization_id,
                message_type: message.messageType,
                file_url: message.metadata?.fileUrl
            }

            await this.saveAndBroadcast(createHumanConversationDetail)
            createHumanConversationDetails.push(createHumanConversationDetail)
        }

        if ( status !== ConversationStatus.AI) return createHumanConversationDetails[0]

        const aiResponse = await fastApiRestApiService.forwardMessageToAI(agent_id, messages, conversationId)

        const createAIChatbotConversationDetail: ConversationDetail = {
            conversation_id: conversationId,    
            message: aiResponse.message,
            sender_type: SenderDetailType.AI,
            organization_id: organization_id,
            request_tokens: aiResponse.usage.request_tokens,
            response_tokens: aiResponse.usage.response_tokens,
            cached_tokens: aiResponse.usage?.details?.cached_tokens || 0,
            no_of_requests: aiResponse.usage.requests,
        }   

        await this.saveAndBroadcast(createAIChatbotConversationDetail, aiResponse.tools_used)
        return createAIChatbotConversationDetail
    }
        
    async sendHumanMessageToConversation(conversationId: string, message: string) {
        const conversation = await conversationManager.getConversationById(conversationId)

        if( ! conversation ) throw new Error("Conversation not found")
        
        const { organization_id, status, customer_id, channel  } = conversation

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

        const { status, channel, customer_id } = conversation

        if (status !== ConversationStatus.AI) throw new Error("Conversation is not an AI conversation")
        
        const summary = await this.summarizeConversation(conversationId)
        await Promise.all([
            manager.updateConversation(conversationId, { status: ConversationStatus.HUMAN, summary, handoff_by: handedoffBy, handoff_at: new Date()  }),
            this.sendNotificationToChannel( "Conversation is being handed off to a human", channel, conversationId, customer_id )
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

        const { is_closed, channel, customer_id } = conversation

        if ( is_closed === isClosed) throw new Error(`Conversation is already ${ isClosed ? "open" : "closed" }`)
       
        const summary = await this.summarizeConversation(conversationId)
        await Promise.all([
            manager.updateConversation(conversationId, { is_closed: isClosed, summary, closed_by: closedBy, closed_at: new Date() }),
            this.sendNotificationToChannel( `Conversation is ${isClosed ? "now closed" : "now open"}`, channel, conversationId, customer_id )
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
    
    async handleWhatsappMessage( phoneNumberId: string, customerPhone: string ) {  
        console.log("handleWhatsappMessage->",phoneNumberId, customerPhone)
        let newCustomer: Customer | null = null
        const whatsappAccount = await whatsappAccountManagerAdmin.getWhatsappAccountByPhoneNumberId( phoneNumberId )  
        const customer = await customerManager.getCustomerByPhoneNumberAndPhoneNumberId(customerPhone, phoneNumberId)
        if ( ! whatsappAccount ) throw new Error("Whatsapp account not  found")

        if ( ! customer ) {

            const createCustomer: CreateCustomer = {
                whatsapp_phone_number: customerPhone,
                whatsapp_phone_number_id: phoneNumberId
            }
            newCustomer = await customerManager.createCustomer(createCustomer)
        }

        const redis = await getRedisClient();
        const redisData = await redis.get(`whatsapp:${phoneNumberId}:${customerPhone}`) 
        const messages = JSON.parse(redisData as string) as WhatsappWebhookMessage[]
        const messagePromises = messages.map((message: WhatsappWebhookMessage) => this.mapMessageToMessagepayload(whatsappAccount, ConversationChannel.WHATSAPP, message.messageType, message.text, message.mediaId, message.mimeType as string ))
        const parsedMessages = await Promise.all(messagePromises)

        const customerId = newCustomer ? newCustomer.id : customer.id
        const { agent_id, organization_id } = whatsappAccount
        console.log("customerId", customerId)
        const conversation = await conversationManagerAdmin.getConversationByCustomerId(customerId)

        if ( ! conversation ) {
            await WhatsAppService.markMessageReadWithTypingIndicator({
                accessToken: whatsappAccount.access_token,
                phoneNumberId: whatsappAccount.phone_number_id,
                messageId: messages[messages.length - 1].messageId,
                typingIndicatorType: 'text'
            })

            const response = await this.initiateConversation(agent_id, organization_id, parsedMessages,customerId )
            await this.removeMessagesFromCache(phoneNumberId, customerPhone, messages.map((message) => message.messageId))
            return this.sendWhatsappMessage(response.message, phoneNumberId,customerPhone)
        }

        if ( conversation.status === ConversationStatus.AI ) {
            await WhatsAppService.markMessageReadWithTypingIndicator({
                accessToken: whatsappAccount.access_token,
                phoneNumberId: whatsappAccount.phone_number_id,
                messageId: messages[messages.length - 1].messageId,
                typingIndicatorType: 'text'
            })
        }

        const response = await this.sendMessageToConversation(conversation.id, parsedMessages)
        await this.removeMessagesFromCache(phoneNumberId, customerPhone, messages.map((message) => message.messageId))

        if ( response.sender_type !== SenderDetailType.AI ) {
            return
        }

        
        return this.sendWhatsappMessage(response.message, phoneNumberId,customerPhone)
    }

    async handleWidgetMessage(agentId: string, organizationId: string, messageType: MessageType, body?: string, mediaFile?: File, conversationId?: string) {
        try {
  
            const mockWhatsappAccount: WhatsappAccount = {
                id: 0,
                phone_number_id: "",
                access_token: "",
                organization_id: organizationId,
                display_phone_number: "",
                agent_id: "",
                is_deleted: false,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };

            const message = await this.mapMessageToMessagepayload(
                mockWhatsappAccount, 
                ConversationChannel.WIDGET, 
                messageType, 
                body, 
                undefined,
                mediaFile?.type,
                mediaFile, 
                conversationId, 
                organizationId
            );

            if (!conversationId) {
                const response = await this.initiateConversation(agentId, organizationId, [message]);
                return response;
            } else {
                const response = await this.sendMessageToConversation(conversationId, [message]);
                return response;
            }
        } catch (error) {
            console.error('Error handling widget message:', error);
            throw error;
        }
    }

    async handleWidgetMessageWithBase64(agentId: string, organizationId: string, messageType: MessageType, body?: string, base64Data?: string, fileName?: string, conversationId?: string) {
        try {
            if (!base64Data) {
                throw new Error("Base64 data is required for media messages");
            }

            const mediaUploadId = randomUUID();
            const media = await WidgetService.uploadMediaFromBase64({
                base64Data,
                organizationId,
                conversationId: mediaUploadId,
                mediaType: messageType,
                fileName
            });

            if (!media.success) {
                throw new Error("Failed to upload media");
            }

            const message: Message = {
                channel: ConversationChannel.WIDGET,
                messageType: messageType,
                text: body || "",
                metadata: {
                    fileUrl: `/audio-image/${media.data?.path}`,
                    fileName: media.data?.name,
                    filePath: media.data?.path
                }
            };

            if (!conversationId) {
                const response = await this.initiateConversation(agentId, organizationId, [ message ]);
                return response;
            } else {
                const response = await this.sendMessageToConversation(conversationId, [ message ]);
                return response;
            }
        } catch (error) {
            console.error('Error handling widget message with base64:', error);
            throw error;
        }
    }

    async sendNotificationToConversation(conversationId: string, message: string) {
        const conversation = await conversationManagerAdmin.getConversationById(conversationId)

        if ( ! conversation ) throw new Error("Conversation not found")

        const { channel, customer_id } = conversation

        await this.sendNotificationToChannel(message, channel, conversationId, customer_id)
    }
}

export const conversationService = new ConversationService();