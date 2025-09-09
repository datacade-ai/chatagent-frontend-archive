import { createAdminClient } from "@/../../supabase/server"
import { SupabaseClient } from "@supabase/supabase-js";
import { InstagramAccount } from "./instagram-account.repository";
import { Customer } from "./customer.repository";
import { Conversation } from "./conversation.repository";

class RpcService {
    supabase: SupabaseClient;
    constructor() {
        this.supabase = createAdminClient()
    }

    async getConversationsToClose() {
        const { data, error } = await this.supabase.rpc('get_conversations_to_close')
        if (error) throw error
        return data
    }

    async getInstagramConversationDetail(instagramUserId: string, senderId: string) {
        const { data, error } = await this.supabase.rpc('get_ig_context', { p_instagram_user_id: instagramUserId, p_sender_id: senderId })
        if (error) throw error
        console.log("data->", data)
        return data[0] as unknown as { instagram_account: InstagramAccount, customer:Customer , conversation:Conversation }
    }
}

export const rpcService = new RpcService()  