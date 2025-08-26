import { BaseManager } from './baseManager';

export interface Customer {
  id: number;
  name?: string;
  whatsapp_phone_number: string;
  whatsapp_phone_number_id: string;
  instagram_account_id: string;
  widget_user_id: string;
}

export interface CreateWhatsappCustomer {
  whatsapp_phone_number: string;
  whatsapp_phone_number_id: string;
  name?: string;
}

export interface CreateInstagramCustomer {
  instagram_account_id: string;
}

export interface CreateWidgetCustomer {
  widget_user_id: string;
}

class CustomerManager extends BaseManager<Customer> {
  tablename = 'customer';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async getCustomerByPhoneNumberAndPhoneNumberId(phone_number: string, phone_number_id: string){
    return this.findOne({ whatsapp_phone_number: phone_number, whatsapp_phone_number_id: phone_number_id })
  }

  async getCustomerByInstagramAccountId(instagram_account_id: string){
    return this.findOne({ instagram_account_id: instagram_account_id })
  }

  async createCustomer(customer: CreateWhatsappCustomer | CreateInstagramCustomer | CreateWidgetCustomer ){
    return this.createOne( customer )
  }

  async getCustomerByWidgetUserId(widget_user_id: string){
    return this.findOne({ widget_user_id: widget_user_id })
  }
  
}

export function getCustomerManager(isAdmin: boolean = false) {
  const customerManager = new CustomerManager(isAdmin);
  return customerManager;
}