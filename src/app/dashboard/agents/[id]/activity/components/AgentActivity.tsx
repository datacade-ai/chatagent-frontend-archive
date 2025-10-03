"use client";

import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "../../../../../../../supabase/client";
import ChatView from "@/components/ChatView";
import ChatList from "@/components/ChatList";
import { SubscriptionCheck } from "@/utils/subscription-check";
import DashboardLayout from "@/components/dashboard-layout";
import { RealtimeChannel } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { X, Filter, ChevronUp, ChevronDown, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useOrganization } from "@/app/context/OrganizationContext";
import { useUser } from "@/app/context/UserContext";
import { Filters } from "@/server-side-logic/models/conversation.repository";

// Add animation styles
const styles = `
  @keyframes borderFlow {
    0% {
      background-position: 0% 0%;
    }
    50% {
      background-position: 200% 0%;
    }
    100% {
      background-position: 0% 0%;
    }
  }
`;

export type Conversation = {
  id: string;
  status: "AI" | "human";
  organization_id: string;
  agent_id: string;
  channel?: string;
  last_message: string;
  created_at: string | null;
  updated_at: string | null;
  is_closed: boolean;
  customer_id?: number;
  customer?: {
    whatsapp_phone_number: string;
    name?: string;
  };
  latest_message?: {
    message: string;
    sender_type: string;
    created_at: string;
  }[];
  latest_message_timestamp?: string;
  sentiment: string | null;
  conversation_tags: string[] | null;
  handed_off_to?: string | null;
  assigned_user?: {
    id: string;
    full_name: string | null;
    user_id: string;
  } | null;
};

interface AgentActivityProps {
  params: {
    id: string;
  };
  consolidatedMode?: boolean; // New prop to enable organization-only filtering
}

const availableChannels = [
  "widget",
  "whatsapp",
  "instagram",
  "playground",
  "messenger",
];

export default function AgentActivity({
  params,
  consolidatedMode = false,
}: AgentActivityProps) {
  const searchParams = useSearchParams();
  const { users, organizationId } = useOrganization();
  const { user } = useUser();
  const [tickets, setTickets] = useState<Conversation[]>([]);

  useEffect(() => {
    const assignee = searchParams.get("assignee");
    if (assignee) {
      setSelectedAssignees([assignee]);
      setSelectedChannels(["whatsapp", "instagram", "widget", "messenger"]);
      setStatusFilter(["open"]);
      setHandlerFilter(["human"]);
      // fetchTickets(0, false, {
      //   channels: selectedChannels,
      //   statuses: statusFilter,
      //   handlers: handlerFilter,
      //   dateRange: dateRange,
      //   assignees: selectedAssignees,
      // });
    }
  }, []);

  const [selectedTicket, setSelectedTicket] = useState<Conversation | null>(
    null
  );
  const [allFilters, SetAllFilters] = useState<Filters>({
    channels: [],
    statuses: [],
    handlers: [],
    dateRange: {
      from: undefined,
      to: undefined,
    },
    assignees: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadMore, setLoadMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showAgents, setShowAgents] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string[]>(["open"]);
  const [handlerFilter, setHandlerFilter] = useState<string[]>(["human"]);
  const [dateRange, setDateRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({
    from: undefined,
    to: undefined,
  });
  const [showChatList, setShowChatList] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const agentId = params.id;

  useEffect(() => {
    console.log('Loading', loading);
  }, [loading]);

  // const [organizationId, setOrganizationId] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize] = useState(20);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [userR, setUserR] = useState<string | null>(null);
  const [filterChange, setFilterChange] = useState(false);
  const [selectedChannels, setSelectedChannels] = useState<string[]>([
    "whatsapp",
    "instagram",
    "widget",
    "messenger",
  ]);
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);

  const currentFiltersRef = useRef({
    channels: selectedChannels,
    statuses: statusFilter,
    handlers: handlerFilter,
    dateRange: dateRange,
    assignees: selectedAssignees,
  });

  // Normalize org users from OrganizationContext (handles array or single object or { users: [...] })
  const orgUsers: any[] = Array.isArray((users as any)?.users)
    ? (users as any).users
    : Array.isArray(users)
      ? (users as any[])
      : users
        ? [users]
        : [];

  const agentUsers = orgUsers.filter(
    (u) => (u?.role || "").toLowerCase() === "agent"
  );

  

  const conversationIdFromUrl = searchParams.get("conversationId");

  useEffect(() => {
    currentFiltersRef.current = {
      channels: selectedChannels,
      statuses: statusFilter,
      handlers: handlerFilter,
      dateRange: dateRange,
      assignees: selectedAssignees,
    };
  }, [
    selectedChannels,
    statusFilter,
    handlerFilter,
    dateRange,
    selectedAssignees,
  ]);

  const fetchTicketsFromRoute = async (page: number = 0, append: boolean = false) => {
    console.log("Fetching tickets from the route");
    if (agentId && userR && user) {
      try {
        const response = await fetch(
          `/api/inbox/public?orgId=${user.user_metadata.organization_id}&agentId=${agentId}&userRole=${userR}&user_id=${user.id}&page=${page}&append=${append}&filters=${encodeURIComponent(
            JSON.stringify({
              channels: selectedChannels,
              statuses: statusFilter,
              handlers: handlerFilter,
              dateRange,
              assignees: selectedAssignees,
            })
          )}&consolidatedMode=${consolidatedMode}`
        );
        const data = await response.json();

        if(data.error){
          setError(data.error);
          setLoading(false);
          return;
        }
        console.log("Tickets fetched from the route", data);
        if(append){
          setTickets([...tickets, ...data.data]); 
        }else{
          setTickets(data.data);
        }
        setTotalCount(data.totalCount);
        setLoading(false);
      } catch (err) {
        console.error("Error fetching tickets:", err);
      }
    } else {
      console.log(
        "Missing required parameters -->> ",
        "orgId",
        organizationId,
        "agentId",
        agentId,
        "userRole",
        userR,
        "user",
        user,
        "consolidatedMode",
        consolidatedMode
      );
    }
  };

useEffect(() => {
  console.log("----Fetching tickets from the route----");
  fetchTicketsFromRoute(0, false);
}, [organizationId, agentId, userR, user, consolidatedMode, filterChange]);

useEffect(() => {
    fetchTicketsFromRoute(currentPage + 1, true);
}, [loadMore]);

useEffect(() => {
  console.log("filterChange");
}, [filterChange]);

  // const fetchTickets = async (
  //   page: number = 0,
  //   append: boolean = false,
  //   filters?: {
  //     channels?: string[];
  //     statuses?: string[];
  //     handlers?: string[];
  //     dateRange?: { from: Date | undefined; to: Date | undefined };
  //     assignees?: string[]; // NEW
  //   }
  // ) => {
  //   const supabase = createClient();
  //   try {
  //     if (page === 0) {
  //       setLoading(true);
  //     } else {
  //       setLoadingMore(true);
  //     }

  //     const {
  //       data: { user },
  //     } = await supabase.auth.getUser();
  //     if (!user) {
  //       setError("User not authenticated");
  //       setLoading(false);
  //       return;
  //     }

  //     const { data: userData, error: userError } = await supabase
  //       .from("users")
  //       .select("organization_id, role")
  //       .eq("user_id", user.id)
  //       .single();

  //     if (userError) {
  //       console.error("Error fetching user data:", userError);
  //       setError("Error fetching user data");
  //       setLoading(false);
  //       return;
  //     }

  //     const orgId = userData?.organization_id;
  //     const userRole = userData?.role;
  //     setUserR(userRole);
  //     // setOrganizationId(orgId);

  //     let countQuery = supabase
  //       .from("conversations")
  //       .select("*", { count: "exact", head: true })
  //       .eq("organization_id", orgId);

  //     let dataQuery = supabase
  //       .from("conversations")
  //       .select(
  //         `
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
  //       )
  //       .eq("organization_id", orgId);

  //     // Only filter by agent_id if not in consolidated mode
  //     if (!consolidatedMode) {
  //       countQuery = countQuery.eq("agent_id", agentId);
  //       dataQuery = dataQuery.eq("agent_id", agentId);
  //     } else {
  //       if (userRole !== "owner" && userRole !== "admin") {
  //         countQuery = countQuery.eq("handed_off_to", user.id);
  //         dataQuery = dataQuery.eq("handed_off_to", user.id);
  //       }
  //     }
  //     // Apply filters
  //     const activeFilters = filters || {
  //       channels: selectedChannels,
  //       statuses: statusFilter,
  //       handlers: handlerFilter,
  //       dateRange: dateRange,
  //       assignees: selectedAssignees, // NEW
  //     };

  //     if (activeFilters.channels && activeFilters.channels.length > 0) {
  //       countQuery = countQuery.in("channel", activeFilters.channels);
  //       dataQuery = dataQuery.in("channel", activeFilters.channels);
  //     }

  //     if (activeFilters.statuses && activeFilters.statuses.length > 0) {
  //       if (
  //         activeFilters.statuses.includes("open") &&
  //         !activeFilters.statuses.includes("closed")
  //       ) {
  //         countQuery = countQuery.eq("is_closed", false);
  //         dataQuery = dataQuery.eq("is_closed", false);
  //       } else if (
  //         activeFilters.statuses.includes("closed") &&
  //         !activeFilters.statuses.includes("open")
  //       ) {
  //         countQuery = countQuery.eq("is_closed", true);
  //         dataQuery = dataQuery.eq("is_closed", true);
  //       }
  //     }

  //     if (activeFilters.handlers && activeFilters.handlers.length > 0) {
  //       const handlerStatuses = activeFilters.handlers.map((h) =>
  //         h == "human" ? h.toLowerCase() : h.toUpperCase()
  //       );

  //       if (handlerStatuses.includes("human") && userRole === "member") {
  //         countQuery = countQuery.or(
  //           `and(status.eq.human,handed_off_to.eq.${user.id}),status.in.(${handlerStatuses.filter((h) => h !== "human").join(",")})`
  //         );
  //         dataQuery = dataQuery.or(
  //           `and(status.eq.human,handed_off_to.eq.${user.id}),status.in.(${handlerStatuses.filter((h) => h !== "human").join(",")})`
  //         );
  //       } else {
  //         countQuery = countQuery.in("status", handlerStatuses);
  //         dataQuery = dataQuery.in("status", handlerStatuses);
  //       }
  //     } else if (userRole === "member") {
  //       countQuery = countQuery.or(
  //         `and(status.eq.human,handed_off_to.eq.${user.id}),status.eq.AI`
  //       );
  //       dataQuery = dataQuery.or(
  //         `and(status.eq.human,handed_off_to.eq.${user.id}),status.eq.AI`
  //       );
  //     }

  //     if (activeFilters.dateRange?.from || activeFilters.dateRange?.to) {
  //       if (activeFilters.dateRange.from) {
  //         const startDate = activeFilters.dateRange.from.toISOString();
  //         countQuery = countQuery.gte("created_at", startDate);
  //         dataQuery = dataQuery.gte("created_at", startDate);
  //       }

  //       if (activeFilters.dateRange.to) {
  //         const endDate = new Date(activeFilters.dateRange.to);
  //         endDate.setHours(23, 59, 59, 999);
  //         const endDateString = endDate.toISOString();
  //         countQuery = countQuery.lte("created_at", endDateString);
  //         dataQuery = dataQuery.lte("created_at", endDateString);
  //       }
  //     }

  //     // NEW: filter by handed_off_to if assignees selected
  //     if (activeFilters.assignees && activeFilters.assignees.length > 0) {
  //       countQuery = countQuery.in("handed_off_to", activeFilters.assignees);
  //       dataQuery = dataQuery.in("handed_off_to", activeFilters.assignees);
  //     }

  //     const { count, error: countError } = await countQuery;

  //     if (countError) {
  //       console.error("Error fetching count:", countError);
  //     } else {
  //       setTotalCount(count || 0);
  //     }

  //     const { data, error: conversationsError } = await dataQuery
  //       .order("created_at", { ascending: false })
  //       .range(page * pageSize, (page + 1) * pageSize - 1);

  //     if (conversationsError) {
  //       console.error("Error fetching conversations:", conversationsError);
  //       setError("Error fetching tickets");
  //     } else if (data) {
  //       console.log("Data", data);
  //       // Fetch latest messages separately for better performance
  //       const conversationIds = data.map((conv) => conv.id);

  //       const { data: conversationDetails } = await supabase.rpc(
  //         "get_latest_messages",
  //         {
  //           conversation_ids: conversationIds,
  //         }
  //       );

  //       // Transform the data
  //       const transformedData = data.map((conversation: any) => {
  //         const latestMessage = conversationDetails?.find(
  //           (detail: any) => detail.conversation_id === conversation.id
  //         );
  //         return {
  //           ...conversation,
  //           latest_message: latestMessage ? [latestMessage] : [],
  //           last_message: truncateMessage(latestMessage?.message || ""),
  //           latest_message_timestamp:
  //             latestMessage?.created_at ||
  //             conversation.updated_at ||
  //             conversation.created_at,
  //         };
  //       });

  //       if (append) {
  //         setTickets((prev) => [...prev, ...transformedData]);
  //       } else {
  //         setTickets(transformedData);
  //       }

  //       const totalFetched = (page + 1) * pageSize;
  //       setHasMore(totalFetched < (count || 0));
  //       setCurrentPage(page);
  //       setError(null);
  //     }
  //   } catch (err) {
  //     console.error("Unexpected error:", err);
  //     setError("An unexpected error occurred");
  //   } finally {
  //     setLoading(false);
  //     setLoadingMore(false);
  //   }
  // };

  const loadMoreConversations = async () => {
    console.log("loadMoreConversations");
    setLoadMore(!loadMore)
    // if (!loadingMore && hasMore && organizationId) {
    //   await fetchTickets(currentPage + 1, true, {
    //     channels: selectedChannels,
    //     statuses: statusFilter,
    //     handlers: handlerFilter,
    //     dateRange: dateRange,
    //     assignees: selectedAssignees,
    //   });
    // }
  };

  useEffect(() => {
    const supabase = createClient();
    let subscription: {
      conversations: RealtimeChannel;
      details: RealtimeChannel;
    } | null = null;

    const setupSubscription = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from("users")
        .select("organization_id, role")
        .eq("user_id", user.id)
        .single();

      const orgId = userData?.organization_id;
      const userRole = userData?.role;
      if (!orgId) return;

      const conversationsSubscription = supabase
        .channel("conversations-changes")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "conversations",
            filter: `organization_id=eq.${orgId}`,
          },
          async (payload) => {
            if (payload.eventType === "INSERT") {
              console.log("New conversation inserted");
              if (consolidatedMode || payload.new.agent_id === agentId) {
                const shouldShowConversation =
                  payload.new.status === "AI" ||
                  (payload.new.status === "human" &&
                    (userRole === "owner" ||
                      userRole === "admin" ||
                      payload.new.handed_off_to === user.id));

                if (shouldShowConversation) {
                  const currentFilters = currentFiltersRef.current;

                  console.log(
                    "🔄 INSERT: Checking if new conversation matches filters"
                  );
                  if (conversationMatchesFilters(payload.new, currentFilters)) {
                    const { data: newConversation } = await supabase
                      .from("conversations")
                      .select(
                        `
                        *,
                        customer:customer_id(
                          whatsapp_phone_number,
                          name
                        ),
                        latest_message:conversation_details!conversation_id(
                          message,
                          sender_type,
                          created_at
                        ),
                        assigned_user:handed_off_to(
                          id,
                          full_name,
                          user_id
                        )
                      `
                      )
                      .eq("id", payload.new.id)
                      .order("created_at", {
                        foreignTable: "conversation_details",
                        ascending: false,
                      })
                      .limit(1, { foreignTable: "conversation_details" })
                      .single();

                    if (newConversation) {
                      const latestMessage = newConversation.latest_message?.[0];
                      const conversationWithTimestamp = {
                        ...newConversation,
                        last_message: truncateMessage(
                          latestMessage?.message || ""
                        ),
                        latest_message_timestamp:
                          latestMessage?.created_at ||
                          newConversation.updated_at ||
                          newConversation.created_at,
                      };

                      setTickets((prev) => [
                        conversationWithTimestamp,
                        ...prev,
                      ]);
                      setTotalCount((prev) => prev + 1);
                    }
                  }
                }
              }
            } else if (payload.eventType === "UPDATE") {
              // Check if updated conversation matches current filters
              const currentFilters = currentFiltersRef.current;

              const conversationMatchesCurrentFilters =
                conversationMatchesFilters(payload.new, currentFilters);

              const shouldShowConversation =
                payload.new.status === "AI" ||
                (payload.new.status === "human" &&
                  (userRole === "owner" ||
                    userRole === "admin" ||
                    payload.new.handed_off_to === user.id));

              if (
                !conversationMatchesCurrentFilters ||
                !shouldShowConversation
              ) {
                console.log(
                  "🗑️ UPDATE: Removing conversation - filters match:",
                  conversationMatchesCurrentFilters,
                  "should show:",
                  shouldShowConversation
                );
                setTickets((prev) =>
                  prev.filter((ticket) => ticket.id !== payload.new.id)
                );
                return;
              }

              const fetchUpdatedConversation = async () => {
                const { data: updatedConversation } = await supabase
                  .from("conversations")
                  .select(
                    `
                    *,
                    customer:customer_id(
                      whatsapp_phone_number,
                      name
                    ),
                    latest_message:conversation_details!conversation_id(
                      message,
                      sender_type,
                      created_at
                    ),
                    assigned_user:handed_off_to(
                      id,
                      full_name,
                      user_id
                    )
                  `
                  )
                  .eq("id", payload.new.id)
                  .order("created_at", {
                    foreignTable: "conversation_details",
                    ascending: false,
                  })
                  .limit(1, { foreignTable: "conversation_details" })
                  .single();

                if (updatedConversation) {
                  const latestMessage = updatedConversation.latest_message?.[0];
                  const conversationWithTimestamp = {
                    ...updatedConversation,
                    last_message: truncateMessage(latestMessage?.message || ""),
                    latest_message_timestamp:
                      latestMessage?.created_at ||
                      updatedConversation.updated_at ||
                      updatedConversation.created_at,
                  };

                  setTickets((prev) => {
                    const existingTicketIndex = prev.findIndex(
                      (ticket) => ticket.id === payload.new.id
                    );

                    if (existingTicketIndex >= 0) {
                      const updatedTickets = [...prev];
                      updatedTickets[existingTicketIndex] =
                        conversationWithTimestamp;
                      return updatedTickets;
                    } else {
                      return [conversationWithTimestamp, ...prev];
                    }
                  });
                }
              };

              fetchUpdatedConversation();
            } else if (payload.eventType === "DELETE") {
              setTickets((prev) =>
                prev.filter((ticket) => ticket.id !== payload.old.id)
              );
              setTotalCount((prev) => Math.max(0, prev - 1));
            }
          }
        )
        .subscribe();

      const conversationDetailsSubscription = supabase
        .channel("conversation-details-changes")
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "conversation_details",
          },
          async (payload) => {
            // Check if this message belongs to a conversation for this agent
            const { data: conversation } = await supabase
              .from("conversations")
              .select("agent_id, organization_id, status, handed_off_to")
              .eq("id", payload.new.conversation_id)
              .single();

            if (
              conversation &&
              conversation.organization_id === orgId &&
              (consolidatedMode || conversation.agent_id === agentId)
            ) {
              const shouldShowConversation =
                conversation.status === "AI" ||
                (conversation.status === "human" &&
                  (userRole === "owner" ||
                    userRole === "admin" ||
                    conversation.handed_off_to === user.id));

              if (shouldShowConversation) {
                const { data: updatedConversation } = await supabase
                  .from("conversations")
                  .select(
                    `
                    *,
                    customer:customer_id(
                      whatsapp_phone_number,
                      name
                    ),
                    latest_message:conversation_details!conversation_id(
                      message,
                      sender_type,
                      created_at
                    ),
                    assigned_user:handed_off_to(
                      id,
                      full_name,
                      user_id
                    )
                  `
                  )
                  .eq("id", payload.new.conversation_id)
                  .order("created_at", {
                    foreignTable: "conversation_details",
                    ascending: false,
                  })
                  .limit(1, { foreignTable: "conversation_details" })
                  .single();

                if (updatedConversation) {
                  const currentFilters = currentFiltersRef.current;

                  console.log(
                    "🔄 MESSAGE: Checking if updated conversation matches filters"
                  );
                  if (
                    conversationMatchesFilters(
                      updatedConversation,
                      currentFilters
                    )
                  ) {
                    const latestMessage =
                      updatedConversation.latest_message?.[0];
                    const conversationWithTimestamp = {
                      ...updatedConversation,
                      last_message: truncateMessage(
                        latestMessage?.message || ""
                      ),
                      latest_message_timestamp:
                        latestMessage?.created_at ||
                        updatedConversation.updated_at ||
                        updatedConversation.created_at,
                    };

                    setTickets((prev) => {
                      const filtered = prev.filter(
                        (ticket) => ticket.id !== payload.new.conversation_id
                      );
                      return [conversationWithTimestamp, ...filtered];
                    });
                  } else {
                    console.log(
                      "🗑️ MESSAGE: Removing conversation - no longer matches filters"
                    );
                    setTickets((prev) =>
                      prev.filter(
                        (ticket) => ticket.id !== payload.new.conversation_id
                      )
                    );
                  }
                }
              }
            }
          }
        )
        .subscribe();

      subscription = {
        conversations: conversationsSubscription,
        details: conversationDetailsSubscription,
      };
    };

    setupSubscription();

    // fetchTickets(0, false, {
    //   channels: ["whatsapp", "instagram", "widget", "facebook"],
    //   statuses: ["open"],
    //   handlers: ["human"],
    //   dateRange: { from: undefined, to: undefined },
    //   assignees: selectedAssignees,
    // });

    return () => {
      if (subscription) {
        const supabase = createClient();
        if (subscription.conversations) {
          supabase.removeChannel(subscription.conversations);
        }
        if (subscription.details) {
          supabase.removeChannel(subscription.details);
        }
      }
    };
  }, [organizationId, agentId]);

  useEffect(() => {
    if (conversationIdFromUrl && tickets.length > 0) {
      const targetConversation = tickets.find(
        (ticket) => ticket.id === conversationIdFromUrl
      );
      if (targetConversation) {
        setSelectedTicket(targetConversation);
        setShowChatList(true);

        setTimeout(() => {
          const conversationElement = document.querySelector(
            `[data-conversation-id="${conversationIdFromUrl}"]`
          );
          if (conversationElement) {
            conversationElement.classList.add(
              "bg-blue-50",
              "border-l-4",
              "border-blue-500"
            );

            conversationElement.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });

            setTimeout(() => {
              conversationElement.classList.remove(
                "bg-blue-50",
                "border-l-4",
                "border-blue-500"
              );
            }, 3000);
          }
        }, 100);
      } else {
        fetchSpecificConversation(conversationIdFromUrl);
      }
    }
  }, [conversationIdFromUrl, tickets]);

  useEffect(() => {
    if (conversationIdFromUrl && !loading && tickets.length === 0) {
      fetchSpecificConversation(conversationIdFromUrl);
    }
  }, [conversationIdFromUrl, loading, tickets.length]);

  const fetchSpecificConversation = async (conversationId: string) => {
    if (!organizationId) return;

    try {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from("users")
        .select("role")
        .eq("user_id", user.id)
        .single();

      const userRole = userData?.role;

      let query = supabase
        .from("conversations")
        .select(
          `
          *,
          customer:customer_id(
            whatsapp_phone_number,
            name
          ),
          latest_message:conversation_details!conversation_id(
            message,
            sender_type,
            created_at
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
        .eq("id", conversationId)
        .eq("organization_id", organizationId);

      if (!consolidatedMode) {
        query = query.eq("agent_id", agentId);
      }

      const { data, error } = await query
        .order("created_at", {
          foreignTable: "conversation_details",
          ascending: false,
        })
        .limit(1, { foreignTable: "conversation_details" })
        .single();

      if (error) {
        console.error("Error fetching specific conversation:", error);
        return;
      }

      if (data) {
        const shouldShowConversation =
          data.status === "AI" ||
          (data.status === "human" &&
            (userRole === "owner" ||
              userRole === "admin" ||
              data.handed_off_to === user.id));

        if (!shouldShowConversation) {
          console.log(
            "User does not have permission to view this conversation"
          );
          return;
        }

        const latestMessage = data.latest_message?.[0];
        const conversationWithTimestamp = {
          ...data,
          last_message: truncateMessage(latestMessage?.message || ""),
          latest_message_timestamp:
            latestMessage?.created_at || data.updated_at || data.created_at,
        };

        console.log("Fetched specific conversation from URL:", conversationId);
        setSelectedTicket(conversationWithTimestamp);
        setShowChatList(true);

        setTimeout(() => {
          const conversationElement = document.querySelector(
            `[data-conversation-id="${conversationId}"]`
          );
          if (conversationElement) {
            conversationElement.classList.add(
              "bg-blue-50",
              "border-l-4",
              "border-blue-500"
            );

            conversationElement.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });

            setTimeout(() => {
              conversationElement.classList.remove(
                "bg-blue-50",
                "border-l-4",
                "border-blue-500"
              );
            }, 3000);
          }
        }, 100);
      }
    } catch (err) {
      console.error("Error fetching specific conversation:", err);
    }
  };

  const conversationMatchesFilters = (
    conversation: any,
    filters: {
      channels: string[];
      statuses: string[];
      handlers: string[];
      dateRange: { from: Date | undefined; to: Date | undefined };
      assignees?: string[]; // NEW
    }
  ) => {
    console.log("🔍 Checking filters for conversation:", conversation.id, {
      channel: conversation.channel,
      status: conversation.status,
      is_closed: conversation.is_closed,
      filterChannels: filters.channels,
      filterStatuses: filters.statuses,
      filterHandlers: filters.handlers,
    });

    if (
      filters.channels.length > 0 &&
      !filters.channels.includes(conversation.channel)
    ) {
      console.log(
        "❌ Channel filter failed:",
        conversation.channel,
        "not in",
        filters.channels
      );
      return false;
    }

    if (filters.statuses.length > 0) {
      const isOpen = !conversation.is_closed;
      const isClosed = conversation.is_closed;

      if (
        filters.statuses.includes("open") &&
        !filters.statuses.includes("closed") &&
        !isOpen
      ) {
        console.log(
          "❌ Status filter failed: conversation is closed but only open filter is active"
        );
        return false;
      }
      if (
        filters.statuses.includes("closed") &&
        !filters.statuses.includes("open") &&
        !isClosed
      ) {
        console.log(
          "❌ Status filter failed: conversation is open but only closed filter is active"
        );
        return false;
      }
    }

    if (filters.handlers.length > 0) {
      const handlerStatuses = filters.handlers.map((h) =>
        h === "human" ? h.toLowerCase() : h.toUpperCase()
      );
      if (!handlerStatuses.includes(conversation.status)) {
        console.log(
          "❌ Handler filter failed:",
          conversation.status,
          "not in",
          handlerStatuses
        );
        return false;
      }
    }

    if (filters.dateRange.from || filters.dateRange.to) {
      const conversationDate = new Date(conversation.created_at);

      if (filters.dateRange.from && conversationDate < filters.dateRange.from) {
        console.log(
          "❌ Date filter failed: conversation date is before from date"
        );
        return false;
      }

      if (filters.dateRange.to) {
        const endDate = new Date(filters.dateRange.to);
        endDate.setHours(23, 59, 59, 999);
        if (conversationDate > endDate) {
          console.log(
            "❌ Date filter failed: conversation date is after to date"
          );
          return false;
        }
      }
    }

    if (filters.assignees && filters.assignees.length > 0) {
      const handedTo = conversation.handed_off_to;
      if (!filters.assignees.includes(handedTo)) {
        console.log(
          "❌ Assignee filter failed:",
          handedTo,
          "not in",
          filters.assignees
        );
        return false;
      }
    }

    console.log("✅ Conversation matches all filters");
    return true;
  };

  const filteredTickets = tickets
    .filter((ticket) => {
      if (activeTab === "all") return true;
      if (activeTab === "open") return !ticket.is_closed;
      if (activeTab === "closed") return ticket.is_closed;
      if (activeTab === "ai")
        return ticket.status === "AI" && !ticket.is_closed;
      if (activeTab === "human")
        return ticket.status === "human" && !ticket.is_closed;

      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(
        a.latest_message_timestamp || a.updated_at || a.created_at || 0
      );
      const dateB = new Date(
        b.latest_message_timestamp || b.updated_at || b.created_at || 0
      );
      return dateB.getTime() - dateA.getTime();
    });

  const clearAllFilters = (agents?: boolean) => {
    if (agents) {
      setSelectedAssignees([]);
      // fetchTickets(0, false, {
      //   channels: selectedChannels,
      //   statuses: statusFilter,
      //   handlers: handlerFilter,
      //   dateRange: dateRange,
      //   assignees: [], // NEW
      // });
      return;
    }
    setFilterChange(filterChange)
    setSelectedChannels([]);
    setStatusFilter([]);
    setHandlerFilter([]);
    setDateRange({ from: undefined, to: undefined });
    resetPagination();

    // fetchTickets(0, false, {
    //   channels: [],
    //   statuses: [],
    //   handlers: [],
    //   dateRange: { from: undefined, to: undefined },
    //   assignees: selectedAssignees, // NEW
    // });
  };

  const applyAllFilters = () => {
    setSelectedChannels(availableChannels);
    setStatusFilter(["open", "closed"]);
    setHandlerFilter(["ai", "human"]);
    setDateRange({ from: undefined, to: undefined });
    setSelectedAssignees([]); // do not preselect all agents
    resetPagination();
    setFilterChange(filterChange)
    // Refetch data without filters (show all)
    // fetchTickets(0, false, {
    //   channels: [],
    //   statuses: [],
    //   handlers: [],
    //   dateRange: { from: undefined, to: undefined },
    //   assignees: [], // NEW
    // });
  };

  const resetPagination = () => {
    setCurrentPage(0);
    setHasMore(true);
    setTickets([]);
  };

  const toggleChannel = (channel: string) => {
    const newChannels = selectedChannels.includes(channel)
      ? selectedChannels.filter((c) => c !== channel)
      : [...selectedChannels, channel];

    setSelectedChannels(newChannels);
    resetPagination();

    // fetchTickets(0, false, {
    //   channels: newChannels,
    //   statuses: statusFilter,
    //   handlers: handlerFilter,
    //   dateRange: dateRange,
    //   assignees: selectedAssignees,
    // });
  };

  const toggleStatus = (status: string) => {
    const newStatuses = statusFilter.includes(status)
      ? statusFilter.filter((s) => s !== status)
      : [...statusFilter, status];

    setStatusFilter(newStatuses);
    resetPagination();

    // fetchTickets(0, false, {
    //   channels: selectedChannels,
    //   statuses: newStatuses,
    //   handlers: handlerFilter,
    //   dateRange: dateRange,
    //   assignees: selectedAssignees,
    // });
  };

  const toggleHandler = (handler: string) => {
    const newHandlers = handlerFilter.includes(handler)
      ? handlerFilter.filter((h) => h !== handler)
      : [...handlerFilter, handler];

    setHandlerFilter(newHandlers);
    resetPagination();

    // fetchTickets(0, false, {
    //   channels: selectedChannels,
    //   statuses: statusFilter,
    //   handlers: newHandlers,
    //   dateRange: dateRange,
    //   assignees: selectedAssignees,
    // });
  };

  const toggleAssignee = (userId: string) => {
    const newAssignees = selectedAssignees.includes(userId)
      ? selectedAssignees.filter((id) => id !== userId)
      : [...selectedAssignees, userId];

    setSelectedAssignees(newAssignees);
    resetPagination();

    // fetchTickets(0, false, {
    //   channels: selectedChannels,
    //   statuses: statusFilter,
    //   handlers: handlerFilter,
    //   dateRange: dateRange,
    //   assignees: newAssignees,
    // });
  };

  const groupConversationsByDate = (conversations: Conversation[]) => {
    const groups: { [key: string]: Conversation[] } = {};

    conversations.forEach((conversation) => {
      const date = new Date(
        conversation.latest_message_timestamp ||
          conversation.updated_at ||
          conversation.created_at ||
          0
      );
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      let groupKey: string;
      if (date.toDateString() === today.toDateString()) {
        groupKey = "Today";
      } else if (date.toDateString() === yesterday.toDateString()) {
        groupKey = "Yesterday";
      } else {
        groupKey = date.toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year:
            date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
        });
      }

      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(conversation);
    });

    return groups;
  };

  const formatRelativeTime = (date: string | null) => {
    if (!date) return "Recently";

    const now = new Date();
    const messageDate = new Date(date);
    const diffInMinutes = Math.floor(
      (now.getTime() - messageDate.getTime()) / (1000 * 60)
    );

    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return messageDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    });
  };

  const truncateMessage = (message: string, maxLength: number = 35) => {
    if (!message) return "No message content available";
    const cleanMessage = message.trim().replace(/\s+/g, " ");
    return cleanMessage.length > maxLength
      ? cleanMessage.substring(0, maxLength) + "..."
      : cleanMessage;
  };

  useEffect(() => {
    console.log("totalCount", totalCount);
  }, [totalCount]);

  const handleTicketClick = (ticket: Conversation) => {
    setSelectedTicket(ticket);
  };

  const handleBackToList = () => {
    setSelectedTicket(null);
  };

  const handleToggleChatList = (show: boolean) => {
    setShowChatList(show);
  };

  const handleTagsUpdate = (updatedTags: any[]) => {
    if (!selectedTicket) return;

    const updatedSelectedTicket = {
      ...selectedTicket,
      conversation_tags: updatedTags,
    };
    setSelectedTicket(updatedSelectedTicket);

    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.id === selectedTicket.id
          ? { ...ticket, conversation_tags: updatedTags }
          : ticket
      )
    );
  };

 



  return (
    <SubscriptionCheck bypassCheck={true}>
      <style>{styles}</style>
      <DashboardLayout>
        <div className="flex flex-col h-full bg-gray-50">
          <div className="flex flex-1 overflow-hidden">
            <div
              className={`${showChatList ? "w-96" : "w-0"} flex flex-col border-r border-gray-200 transition-all duration-300 overflow-hidden`}
            >
              <div className=" flex flex-col">
                <div className="pt-4 pb-2 px-4 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900">
                      Conversations
                    </h2>
                    {(userR === "owner" || userR === "admin") && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setShowAgents(!showAgents);
                            setShowFilters(false);
                          }}
                          className="text-xs relative"
                        >
                          <Users className="h-4 w-4 mr-1" />
                          Assignee
                          {(() => {
                            const activeUserFilterCount =
                              selectedAssignees.length;
                            return activeUserFilterCount > 0 ? (
                              <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] h-[18px] flex items-center justify-center font-medium">
                                {activeUserFilterCount}
                              </span>
                            ) : null;
                          })()}
                          {showAgents ? (
                            <ChevronUp className="h-4 w-4 ml-1" />
                          ) : (
                            <ChevronDown className="h-4 w-4 ml-1" />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setShowFilters(!showFilters);
                            setShowAgents(false);
                          }}
                          className="text-xs relative"
                        >
                          <Filter className="h-4 w-4 mr-1" />
                          Filters
                          {(() => {
                            const activeFilterCount =
                              selectedChannels.length +
                              statusFilter.length +
                              handlerFilter.length +
                              (dateRange.from ? 1 : 0);
                            return activeFilterCount > 0 ? (
                              <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] h-[18px] flex items-center justify-center font-medium">
                                {activeFilterCount}
                              </span>
                            ) : null;
                          })()}
                          {showFilters ? (
                            <ChevronUp className="h-4 w-4 ml-1" />
                          ) : (
                            <ChevronDown className="h-4 w-4 ml-1" />
                          )}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {showAgents && (
                  <div className="p-4 bg-gray-50 border-b border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-medium text-gray-700">
                        Chats assigned to
                      </h3>
                      <div className="flex items-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            clearAllFilters(true);
                          }}
                          className="h-8 text-xs text-gray-500"
                        >
                          Clear all
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowAgents(false)}
                          className="h-8 text-xs text-gray-500"
                        >
                          Done
                        </Button>
                      </div>
                    </div>

                    {selectedAssignees.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {selectedAssignees.map((aid) => {
                          const u = orgUsers.find(
                            (u) => u?.user_id === aid || u?.id === aid
                          );
                          const label =
                            u?.full_name || u?.email || aid?.slice(0, 6) + "…";
                          return (
                            <Badge
                              key={aid}
                              variant="secondary"
                              className="py-1"
                            >
                              {label}
                              <X
                                className="ml-1 h-3 w-3 cursor-pointer"
                                onClick={() => toggleAssignee(aid)}
                              />
                            </Badge>
                          );
                        })}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 max-h-64 overflow-auto pr-2">
                      {agentUsers.length === 0 && (
                        <div className="col-span-2 text-xs text-gray-400">
                          No agents found
                        </div>
                      )}
                      {agentUsers.map((u) => {
                        const uid = u?.user_id || u?.id;
                        if (!uid) return null;
                        const name = u?.full_name || u?.email || uid;
                        return (
                          <div
                            key={uid}
                            className="flex items-center gap-2 min-w-0"
                          >
                            <Checkbox
                              id={`assignee-${uid}`}
                              checked={selectedAssignees.includes(uid)}
                              onCheckedChange={() => toggleAssignee(uid)}
                            />
                            <Label
                              htmlFor={`assignee-${uid}`}
                              className="text-xs cursor-pointer block flex-1 truncate"
                              title={name}
                            >
                              {name}
                            </Label>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {showFilters && (
                  <div className="p-4 bg-gray-50 border-b border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-medium text-gray-700">
                        Filters
                      </h3>
                      <div className="flex items-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => clearAllFilters(false)}
                          className="h-8 text-xs text-gray-500"
                        >
                          Clear all
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={applyAllFilters}
                          className="h-8 text-xs text-gray-500"
                        >
                          Apply all
                        </Button>
                      </div>
                    </div>

                    {(selectedChannels.length > 0 ||
                      statusFilter.length > 0 ||
                      handlerFilter.length > 0 ||
                      dateRange.from) && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {selectedChannels.map((channel) => (
                          <Badge
                            key={channel}
                            variant="secondary"
                            className="py-1"
                          >
                            {channel === "widget"
                              ? "Live Chat"
                              : channel === "whatsapp"
                                ? "WhatsApp"
                                : channel === "instagram"
                                  ? "Instagram"
                                  : channel === "playground"
                                    ? "Playground"
                                    : channel}
                            <X
                              className="ml-1 h-3 w-3 cursor-pointer"
                              onClick={() => toggleChannel(channel)}
                            />
                          </Badge>
                        ))}
                        {statusFilter.map((status) => (
                          <Badge
                            key={status}
                            variant="secondary"
                            className="py-1"
                          >
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                            <X
                              className="ml-1 h-3 w-3 cursor-pointer"
                              onClick={() => toggleStatus(status)}
                            />
                          </Badge>
                        ))}
                        {handlerFilter.map((handler) => (
                          <Badge
                            key={handler}
                            variant="secondary"
                            className="py-1"
                          >
                            {handler === "ai" ? "AI Handled" : "Human Handled"}
                            <X
                              className="ml-1 h-3 w-3 cursor-pointer"
                              onClick={() => toggleHandler(handler)}
                            />
                          </Badge>
                        ))}
                        {dateRange.from && (
                          <Badge variant="secondary" className="py-1">
                            {format(dateRange.from, "PP")}{" "}
                            {dateRange.to && `- ${format(dateRange.to, "PP")}`}
                            <X
                              className="ml-1 h-3 w-3 cursor-pointer"
                              onClick={() => {
                                
                                setDateRange({
                                  from: undefined,
                                  to: undefined,
                                });
                                resetPagination();
                                // fetchTickets(0, false, {
                                //   channels: selectedChannels,
                                //   statuses: statusFilter,
                                //   handlers: handlerFilter,
                                //   dateRange: { from: undefined, to: undefined },
                                //   assignees: selectedAssignees,
                                // });
                                fetchTicketsFromRoute(0, false);
                              }}
                            />
                          </Badge>
                        )}
                        {selectedAssignees.map((aid) => {
                          const u = orgUsers.find(
                            (u) => u?.user_id === aid || u?.id === aid
                          );
                          const label =
                            u?.full_name || u?.email || aid?.slice(0, 6) + "…";
                          return (
                            <Badge
                              key={aid}
                              variant="secondary"
                              className="py-1"
                            >
                              {label}
                              <X
                                className="ml-1 h-3 w-3 cursor-pointer"
                                onClick={() => toggleAssignee(aid)}
                              />
                            </Badge>
                          );
                        })}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <h4 className="text-xs font-medium text-gray-500 mb-2">
                          Channels
                        </h4>
                        <div className="space-y-2">
                          {availableChannels.map((channel) => (
                            <div
                              key={channel}
                              className="flex items-center space-x-2"
                            >
                              <Checkbox
                                id={`channel-${channel}`}
                                checked={selectedChannels.includes(channel)}
                                onCheckedChange={() => toggleChannel(channel)}
                              />
                              <Label
                                htmlFor={`channel-${channel}`}
                                className="text-xs cursor-pointer"
                              >
                                {channel === "widget"
                                  ? "Live Chat"
                                  : channel === "whatsapp"
                                    ? "WhatsApp"
                                    : channel === "instagram"
                                      ? "Instagram"
                                      : channel === "playground"
                                        ? "Playground"
                                        : channel === "messenger"
                                          ? "Messenger"
                                          : channel}
                              </Label>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <h4 className="text-xs font-medium text-gray-500 mb-2">
                            Status
                          </h4>
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id="status-open"
                                checked={statusFilter.includes("open")}
                                onCheckedChange={() => toggleStatus("open")}
                              />
                              <Label
                                htmlFor="status-open"
                                className="text-xs cursor-pointer"
                              >
                                Open
                              </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id="status-closed"
                                checked={statusFilter.includes("closed")}
                                onCheckedChange={() => toggleStatus("closed")}
                              />
                              <Label
                                htmlFor="status-closed"
                                className="text-xs cursor-pointer"
                              >
                                Closed
                              </Label>
                            </div>
                          </div>
                        </div>

                        {/* Handler Filter */}
                        <div>
                          <h4 className="text-xs font-medium text-gray-500 mb-2">
                            Handled By
                          </h4>
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id="handler-ai"
                                checked={handlerFilter.includes("ai")}
                                onCheckedChange={() => toggleHandler("ai")}
                              />
                              <Label
                                htmlFor="handler-ai"
                                className="text-xs cursor-pointer"
                              >
                                AI
                              </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id="handler-human"
                                checked={handlerFilter.includes("human")}
                                onCheckedChange={() => toggleHandler("human")}
                              />
                              <Label
                                htmlFor="handler-human"
                                className="text-xs cursor-pointer"
                              >
                                Human
                              </Label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Ticket List */}
              <ChatList
                tickets={filteredTickets}
                groupConversationsByDate={groupConversationsByDate}
                selectedTicket={selectedTicket}
                handleTicketClick={handleTicketClick}
                formatRelativeTime={formatRelativeTime}
                loading={loading}
                loadingMore={loadingMore}
                hasMore={hasMore}
                onLoadMore={loadMoreConversations}
                totalCount={totalCount}
                userRole={userR}
              />
            </div>

            {/* Right Panel - Chat View */}
            <div className="flex-1 flex bg-white relative">
              {/* Show Chat List Button when hidden */}
              {!showChatList && (
                <div className="absolute top-4 left-4 z-10">
                  <button
                    onClick={() => setShowChatList(true)}
                    className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg shadow-md border border-gray-200 dark:border-gray-600 transition-colors"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 6h16M4 12h16M4 18h16"
                      />
                    </svg>
                    <span className="text-sm font-medium">
                      Show Conversations
                    </span>
                  </button>
                </div>
              )}

              {selectedTicket ? (
                <ChatView
                  customer={selectedTicket.customer}
                  conversationId={selectedTicket.id}
                  onBack={handleBackToList}
                  onToggleChatList={handleToggleChatList}
                  tags={selectedTicket.conversation_tags || []}
                  agentId={agentId}
                  onTagsUpdate={handleTagsUpdate}
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                    <svg
                      className="w-8 h-8 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    No Conversation Selected
                  </h3>
                  <p className="text-sm text-gray-500 max-w-sm">
                    Choose a conversation from the list to start chatting or
                    take over an AI conversation
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </DashboardLayout>
    </SubscriptionCheck>
  );
}
