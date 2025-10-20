import { BaseManager } from "./baseManager";

export enum  LogAction{
    TRANSFER = "TRANSFER",
    ACCEPT = "ACCEPT",
    DECLINE = "DECLINE"
}

export interface ConversationTransferLog {
    id: string;
    conversation_id:string;
    from_user_id:string;
    to_user_id:string;
    action_executor_user_id:string;
    created_at:Date;
    action:LogAction;
}

class ConversationTransferLogRepository extends BaseManager<ConversationTransferLog> {
    tablename = 'conversation_transfer_log';
  
    constructor(isAdmin: boolean = false) {
      super(isAdmin);
    }

    async insertConversationTransferLog(conversationTransferLog: Partial<ConversationTransferLog>){
        return this.createOne(conversationTransferLog);
    }
}
  
export function getConversationTransferLogManager(isAdmin: boolean = false) {
    const conversationTransferLogManager = new ConversationTransferLogRepository(isAdmin);
    return conversationTransferLogManager;
}