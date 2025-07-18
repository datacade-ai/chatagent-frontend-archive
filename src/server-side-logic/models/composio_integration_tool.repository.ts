import { BaseManager } from './baseManager';
import { ComposioAction } from './composio_action.reposioty';

export interface ComposioIntegrationTool {
  id: number;
  action_id: number;
  composio_action: ComposioAction
  integration_id: number;
}

export interface CreateComposioIntegrationTool {
  action_id: number;
  integration_id: number;
  user_id: string;
  organization_id: string;
}

class ComposioIntegrationToolManager extends BaseManager<ComposioIntegrationTool> {
  tablename = 'composio_integration_tool';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async createComposioIntegrationTool(composioIntegrationTool: CreateComposioIntegrationTool){
    return this.createOne(composioIntegrationTool)
  }

  async deleteComposioIntegrationTool(integrationActionId: number){
    return this.deleteById(integrationActionId)
  }
  
}

export const composioIntegrationToolManager = new ComposioIntegrationToolManager();