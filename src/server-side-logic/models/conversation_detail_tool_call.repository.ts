import { BaseManager } from './baseManager';
export interface ConversationDetailToolCall {
  id?: number;
  conversation_detail_id: number;
  tool_name: string;
  request?: Object;
  response?: Object;
  sources?: string[];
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