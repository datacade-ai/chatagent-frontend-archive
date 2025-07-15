import { ClientBaseManager } from "./baseManager";



interface Analytics {
    agent_id: string;
    conversation_count: number;
}
export class AnalyticsRepository extends ClientBaseManager<Analytics> {
    tablename = "conversations";

    async getAgentSummary(agentId: string, fromDate: string, toDate: string) {
        try {
            const { data, error } = await this.getClient().rpc('get_agent_summary', {
                from_date: fromDate,
                input_agent_id: agentId,
                to_date: toDate
            });
            
            if (error) {
                console.error('Database error:', error);
                return null;
            }
            
            // RPC returns an array, get the first (and should be only) result
            const result = Array.isArray(data) && data.length > 0 ? data[0] : null;
            
            return result;
        } catch (error) {
            console.error('Error in getConversationCountByAgentId:', error);
            return null;
        }
    } 
    async getConversationSummary(agentId: string, fromDate: string, toDate: string) {
        try {
            const { data, error } = await this.getClient().rpc('get_conversation_summary', {
                from_date: fromDate,
                input_agent_id: agentId,
                to_date: toDate
            });
            
            if (error) {
                console.error('Database error:', error);
                return null;
            }
            
            return data;
        } catch (error) {
            console.error('Error in getConversationSummary:', error);
            return null;
        }
    }
}

