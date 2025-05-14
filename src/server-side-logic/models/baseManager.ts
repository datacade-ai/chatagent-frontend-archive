  import { SupabaseClient } from "@supabase/supabase-js";
  import { createClient } from "../../../supabase/server";
  export abstract class BaseManager<T> {
    supabase!: SupabaseClient;
    abstract tablename: string;

    private async createClient() {

      if ( this.supabase ) {
        return
      }

      this.supabase = await createClient();
    }

    async findBy(where: Partial<T>,select: string[] = ["*"],limit: number = 1,orderBy: string = "id",ascending: boolean = false): Promise<T[]> {
        await this.createClient();
        console.log("select", select)
        let query = this.supabase
              .from(this.tablename)
              .select(select.join(","))
          
          for (const key in where) {
              const value = where[key as keyof T]
              if (value !== undefined && value !== null) {
                  query = query.eq(key, value as any)
              }
          }
          console.log("query", query)
          const { data, error } = await query.limit(limit).order(orderBy,{ascending: ascending})
          if (error) throw error

          return data as T[]
    }

    async createOne(entity: Partial<T>): Promise<T> {
      await this.createClient();

      const { data, error } = await this.supabase.from(this.tablename).insert(entity).select().single()
      if (error) throw error
      return data as T
    }

    async createMany(entities: Partial<T>[]): Promise<T[]> {
      await this.createClient();
      const { data, error } = await this.supabase.from(this.tablename).insert(entities).select()
      if (error) throw error
      return data as T[]
    }
    
    async update(where: Partial<T>, entity: Partial<T | T[]>): Promise<void> {
      await this.createClient();
      
      let query = this.supabase.from(this.tablename).update(entity)

      for (const key in where) {
        const value = where[key as keyof T]
        if (value !== undefined && value !== null) {
          query = query.eq(key, value as any)
        }
      }
      
      const { error } = await query
      if (error) throw error
    }
  }

