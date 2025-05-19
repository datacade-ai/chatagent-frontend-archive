import { createClient } from "@/../../supabase/client";
import { SupabaseClient } from "@supabase/supabase-js";
import { ConversationDetail } from "./conversation-detail.repository";

export enum SupabaseEvent {
    NEW_MESSAGE = "new-message",
    NOTIFICATION = "notification",
}

export interface Notification {
    message: string;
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
}

export const supabaseChannels = new SupabaseChannels()  