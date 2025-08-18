import { createClient } from "@/../../supabase/client";
import { SupabaseClient } from "@supabase/supabase-js";
import { ConversationDetail } from "./conversation-detail.repository";

class RpcService {
    supabase: SupabaseClient;
    constructor() {
        this.supabase = createClient()
    }

    async getConversationsToClose() {
        const { data, error } = await this.supabase.rpc('get_conversations_to_close')
        if (error) throw error
        return data
    }
}

export const rpcService = new RpcService()  