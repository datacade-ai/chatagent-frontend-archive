import { BaseManager } from "./baseManager";

export enum UserStatus {
    ONLINE = "online",
    OFFLINE = "offline",
    AUX = "aux",
}

export interface User {
    id: string;
    organization_id: string;
    user_id: string;
    handed_off_count: number;
    status: UserStatus;
    max_conversations_count: number;
}

class UserManager extends BaseManager<User> {
    tablename = 'users';
  
    constructor(isAdmin: boolean = false) {
      super(isAdmin);
    }

    async findUserById(userId: string) {
        return this.findOne({ user_id: userId });
    }
  
    async findAllAvailableUsers(organizationIds: string[]){
        const client = await this.getClient();
    
        const { data, error } = await client
          .from("users")
          .select("user_id,organization_id,max_conversations_count,handed_off_count")
          .in("organization_id", organizationIds)
          .eq("status", "online")
          .not("role", "in", "(owner,admin)")
          .order("handed_off_count", { ascending: true, nullsFirst: true })
          .order("created_at", { ascending: true })

        if (error) throw error;
        return data as unknown as User[];
    }

    async updateUserHandedOffCount( userId: string,newCount: number){
        return this.update({ user_id: userId }, { handed_off_count: newCount });
    }
  }
  
  export function getUserManager(isAdmin: boolean = false) {
    const userManager = new UserManager(isAdmin);
    return userManager;
  }