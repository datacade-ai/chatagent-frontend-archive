import { tagsManagerAdmin } from "../models/tags.repository";

class TagService {

    async getConversationTags(agentId: string) {
        const tags = await tagsManagerAdmin.getTagsByAgentId(agentId)
        return tags
    }

    async createConversationTag(agentId: string, tagName: string, subTags: string[] = []) {
        const tag = await tagsManagerAdmin.createOne({
            agent_id: agentId,
            tag_name: tagName,
            subtags: subTags
        })
        return tag
    }

    async updateConversationTag(agentId: string, tagName: string, subTags: string[]) {
        const tag = await tagsManagerAdmin.updateTag(agentId, tagName, subTags)
        return tag
    }

    async deleteConversationTag(agentId: string, tagName: string) {
        const tag = await tagsManagerAdmin.findOne({
            agent_id: agentId,
            tag_name: tagName
        })
        
        if (!tag) throw new Error("Tag not found")
        
        await tagsManagerAdmin.deleteById(tag.id)
    }
}

export const tagService = new TagService();