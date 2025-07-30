import { conversationService } from "./conversation.service"
import { Conversation } from "../models/conversation.repository"
import { APISource } from "@/enum/api.channel.enum"
import { agentManagerAdmin } from "../models/agent.repository"

class AgentService {

    async updateActiveStatus(agentId: string, is_active: boolean) {
        const agent = await agentManagerAdmin.getById(agentId)

        if( ! agent ) throw new Error("Agent not found")

        if( agent.is_active === is_active ) throw new Error("Agent is already in the same state")

        const promises: Promise<Conversation>[] = []

        if( ! is_active ) {

            const conversations = await conversationService.getAiConversationsByAgentId(agentId)

            conversations.forEach(conversation => {
                promises.push(conversationService.changeStatusToHuman(conversation.id, APISource.INTERNAL))
            })

            await Promise.all(promises)
        }

        await agentManagerAdmin.updateActiveStatus(agentId, is_active)
    }

    async getAgentDetailsById(agentId: string) {
        return agentManagerAdmin.getById(agentId)
    }
}

export const agentService = new AgentService()