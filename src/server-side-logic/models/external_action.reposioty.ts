import { BaseManager } from './baseManager';

export interface ExternalAction {
  id: number;
  action_name: string;
  app_name: string;
  method: string;
  description: string;
}

class ExternalActionManager extends BaseManager<ExternalAction> {
  tablename = 'external_action';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async getExternalActionByNames(appName: string ){
    return this.findMany( { app_name:appName })
  }

}

export const externalActionManager = new ExternalActionManager(true);