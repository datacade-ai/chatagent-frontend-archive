import { BaseManager } from './baseManager';

export interface Customer {
  id: number;
  whatsapp_phone_number: string;
  whatsapp_phone_number_id: string;
}

export interface CreateCustomer {
  whatsapp_phone_number: string;
  whatsapp_phone_number_id: string;
}
class CustomerManager extends BaseManager<Customer> {
  tablename = 'customer';

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async getCustomerByPhoneNumberAndPhoneNumberId(phone_number: string, phone_number_id: string){
    return this.findOne({ whatsapp_phone_number: phone_number, whatsapp_phone_number_id: phone_number_id })
  }

  async createCustomer(customer: CreateCustomer){
    return this.createOne( customer )
  }
  
}

export const customerManager = new CustomerManager();
export const customerManagerAdmin = new CustomerManager(true);