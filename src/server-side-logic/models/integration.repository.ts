import { BaseManager } from './baseManager';
import { ExternalIntegrationTool } from './external_integration_tool.repository';
import { CustomIntegrationTool } from './custom-integration-tool.repository';

export enum IntegrationType {
  EXTERNAL = "external",
  CUSTOM = "custom",
}

export interface Integration {
  id: number;
  agent_id: string;
  apps: string
  type: IntegrationType
  external_integration_tool: ExternalIntegrationTool[]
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

  async getExternalSavedActions(agentId: string, appName: string){

    return this.findOne({ agent_id: agentId,type: IntegrationType.EXTERNAL, apps: appName }, 
      ["id", "created_at", "agent_id","external_integration_tool(id,action_id,external_action!action_id(id,action_name))"]
    )

  }

  async getExternalAndCustomActions( agentId: string ) {
    return this.findMany({ agent_id: agentId }, 
      ["id", "created_at", "agent_id","type","apps","external_integration_tool(action_id,external_action!action_id(id,action_name)),custom_integration_tool(name,is_active)"]
    )
  }
}

export const integrationManager = new IntegrationManager();