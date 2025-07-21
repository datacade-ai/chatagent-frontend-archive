import { BaseManager } from "./baseManager";

export interface Tags {
  id:number;
  agent_id:string;
  tag_name:string;
  subtags:string[];
}

class TagsManager extends BaseManager<Tags> {
  tablename = 'tags';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async getTagsByAgentId(agentId: string): Promise<Tags[]> {
    return this.findMany({ agent_id: agentId },["subtags","tag_name"]);
  }

  async updateTag(agentId: string, tagName: string, subTags: string[]) {
    const tag = await this.findOne({
        agent_id: agentId,
        tag_name: tagName
    })

    if (!tag) throw new Error("Tag not found")

    tag.subtags = subTags
    await this.update({id:tag.id},tag)
  }
  
} 

export const tagsManager = new TagsManager();
export const tagsManagerAdmin = new TagsManager(true);