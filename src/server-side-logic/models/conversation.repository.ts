import { BaseManager } from './baseManager';
import { ConversationDetail } from './conversation-detail.repository';
import { Agent } from './agent.repository';

export enum ConversationStatus {
  AI = "AI",
  HUMAN = "human"
}

export interface Conversation {
  id: string;
  thread_id: string;
  agent_id: string;
  status: ConversationStatus;
  organization_id: string;
  created_at: Date;
  updated_at: Date;
  is_resolved: boolean;
  conversation_details: ConversationDetail[];
  agents: Agent;
}

export interface CreateConversation {
  thread_id: string;
  agent_id: string;
  status: ConversationStatus;
  organization_id: string;
}

class ConversationManager extends BaseManager<Conversation> {
  tablename = 'conversations';

  async createConversation(conversation: CreateConversation){
    return this.createOne(conversation)
  }

  async getConversationByThreadId(threadId: string){
    return this.findBy({thread_id: threadId})
  }

  async getConversationById(conversationId: string){
    return this.findBy({id: conversationId})
  }

  async updateConversation(conversationId: string, conversation: Partial<Conversation>){
    return this.update({ id: conversationId }, conversation)
  }

  async getOpenConversations() {
    return this.findBy(
      { is_resolved: false },
      ["id", "created_at", "agent_id", "conversation_details( id,sender_type,created_at )", "agents!agent_id(id, max_time_to_close)"]
    )
  }
}

export const conversationManager = new ConversationManager();

