import { SupabaseClient } from "@supabase/supabase-js";
import { ConversationDetail } from "./conversation-detail.repository";
import { createAdminClient } from "../../../supabase/server";


class SupabaseStorage {
    supabase: SupabaseClient;
    constructor() {
        this.supabase = createAdminClient()
    }

    async uploadFile( filePath: string, file: File ) {
        const { data, error } = await this.supabase.storage.from("audio-image").upload(filePath, file)
        if (error) {
            throw error
        } else {
            return data
        }
    }
}

export const supabaseStorage = new SupabaseStorage()  