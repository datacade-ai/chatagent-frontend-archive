import { BaseManager } from "./baseManager";

export interface ConversationQueueUserLedger {
    id: string;
    conversation_id:string;
    user_id:string;
    count:number;
}

class ConversationQueueUserLedgerManager extends BaseManager<ConversationQueueUserLedger> {
    tablename = 'conversation_queue_user_ledger';
  
    constructor(isAdmin: boolean = false) {
      super(isAdmin);
    }

    async insertConversationQueueUserLedger(conversationId: string, userId: string, count: number){
        return this.createOne({ conversation_id: conversationId, user_id: userId, count: count });
    }

    async updateConversationQueueUserLedger(conversationId: string, userId: string, count: number){
        return this.update({ conversation_id: conversationId, user_id: userId }, { count });
    }
  }
  
  export function getConversationQueueUserLedgerManager(isAdmin: boolean = false) {
    const conversationQueueUserLedgerManager = new ConversationQueueUserLedgerManager(isAdmin);
    return conversationQueueUserLedgerManager;
  }