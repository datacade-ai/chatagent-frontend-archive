import { BaseManager } from './baseManager';

export interface ComposioAction {
  id: number;
  action_name: string;
  app_name: string;
  description: string;
  method: string;
}

class ComposioActionManager extends BaseManager<ComposioAction> {
  tablename = 'composio_action';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async getComposioActionByNames(appName: string )
  {
    const data = await this.findMany( { app_name:appName })
    return data
  }

}

export const composioActionManager = new ComposioActionManager(true);