import { ClientBaseManager } from "./baseManager";



interface Analytics {
    agent_id: string;
    conversation_count: number;
}
export class AnalyticsRepository extends ClientBaseManager<Analytics> {
    tablename = "conversations";

    async getConversationCountByAgentId(agentId: string) {
        return this.count({ agent_id: agentId });
    } 
    
}

