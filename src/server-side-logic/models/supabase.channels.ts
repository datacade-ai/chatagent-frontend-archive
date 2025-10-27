import { createClient } from "@/../../supabase/client";
import { SupabaseClient } from "@supabase/supabase-js";
import { ConversationDetail } from "./conversation-detail.repository";
import { APISource } from "@/enum/api.channel.enum";

export enum SupabaseEvent {
    NEW_MESSAGE = "new-message",
    NOTIFICATION = "notification",
}

export enum NotificationType {
    CLOSED_CONVERSATION = "closed-conversation",
    HUMAN_HANDOFF = "human-handoff",
    CONVERSATION_TRANSFER = "conversation-transfer",
}

export interface Notification {
    message: string;
    apiSource:APISource;
}

class SupabaseChannels {
    supabase: SupabaseClient;
    constructor() {
        this.supabase = createClient()
    }

    async sendMessageToChannels( conversationId: string, payload: ConversationDetail | Notification, event: SupabaseEvent ) {
      
        await this.supabase
        .channel(`conversation-messages-${conversationId}`, {
          config: { broadcast: { self: false } },
        })
        .send({
          type: "broadcast",
          event,
          payload
        });
    }

    async sendOrganizationMessage(organizationId:string, conversationId:string, notificationType:NotificationType, agentId:string){
        await this.supabase
        .channel(`organization-${organizationId}`, {
          config: { broadcast: { self: false } },
        })
        .send({
          type: "broadcast",
          event:SupabaseEvent.NOTIFICATION,
          payload: {
            notificationType,
            conversationId,
            agentId
          }
        });
    }

    async offerConversationToUser(userId:string, conversationId:string, timeInSeconds:number){
        await this.supabase
        .channel(`user-${userId}`, {
          config: { broadcast: { self: false } },
        })
        .send({
          type: "broadcast",
          event:SupabaseEvent.NOTIFICATION,
          payload: {  
            notificationType: NotificationType.HUMAN_HANDOFF,
            conversationId,
            timeInSeconds
          }
        });
    }

    async TransferNotfication(userId:string, conversationId:string, actionExecutorUserId:string) {
      await this.supabase
      .channel(`user-${userId}`,{
        config: {broadcast: {self: false}},
      })
      .send({
        type: "broadcast",
        event: SupabaseEvent.NOTIFICATION,
        payload: {
          notificationType: NotificationType.CONVERSATION_TRANSFER,
          conversationId,
          actionExecutorUserId
        }
      })
      }
}

export const supabaseChannels = new SupabaseChannels()  