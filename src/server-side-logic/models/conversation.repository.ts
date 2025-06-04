import { BaseManager } from './baseManager';
import { ConversationDetail } from './conversation-detail.repository';
import { Agent } from './agent.repository';

export enum ConversationStatus {
  AI = "AI",
  HUMAN = "human"
}

export enum ConversationChannel {
  WIDGET = "widget",
  WHATSAPP = "whatsapp",
  PLAYGROUND = "playground"
}

export enum ConversationCloser {
  AI = "AI",
  HUMAN = "human",
  MAX_TIME_REACHED = "max_time_reached"
}

export enum ConversationHandoverBy {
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
  is_closed: boolean;
  conversation_details: ConversationDetail[];
  agents: Agent;
  channel: ConversationChannel;
  customer_id: number;
  summary: string;
  closed_at: Date;
  closed_by: ConversationCloser;
  handoff_at: Date;
  handoff_by: ConversationHandoverBy;
}

export interface CreateConversation {
  thread_id: string;
  agent_id: string;
  status: ConversationStatus;
  organization_id: string;
  channel: ConversationChannel;
  customer_id?: number;
}

export class ConversationManager extends BaseManager<Conversation> {
  tablename = 'conversations';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async createConversation(conversation: CreateConversation){
    return this.createOne(conversation)
  }

  async getConversationByThreadId(threadId: string){
    return this.findBy({thread_id: threadId})
  }

  async getConversationById(conversationId: string){
    return this.findBy({ id: conversationId, is_closed: false })
  }

  async updateConversation(conversationId: string, conversation: Partial<Conversation>){
    return this.update({ id: conversationId }, conversation)
  }

  async getOpenConversations() {
    console.log("getOpenConversations")
    return this.findBy(
      { is_closed: false },
      ["id", "created_at", "agent_id","is_closed", "conversation_details( id,sender_type,created_at )", "agents!agent_id(id, max_time_to_close)"]
    )
  }

  async getConversationByCustomerId(customerId: number) {
    return this.findBy(
      { 
        is_closed: false,
        customer_id: customerId
      }
    )
  }

  async updateConversationSummary(conversationId: string, summary: string) {
    return this.update({ id: conversationId }, { summary })
  }
}

export const conversationManager = new ConversationManager();
export const conversationManagerAdmin = new ConversationManager(true);
