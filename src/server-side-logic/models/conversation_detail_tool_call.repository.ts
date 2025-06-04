import { BaseManager } from './baseManager';

export interface Customer {
  id: number;
  whatsapp_phone_number: string;
  whatsapp_phone_number_id: string;
}

export interface ConversationDetailToolCall {
  id?: number;
  conversation_detail_id: number;
  tool_name: string;
  tool_app: string;
}
class ConversationDetailToolCallManager extends BaseManager<ConversationDetailToolCall> {
  tablename = 'conversation_detail_tool_call';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async createConversationDetailToolCalls(conversationDetailToolCalls: ConversationDetailToolCall[]){
    return this.createMany( conversationDetailToolCalls )
  }

}

export const conversationDetailToolCallManager = new ConversationDetailToolCallManager();
export const conversationDetailToolCallManagerAdmin = new ConversationDetailToolCallManager(true);