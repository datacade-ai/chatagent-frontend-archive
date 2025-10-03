import { BaseManager } from "./baseManager";
import { ConversationDetail } from "./conversation-detail.repository";
import { Agent } from "./agent.repository";
import { Customer } from "./customer.repository";

export enum ConversationStatus {
  AI = "AI",
  HUMAN = "human",
}

export enum ConversationChannel {
  WIDGET = "widget",
  WHATSAPP = "whatsapp",
  PLAYGROUND = "playground",
  INSTAGRAM = "instagram",
  MESSENGER = "messenger",
}

export enum ConversationCloser {
  AI = "AI",
  HUMAN = "human",
  MAX_TIME_REACHED = "max_time_reached",
}

export enum ConversationHandoverBy {
  AI = "AI",
  HUMAN = "human",
}

export interface Conversation {
  id: string;
  agent_id: string;
  status: ConversationStatus;
  organization_id: string;
  created_at: Date;
  updated_at: Date;
  is_closed: boolean;
  conversation_details: ConversationDetail[];
  agents: Agent;
  channel: ConversationChannel;
  customer_id: number;
  summary: string;
  closed_at: Date;
  closed_by: ConversationCloser;
  handoff_at: Date;
  handoff_by: ConversationHandoverBy;
  handed_off_to: string | null;
  customer: Customer;
  sentiment: string;
  is_followed_up: boolean;
  is_followed_up_date: Date | null;
}

export interface CreateConversation {
  agent_id: string;
  status: ConversationStatus;
  organization_id: string;
  channel: ConversationChannel;
  customer_id?: number;
}

export interface Filters {
  channels?: string[];
  statuses?: string[];
  handlers?: string[];
  dateRange?: { from: Date | undefined; to: Date | undefined };
  assignees?: string[];
}

export class ConversationManager extends BaseManager<Conversation> {
  tablename = "conversations";

  constructor(isAdmin: boolean = false) {
    super(isAdmin);
  }

  async createConversation(conversation: CreateConversation) {
    return this.createOne(conversation);
  }

  async getConversationById(
    conversationId: string,
    checkIsClosed: boolean = true
  ) {
    return this.findOne({
      id: conversationId,
      ...(checkIsClosed && { is_closed: false }),
    });
  }

  async updateConversation(
    conversationId: string,
    conversation: Partial<Conversation>
  ) {
    return this.update({ id: conversationId }, conversation);
  }

  async getUserHandedOffCount(userId: string): Promise<number> {
    const client = await this.getClient();

    const { data, error } = await client
      .from("users")
      .select("handed_off_count")
      .eq("user_id", userId)
      .single();

    if (error) throw error;
    return data.handed_off_count || 0;
  }

  async updateUserHandedOffCount(
    userId: string,
    newCount: number
  ): Promise<void> {
    const client = await this.getClient();

    const { error } = await client
      .from("users")
      .update({ handed_off_count: newCount })
      .eq("user_id", userId);

    if (error) throw error;
  }

  async getOpenConversations() {
    return this.findMany(
      { is_closed: false },
      [
        "id",
        "created_at",
        "agent_id",
        "is_closed",
        "conversation_details( id,sender_type,created_at )",
        "agents!agent_id(id, max_time_to_close)",
      ],
      undefined,
      undefined,
      undefined,
      {
        channel: ConversationChannel.PLAYGROUND,
      }
    );
  }

  async getConversationWithCustomerDetails(conversationId: string) {
    try {
      return this.findOne({ id: conversationId }, [
        "id",
        "customer_id",
        "customer!customer_id(id, whatsapp_phone_number, whatsapp_phone_number_id, instagram_account_id, messenger_user_id )",
      ]);
    } catch (error) {
      console.error("Error getting conversation with customer details", error);
      throw error;
    }
  }

  async getConversationByCustomerId(customerId: number) {
    return this.findOne({
      is_closed: false,
      customer_id: customerId,
    });
  }

  async getConversationByCustomerIdAndAgentId(
    customerId: number,
    agentId: string
  ) {
    return this.findOne({
      is_closed: false,
      customer_id: customerId,
      agent_id: agentId,
    });
  }

  async updateConversationSummary(conversationId: string, summary: string) {
    return this.update({ id: conversationId }, { summary });
  }

  async getConversationsByAgentId(agentId: string) {
    return this.findMany({ agent_id: agentId }, ["id"]);
  }

  async getOpenAiConversationsByAgentId(agentId: string) {
    return this.findMany(
      { agent_id: agentId, status: ConversationStatus.AI, is_closed: false },
      ["id"],
      undefined,
      undefined,
      undefined,
      { channel: ConversationChannel.PLAYGROUND }
    );
  }

  async getOpenConversationsByWidgetUserId(
    widgetUserId: string,
    agentId: string
  ) {
    const client = await this.getClient();

    const { data, error } = await client
      .from("conversations")
      .select("* , conversation_details(*), customer!inner(id,widget_user_id)")
      .eq("is_closed", false)
      .eq("customer.widget_user_id", widgetUserId)
      .eq("agent_id", agentId)
      .order("created_at", { ascending: true })
      .maybeSingle();

    if (error) return null;
    return data as Conversation;
  }

  async findLeastLoadedUser(organizationId: string): Promise<string> {
    const client = await this.getClient();

    const { data, error } = await client
      .from("users")
      .select("user_id")
      .eq("organization_id", organizationId)
      .eq("status", "online")
      .not("role", "in", "(owner,admin)")
      .order("handed_off_count", { ascending: true, nullsFirst: true })
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("No available users found for assignment");

    return data.user_id;
  }

  // async getTicketsFromOrganization(
  //   orgId: string,
  //   consolidatedMode: boolean,
  //   agentId: string,
  //   userRole: string,
  //   user_id: any,
  //   page: number = 0,
  //   append: boolean = false,
  //   filters: Filters
  // ) {
  //   const pageSize = 20;
  //   let totalCount = 0;
  //   let error = null;
  //   const client = await this.getClient();

  //   let countQuery = client
  //     .from("conversations")
  //     .select("*", { count: "exact", head: true })
  //     .eq("organization_id", orgId);

  //   let dataQuery = client
  //     .from("conversations")
  //     .select(
  //       `
  //         *,
  //         customer:customer_id(
  //           whatsapp_phone_number,
  //           name
  //         ),
  //         sentiment,
  //         conversation_tags:conversation_tags!conversation_id(
  //           id,
  //           tag_name,
  //           subtags
  //         ),
  //         assigned_user:handed_off_to(
  //           id,
  //           full_name,
  //           user_id
  //         )
  //       `
  //     )
  //     .eq("organization_id", orgId);

  //   if (!consolidatedMode) {
  //     countQuery = countQuery.eq("agent_id", agentId);
  //     dataQuery = dataQuery.eq("agent_id", agentId);
  //   } else if(consolidatedMode && userRole !== "owner" && userRole !== "admin") {
  //     countQuery = countQuery.eq("handed_off_to", user_id);
  //       dataQuery = dataQuery.eq("handed_off_to", user_id);
  //   }

  //   const activeFilters = filters;

  //   if (activeFilters.channels && activeFilters.channels.length > 0) {
  //     countQuery = countQuery.in("channel", activeFilters.channels);
  //     dataQuery = dataQuery.in("channel", activeFilters.channels);
  //   }

  //   if (activeFilters.statuses && activeFilters.statuses.length > 0) {
  //     if (
  //       activeFilters.statuses.includes("open") &&
  //       !activeFilters.statuses.includes("closed")
  //     ) {
  //       countQuery = countQuery.eq("is_closed", false);
  //       dataQuery = dataQuery.eq("is_closed", false);
  //     } else if (
  //       activeFilters.statuses.includes("closed") &&
  //       !activeFilters.statuses.includes("open")
  //     ) {
  //       countQuery = countQuery.eq("is_closed", true);
  //       dataQuery = dataQuery.eq("is_closed", true);
  //     }
  //   }

  //   if (activeFilters.handlers && activeFilters.handlers.length > 0) {
  //     const handlerStatuses = activeFilters.handlers.map((h) =>
  //       h == "human" ? h.toLowerCase() : h.toUpperCase()
  //     );

  //     if (handlerStatuses.includes("human") && userRole === "member") {
  //       countQuery = countQuery.or(
  //         `and(status.eq.human,handed_off_to.eq.${user_id}),status.in.(${handlerStatuses.filter((h) => h !== "human").join(",")})`
  //       );
  //       dataQuery = dataQuery.or(
  //         `and(status.eq.human,handed_off_to.eq.${user_id}),status.in.(${handlerStatuses.filter((h) => h !== "human").join(",")})`
  //       );
  //     } else {
  //       countQuery = countQuery.in("status", handlerStatuses);
  //       dataQuery = dataQuery.in("status", handlerStatuses);
  //     }
  //   } else if (userRole === "member") {
  //     countQuery = countQuery.or(
  //         `and(status.eq.human,handed_off_to.eq.${user_id}),status.eq.AI`
  //     );
  //     dataQuery = dataQuery.or(
  //       `and(status.eq.human,handed_off_to.eq.${user_id}),status.eq.AI`
  //     );
  //   }

  //   if (activeFilters.dateRange?.from || activeFilters.dateRange?.to) {
  //     if (activeFilters.dateRange.from) {
  //       const startDate = activeFilters.dateRange.from.toISOString();
  //       countQuery = countQuery.gte("created_at", startDate);
  //       dataQuery = dataQuery.gte("created_at", startDate);
  //     }

  //     if (activeFilters.dateRange.to) {
  //       const endDate = new Date(activeFilters.dateRange.to);
  //       endDate.setHours(23, 59, 59, 999);
  //       const endDateString = endDate.toISOString();
  //       countQuery = countQuery.lte("created_at", endDateString);
  //       dataQuery = dataQuery.lte("created_at", endDateString);
  //     }
  //   }

  //   // NEW: filter by handed_off_to if assignees selected
  //   if (activeFilters.assignees && activeFilters.assignees.length > 0) {
  //     countQuery = countQuery.in("handed_off_to", activeFilters.assignees);
  //     dataQuery = dataQuery.in("handed_off_to", activeFilters.assignees);
  //   }

  //   const { count, error: countError } = await countQuery;

  //   if (countError) {
  //     console.error("Error fetching count:", countError);
  //   } else {
  //     totalCount = count || 0;
  //   }

  //   console.log("Data Query", dataQuery);
  //   console.log("fileters in the route", filters);

  //   const { data, error: conversationsError } = await dataQuery
  //     .order("created_at", { ascending: false })
  //     .range(page * pageSize, (page + 1) * pageSize - 1);

  //   if (conversationsError) {
  //     console.error("Error fetching conversations:", conversationsError);
  //     error = "Error fetching tickets";
  //   } else if (data) {
  //     console.log("Data", data);
  //     // Fetch latest messages separately for better performance
  //     const conversationIds = data.map((conv) => conv.id);

  //     const { data: conversationDetails } = await client.rpc(
  //       "get_latest_messages",
  //       {
  //         conversation_ids: conversationIds,
  //       }
  //     );

  //     return {
  //       data: data,
  //       count: totalCount,
  //       conversationDetails: conversationDetails,
  //     };
  //   }
  // }

  async getTicketsFromOrganization(
    orgId: string,
    consolidatedMode: boolean,
    agentId: string,
    userRole: string,
    user_id: string,
    page: number = 0,
    append: boolean = false,
    filters: Filters
  ) {
    const pageSize = 20;
    let totalCount = 0;
    let error: string | null = null;
  
    try {
      const client = await this.getClient();
  
      // ✅ Build base condition separately
      const baseFilter = (query: any) => query.eq("organization_id", orgId);
  
      // ✅ Count query
      let countQuery = baseFilter(
        client.from("conversations").select("*", { count: "exact", head: true })
      );
  
      // ✅ Data query
      let dataQuery = baseFilter(
        client.from("conversations").select(
          `
            *,
            customer:customer_id(
              whatsapp_phone_number,
              name
            ),
            sentiment,
            conversation_tags:conversation_tags!conversation_id(
              id,
              tag_name,
              subtags
            ),
            assigned_user:handed_off_to(
              id,
              full_name,
              user_id
            )
          `
        )
      );
  
      // ✅ Role / scope filtering
      if (!consolidatedMode) {
        dataQuery = dataQuery.eq("agent_id", agentId);
        countQuery = countQuery.eq("agent_id", agentId);
      } else if (consolidatedMode && userRole !== "owner" && userRole !== "admin") {
        dataQuery = dataQuery.eq("handed_off_to", user_id);
        countQuery = countQuery.eq("handed_off_to", user_id);
      }
  
      // ✅ Channels filter
      if (filters.channels?.length) {
        dataQuery = dataQuery.in("channel", filters.channels);
        countQuery = countQuery.in("channel", filters.channels);
      }
  
      // ✅ Status filter
      if (filters.statuses?.length) {
        const statuses = filters.statuses;
        if (statuses.includes("open") && !statuses.includes("closed")) {
          dataQuery = dataQuery.eq("is_closed", false);
          countQuery = countQuery.eq("is_closed", false);
        } else if (statuses.includes("closed") && !statuses.includes("open")) {
          dataQuery = dataQuery.eq("is_closed", true);
          countQuery = countQuery.eq("is_closed", true);
        }
      }
  
      // ✅ Handler filter
      if (filters.handlers?.length) {
        const handlerStatuses = filters.handlers.map(h =>
          h === "human" ? h.toLowerCase() : h.toUpperCase()
        );
  
        if (handlerStatuses.includes("human") && userRole === "member") {
          const otherStatuses = handlerStatuses.filter(h => h !== "human").join(",");
          const orClause = otherStatuses
            ? `and(status.eq.human,handed_off_to.eq.${user_id}),status.in.(${otherStatuses})`
            : `and(status.eq.human,handed_off_to.eq.${user_id})`;
  
          dataQuery = dataQuery.or(orClause);
          countQuery = countQuery.or(orClause);
        } else {
          dataQuery = dataQuery.in("status", handlerStatuses);
          countQuery = countQuery.in("status", handlerStatuses);
        }
      } else if (userRole === "member") {
        const orClause = `and(status.eq.human,handed_off_to.eq.${user_id}),status.eq.AI`;
        dataQuery = dataQuery.or(orClause);
        countQuery = countQuery.or(orClause);
      }
  
      // ✅ Date range filter
      if (filters.dateRange?.from) {
        const start = filters.dateRange.from.toISOString();
        dataQuery = dataQuery.gte("created_at", start);
        countQuery = countQuery.gte("created_at", start);
      }
  
      if (filters.dateRange?.to) {
        const end = new Date(filters.dateRange.to);
        end.setHours(23, 59, 59, 999);
        const endIso = end.toISOString();
        dataQuery = dataQuery.lte("created_at", endIso);
        countQuery = countQuery.lte("created_at", endIso);
      }
  
      // ✅ Assignee filter
      if (filters.assignees?.length) {
        dataQuery = dataQuery.in("handed_off_to", filters.assignees);
        countQuery = countQuery.in("handed_off_to", filters.assignees);
      }
  
      // ✅ Run queries in parallel
      const [{ count, error: countError }, { data, error: dataError }] =
        await Promise.all([
          countQuery,
          dataQuery
            .order("created_at", { ascending: false })
            .range(page * pageSize, (page + 1) * pageSize - 1)
        ]);
  
      if (countError) {
        console.error("Count error:", countError);
        error = "Error fetching ticket count";
      } else {
        totalCount = count || 0;
      }
  
      if (dataError) {
        console.error("Data error:", dataError);
        error = "Error fetching tickets";
      }
  
      // ✅ Fetch latest messages via RPC
      let Newdata: any[] = [];
      
      if (data?.length) {
        const conversationIds = data.map((conv: any) => conv.id);
        const { data: details, error: detailsError } = await client.rpc(
          "get_latest_messages",
          { conversation_ids: conversationIds }
        );
        
        if (detailsError) {
          console.error("Details error:", detailsError);
        } else {
          if (details && data?.length) {
            const detailsByConvId = new Map(
              details.map((d: any) => [d.conversation_id, d])
            );
          
             Newdata = data.map((conv: any) => ({
              ...conv,
              latest_message: detailsByConvId.get(conv.id) || null
            }));
          }
          

          
        }
      }
  
      return {
        data: Newdata || [],
        totalCount,
        error
      };
    } catch (err) {
      console.error("Unexpected error:", err);
      return {
        data: [],
        totalCount: 0,
        error: "Unexpected server error"
      };
    }
  }
  
  
}

export function getConversationManager(isAdmin: boolean = false) {
  const conversationManager = new ConversationManager(isAdmin);
  return conversationManager;
}
