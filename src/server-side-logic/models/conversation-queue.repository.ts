import { BaseManager } from "./baseManager";
import { ConversationQueueUserLedger } from "./conversation-queue-user-ledger";
import { Conversation } from "./conversation.repository";

export enum ConversationQueueStatus {
    ACCEPTED = 'accepted',
    QUEUED = 'queued'
}

export interface ConversationQueue {
    id: string;
    cut_off_time: Date;
    conversation_id:string;
    organization_id:string;
    status: ConversationQueueStatus;
    conversation:Conversation;
    last_offered_to: string | null;
}

class ConversationQueueManager extends BaseManager<ConversationQueue> {
    tablename = 'conversation_queue';
  
    constructor(isAdmin: boolean = false) {
      super(isAdmin);
    }

    async insertConversationQueue(conversationId: string, cutOffTime: Date, lastOfferedTo: string|null){
        return this.createOne({ conversation_id: conversationId, cut_off_time: cutOffTime, status: ConversationQueueStatus.QUEUED, last_offered_to: lastOfferedTo });
    }

    async updateConversationQueue(conversationId: string, conversationInQueue: Partial<ConversationQueue>){
        return this.update({ conversation_id: conversationId }, conversationInQueue);
    }

    async getConversationQueue(conversationId: string){
        return this.findOne({ conversation_id: conversationId });
    }

    async getCuttoffConversations(){
        const client = await this.getClient();
        
        const { data, error } = await client
            .from(this.tablename)
            .select("*, conversation:conversation_id(id,organization_id,conversation_queue_user_ledger(*),organization:organization_id(id,time_to_offer_conversation))")
            .eq("status", ConversationQueueStatus.QUEUED)
            .lt("cut_off_time", new Date().toISOString())
            .order("created_at", { ascending: true });
        
        if (error) throw error;

        return data as ConversationQueue[];
    }

    async deleteConversationQueue(conversationId: string){
        return this.deleteBy({ conversation_id: conversationId });
    }

  }
  
  export function getConversationQueueManager(isAdmin: boolean = false) {
    const conversationQueueManager = new ConversationQueueManager(isAdmin);
    return conversationQueueManager;
  }