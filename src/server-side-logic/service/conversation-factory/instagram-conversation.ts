import { Conversation, ConversationChannel, getConversationManager } from "../../models/conversation.repository";
import { BaseConversation } from "./base.conversation";
import { ConversationDetail } from "../../models/conversation-detail.repository";
import { InstagramMediaMetadata, Message, MessageType } from "../fast-api.rest-api.service";
import { getRedisClient } from "@/utils/redis.client";
import { ConversationStatus } from "../../models/conversation.repository";
import { InstagramAccount, getInstagramAccountManager } from "@/server-side-logic/models/instagram-account.repository";
import { InstagramWebhookMessage } from "@/server-side-logic/interface/intsagram.message.interface";
import { InstagramService } from "../instagram-rest.service";
import { uploadMedia } from "@/utils/utils";
import { waitUntil } from "@vercel/functions";

export class InstagramConversation extends BaseConversation {
    private instagramAccountId: string;
    private senderId: string;
    private instagramAccount: InstagramAccount | null = null;
    messages: Message[] = [];

    constructor( necsessaryData?: { instagramAccountId: string, senderId: string } ) {
      super(ConversationChannel.INSTAGRAM);
      this.instagramAccountId = necsessaryData?.instagramAccountId || "";
      this.senderId = necsessaryData?.senderId || "";
    }

    private async getMessagesFromRedis() {
        const redis = await getRedisClient();
        const redisData = await redis.get(`instagram:${this.instagramAccountId}:${this.senderId}`) 
        const messages = JSON.parse(redisData as string) as InstagramWebhookMessage[]
        return messages;
    }

    private async removeMessagesFromCache(instagramAccountId: string, senderId: string,ids:string[]) {
        const redis = await getRedisClient();
        const redisData = await redis.get(`instagram:${instagramAccountId}:${senderId}`)
        const messages = JSON.parse(redisData as string) as InstagramWebhookMessage[]
        const filteredMessages = messages.filter((message: InstagramWebhookMessage) => ! ids.includes(message.messageId))
        await redis.set(`instagram:${instagramAccountId}:${senderId}`, JSON.stringify(filteredMessages))
    }
  
    async mapIncomingPayload(): Promise<void> {
        const instagramAccountManagerAdmin = getInstagramAccountManager(true);
        const account = await instagramAccountManagerAdmin.getInstagramAccountByAccountId( this.instagramAccountId );
        if (!account) throw new Error("Instagram account not found");

        this.instagramAccount = account;

        const messages = await this.getMessagesFromRedis();

        if (! messages.length ) throw new Error( "No messages found" ); 

        for (const msg of messages) {
            const { messageType, text, mediaId, mimeType, messageId } = msg;
            const { organization_id: organizationId } = account;

            if ( messageType === MessageType.TEXT && text ) {
                this.messages.push({
                    channel: this.channel,
                    messageType: mREDACTED,
                    text: msg.text || "",
                    metadata: { id: messageId },
                    });
            }

            else if ( [ MessageType.IMAGE, MessageType.AUDIO ].includes(messageType) && mediaId && this.instagramAccountId ) {
                const media = await uploadMedia({ mediaId, organizationId, mediaType: messageType })
                this.messages.push({
                    channel: this.channel,
                    messageType: messageType,
                    text: text || "",
                    metadata: {
                        id: messageId,
                        mediaId,
                        mime_type: mimeType as string,
                        fileUrl: media.data?.fullPath,
                    }
                })
            }
        }
    }
  
    async sendMessageToChannel(detail: ConversationDetail) {
      const instagramAccountManagerAdmin = getInstagramAccountManager(true)

      if (! this.instagramAccount){
        const instagramAccountManagerAdminStart = Date.now()
        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getConversationWithCustomerDetails( detail.conversation_id )
        this.instagramAccount = await instagramAccountManagerAdmin.getInstagramAccountByAgentId( conversation.agent_id )
        this.senderId = conversation.customer.instagram_account_id
        const instagramAccountManagerAdminEnd = Date.now()
        console.log("instagram account manager admin found at", instagramAccountManagerAdminEnd - instagramAccountManagerAdminStart, "ms")
      }
  
      const payload = {
        instagramAccountId: this.instagramAccount.instagram_user_id,
        recipientId: this.senderId,
        text: detail.message,
        accessToken: this.instagramAccount.access_token,
      };
      const instagramServiceStart = Date.now()
      await InstagramService.sendInstagramMessage(payload);
      const instagramServiceEnd = Date.now()
      console.log("instagram service took", instagramServiceEnd - instagramServiceStart, "ms")
    }

    async processIcomingMessages(conversation:Conversation): Promise<ConversationDetail> {
        if (!this.instagramAccount) throw new Error("Instagram account not found");

        const processIncomingMessagesStart = Date.now()
        waitUntil(this.processIncomingMessages(conversation))

        const processIncomingMessagesEnd = Date.now()
        console.log("process incoming messages took", processIncomingMessagesEnd - processIncomingMessagesStart, "ms")


        const aiConversationDetailStart = Date.now()
        const aiConversationDetail = await this.trasnferMessagesToAI(conversation, conversation.agent_id) as ConversationDetail

        const aiConversationDetailEnd = Date.now()
        console.log("ai conversation detail took", aiConversationDetailEnd - aiConversationDetailStart, "ms")

        if ( conversation.status === ConversationStatus.AI && aiConversationDetail ) {
            await this.sendMessageToChannel( aiConversationDetail )
        }

        const idsStart = Date.now()

        const ids = this.messages.map((message) => {
            const instagramMetadata = message.metadata as InstagramMediaMetadata
            return instagramMetadata.id
        })

        waitUntil(this.removeMessagesFromCache(this.instagramAccountId, this.senderId, ids))

        const idsEnd = Date.now()
        console.log("ids took", idsEnd - idsStart, "ms")

        return aiConversationDetail
    }
  
    async sendNotificationToChannel( text: string, conversationId: string ) {
        const instagramAccountManagerAdmin = getInstagramAccountManager(true)

        const conversationManager = getConversationManager(true);
        const conversation = await conversationManager.getConversationWithCustomerDetails( conversationId )
        this.instagramAccount = await instagramAccountManagerAdmin.getInstagramAccountByAgentId( conversation.agent_id )
        this.senderId = conversation.customer.instagram_account_id

        await InstagramService.sendInstagramMessage({
            instagramAccountId: this.instagramAccount.instagram_user_id,
            recipientId: this.senderId,
            text: text,
            accessToken: this.instagramAccount.access_token,
        })
    }

    async sendHumanMessageToChannel(detail: ConversationDetail) {
        await Promise.all([
            this.sendMessageToChannel(detail),
            this.saveAndBroadcast(detail)
        ])
    }
}