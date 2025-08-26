import { Conversation, ConversationChannel, getConversationManager } from "../../models/conversation.repository";
import { BaseConversation } from "./base.conversation";
import { WhatsappAccount, getWhatsappAccountManager } from "../../models/whatsapp_account.repository";
import { WhatsAppService, SendMessageParams } from "../whatsapp-rest.service";
import { ConversationDetail } from "../../models/conversation-detail.repository";
import { Message, MessageType } from "../fast-api.rest-api.service";
import { WhatsappWebhookMessage } from "../../interface/whatsapp.message.interface";
import { getRedisClient } from "@/utils/redis.client";
import { ConversationStatus } from "../../models/conversation.repository";
import { WhatsappMediaMetadata } from "../fast-api.rest-api.service";

export class WhatsappConversation extends BaseConversation {
    private phoneNumberId: string;
    private customerPhone: string;
    private whatsappAccount: WhatsappAccount | null = null;
    messages: Message[] = [];

    constructor( necsessaryData?: { phoneNumberId: string, customerPhone: string } ) {
      super(ConversationChannel.WHATSAPP);
      this.phoneNumberId = necsessaryData?.phoneNumberId || "";
      this.customerPhone = necsessaryData?.customerPhone || "";
    }

    private async getMessagesFromRedis() {
        const redis = await getRedisClient();
        const redisData = await redis.get(`whatsapp:${this.phoneNumberId}:${this.customerPhone}`) 
        const messages = JSON.parse(redisData as string) as WhatsappWebhookMessage[]
        return messages;
    }

    private async removeMessagesFromCache(phoneNumberId: string, customerPhone: string,ids:string[]) {
        const redis = await getRedisClient();
        const redisData = await redis.get(`whatsapp:${phoneNumberId}:${customerPhone}`)
        const messages = JSON.parse(redisData as string) as WhatsappWebhookMessage[]
        const filteredMessages = messages.filter((message: WhatsappWebhookMessage) => ! ids.includes(message.messageId))
        await redis.set(`whatsapp:${phoneNumberId}:${customerPhone}`, JSON.stringify(filteredMessages))
    }


    async mapIncomingPayload(): Promise<void> {
        const whatsappAccountManagerAdmin = getWhatsappAccountManager(true);
        
        const account = await whatsappAccountManagerAdmin.getWhatsappAccountByPhoneNumberId( this.phoneNumberId );

        if (!account) throw new Error("Whatsapp account not found");
        this.whatsappAccount = account;

        const messages = await this.getMessagesFromRedis();

        if (! messages.length ) throw new Error(" No messages found"); 

        for (const msg of messages) {
            const { messageType, text, mediaId, mimeType, messageId } = msg;
            const { access_token: accessToken, organization_id: organizationId } = account;

            if ( messageType === MessageType.TEXT && text ) {
                this.messages.push({
                    channel: this.channel,
                    messageType: mREDACTED,
                    text: msg.text || "",
                    metadata: { id: messageId, phoneNumberId: this.phoneNumberId },
                    });
            }

            else if ( [ MessageType.IMAGE, MessageType.AUDIO ].includes(messageType) && mediaId && this.phoneNumberId ) {
                const media = await WhatsAppService.uploadMedia({ mediaId,accessToken, organizationId, mediaType: messageType })
                this.messages.push({
                    channel: this.channel,
                    messageType: messageType,
                    text: text || "",
                    metadata: {
                        id: messageId,
                        mediaId,
                        phoneNumberId: this.phoneNumberId,
                        fileUrl: media.data?.fullPath,
                        media_path: media.data?.fullPath,
                        mime_type: mimeType
                    }
                })
            }
        }
    }
  
    async sendMessageToChannel(detail: ConversationDetail) {
      const conversationManager = getConversationManager(true);
      const whatsappAccountManagerAdmin = getWhatsappAccountManager(true);
      
      if (! this.whatsappAccount){
        const conversation = await conversationManager.getConversationWithCustomerDetails(detail.conversation_id)
        this.whatsappAccount = await whatsappAccountManagerAdmin.getWhatsappAccountByPhoneNumberId( conversation.customer.whatsapp_phone_number_id )
        this.customerPhone = conversation.customer.whatsapp_phone_number
      }
  
      const payload: SendMessageParams = {
        phoneNumber: this.customerPhone,
        message: detail.message,
        accessToken: this.whatsappAccount.access_token,
        phoneNumberId: this.whatsappAccount.phone_number_id,
      };

      await WhatsAppService.sendMessage(payload);
    }

    async processIcomingMessages(conversation:Conversation,metadata:object): Promise<ConversationDetail> {
        const processIcomingMessagesStart = Date.now()
        if (!this.whatsappAccount) throw new Error("Whatsapp account not found");

        const { id } = this.messages[this.messages.length - 1]?.metadata as WhatsappMediaMetadata

        if (conversation.status === ConversationStatus.AI) {
            void WhatsAppService.markMessageReadWithTypingIndicator({
                accessToken: this.whatsappAccount.access_token,
                phoneNumberId: this.whatsappAccount.phone_number_id,
                messageId: id,
                typingIndicatorType: 'text'
            })
        }

        const markMessageReadEnd = Date.now()
        console.log("Time to mark message read took", markMessageReadEnd - processIcomingMessagesStart, "ms")


        const processIncomingMessagesStart = Date.now()

        console.log("=== Processing incoming messages started at", processIncomingMessagesStart)
        const [conversationDetail,aiConversationDetail] = await Promise.all([
          this.processIncomingMessages(conversation),
          this.trasnferMessagesToAI(conversation, conversation.agent_id, metadata)
        ])
        console.log("=== Processing incoming messages ended at", Date.now())

        const processIncomingMessagesEnd = Date.now()
        console.log("Time to process incoming messages took", processIncomingMessagesEnd - processIncomingMessagesStart, "ms")

        if ( conversation.status === ConversationStatus.AI  && aiConversationDetail ) {
            await this.sendMessageToChannel( aiConversationDetail )
        }

        const ids = this.messages.map((message) => {
            const whatsappMetadata = message.metadata as WhatsappMediaMetadata
            return whatsappMetadata.id
        })

        const removeMessagesFromCacheStart = Date.now()
        console.log("Removing messages from cache started at", removeMessagesFromCacheStart)

        await this.removeMessagesFromCache(this.phoneNumberId, this.customerPhone, ids)

        const removeMessagesFromCacheEnd = Date.now()
        console.log("Removing messages from cache took", removeMessagesFromCacheEnd - removeMessagesFromCacheStart, "ms")


        return aiConversationDetail ? aiConversationDetail : conversationDetail
    }
  
    async sendNotificationToChannel( text: string, conversationId: string ) {
        const conversationManager = getConversationManager(true);
        const whatsappAccountManagerAdmin = getWhatsappAccountManager(true);

        const conversation = await conversationManager.getConversationWithCustomerDetails(conversationId)
        this.whatsappAccount = await whatsappAccountManagerAdmin.getWhatsappAccountByPhoneNumberId( conversation.customer.whatsapp_phone_number_id )
        this.customerPhone = conversation.customer.whatsapp_phone_number

        await WhatsAppService.sendMessage({
            phoneNumber: this.customerPhone,
            message: text,
            accessToken: this.whatsappAccount.access_token,
            phoneNumberId: this.whatsappAccount.phone_number_id,
        })
    }

    async sendHumanMessageToChannel(detail: ConversationDetail) {
        await Promise.all([
            this.sendMessageToChannel(detail),
            this.saveConversationDetail(detail)
        ])
    }
}