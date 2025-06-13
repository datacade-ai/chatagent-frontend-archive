import { SupabaseClient } from "@supabase/supabase-js";
import { createClient, createAdminClient } from "../../../supabase/server";

  export abstract class BaseManager<T> {
    supabase!: SupabaseClient;
    isAdmin!: boolean;
    abstract tablename: string;

    constructor(isAdmin: boolean = false) {
      this.isAdmin = isAdmin
    }

    async createUserClient() {
      this.supabase = await createClient()
    }

    async createAdminClient() {
      this.supabase = await createAdminClient()
    }

    async initializeClient() {
      if ( this.supabase ) {
        return
      }

      if ( this.isAdmin ) {
        await this.createAdminClient()
      } else {
        await this.createUserClient()
      }
    }

    async findOne( where: Partial<T>,select: string[] = ["*"],orderBy: string = "id",ascending: boolean = false ): Promise<T> {
      await this.initializeClient()

      let query = this.supabase
              .from(this.tablename)
              .select(select.join(","))
          
          for (const key in where) {
              const value = where[key as keyof T]
              if (value !== undefined && value !== null) {
                  query = query.eq(key, value as any)
              }
          }
          const { data, error } = await query.order(orderBy,{ascending: ascending}).maybeSingle()
          if (error) throw error

          return data as T
    }

    async findMany( where: Partial<T>,select: string[] = ["*"],limit: number = 1,orderBy: string = "id",ascending: boolean = false ): Promise<T[]> {
      await this.initializeClient()

      let query = this.supabase
              .from(this.tablename)
              .select(select.join(","))
          
          for (const key in where) {
              const value = where[key as keyof T]
              if (value !== undefined && value !== null) {
                  query = query.eq(key, value as any)
              }
          }

          const { data, error } = await query.limit(limit).order(orderBy,{ascending: ascending})
          if (error) throw error

          return data as T[]
    }

    async createOne(entity: Partial<T>): Promise<T> {
      await this.initializeClient()

      const { data, error } = await this.supabase.from(this.tablename).insert(entity).select().single()
      if (error) throw error
      return data as T
    }

    async createMany(entities: Partial<T>[]): Promise<T[]> {
      await this.initializeClient()

      const { data, error } = await this.supabase.from(this.tablename).insert(entities).select()
      if (error) throw error
      return data as T[]
    }
    
    async update(where: Partial<T>, entity: Partial<T | T[]>): Promise<void> {
      await this.initializeClient()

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

