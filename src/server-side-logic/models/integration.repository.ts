import { BaseManager } from './baseManager';
import { ComposioIntegrationTool } from './composio_integration_tool.repository';
import { CustomIntegrationTool } from './custom-integration-tool.repository';

export enum IntegrationType {
  COMPOSIO = "composio",
  CUSTOM = "custom",
}

export interface Integration {
  id: number;
  agent_id: string;
  organization_id: string;
  apps: string
  type: IntegrationType
  composio_integration_tool: ComposioIntegrationTool[]
  custom_integration_tool: CustomIntegrationTool[]
}

class IntegrationManager extends BaseManager<Integration> {
  tablename = 'integration';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async getIntegrationByAgentId(agentId: string){
    return this.findMany({ agent_id: agentId })
  }

  async getComposioSavedActions(agentId: string, appName: string){

    return this.findOne({ agent_id: agentId,type: IntegrationType.COMPOSIO, apps: appName }, 
      ["id", "created_at", "agent_id","composio_integration_tool(id,action_id,composio_action!action_id(id,action_name,description,method))"]
    )

  }

  async getComposioAndCustomActions( agentId: string, organizationId?: string ) {
    const whereClause: any = { agent_id: agentId };
    if (organizationId) {
      whereClause.organization_id = organizationId;
    }
    
    return this.findMany(whereClause, 
      ["id", "created_at", "agent_id","organization_id","type","apps","composio_integration_tool(id,action_id,composio_action!action_id(id,action_name,description,method)),custom_integration_tool(name,is_active,description)"]
    )
  }
}

export const integrationManager = new IntegrationManager();