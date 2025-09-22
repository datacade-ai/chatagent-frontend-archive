import { BaseConversation } from "./base.conversation";
import { ConversationChannel } from "../../models/conversation.repository";
import { supabaseChannels, SupabaseEvent } from "../../models/supabase.channels";
import { Message, MessageType } from "../fast-api.rest-api.service";
import { WidgetService } from "../widget-rest.service";
import { randomUUID } from "crypto";
import { ConversationDetail } from "../../models/conversation-detail.repository";
import { Conversation } from "../../models/conversation.repository";
import { WidgetMessage } from "../../interface/widget.message.interface";

export class WidgetConversation extends BaseConversation {

  messages: Message[] = [];
  metadata: object = {}
  
  constructor(channel: ConversationChannel, metadata?: object) {
    super(channel);
    this.metadata = metadata || {};
  }

  async mapIncomingPayload(raw:WidgetMessage): Promise<void> {
    console.log('widget conversation mapIncomingPayload called',this.metadata)
    const { messageType, body, meidaFile, organizationId } = raw;
   
    if (messageType === MessageType.TEXT) {
        this.messages.push({
          channel: this.channel,
          messageType,
          text: body || ""
        });

        return;
      }
  
      const mediaUploadId = randomUUID();
  
      const uploaded = await WidgetService.uploadMedia({
        file: meidaFile as File,
        organizationId,
        conversationId: mediaUploadId,
        mediaType: messageType
      });
  
      if (!uploaded.data?.path) {
        throw new Error("Media upload failed");
      }
  
      this.messages.push({
        channel: this.channel,
        messageType,
        text: body || "",
        metadata: {
          fileUrl: `/audio-image/${uploaded.data.path}`,
          fileName: uploaded.data.name,
          filePath: uploaded.data.path,
          media_path: `/audio-image/${uploaded.data.path}`,
          mime_type: meidaFile?.type
        }
      });
  }

  async processIcomingMessages(conversation:Conversation): Promise<ConversationDetail> {
    const [conversationDetail,aiConversationDetail] = await Promise.all([
      this.processIncomingMessages(conversation),
      this.trasnferMessagesToAI(conversation, conversation.agent_id,this.metadata)
    ])

    return aiConversationDetail ? aiConversationDetail : conversationDetail
  }
  
  async sendMessageToChannel(detail: ConversationDetail) {
    await this.saveAndBroadcast(detail);
  }

  async sendNotificationToChannel(text: string, conversationId: string) {
    await supabaseChannels.sendMessageToChannels(
      conversationId,
      { message: text },
      SupabaseEvent.NOTIFICATION
    );
  }

  async sendHumanMessageToChannel(detail: ConversationDetail) {
    await this.saveAndBroadcast(detail)
  }

}