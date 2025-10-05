import { getInboxRepository } from "../models/inbox.repository";
import { ConversationFilters } from "../utils/conversation-filters";

export class InboxService {
  private repo = getInboxRepository(true);

  async list(orgId: string, filters: ConversationFilters, page = 0, pageSize = 20) {
    return await this.repo.getConversations(orgId, filters, page, pageSize);
  }
}

export function getInboxService() {
  return new InboxService();
}
