"use client";

import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "../../../../../../supabase/client";
import ChatView from "@/components/ChatView";
import ChatList from "@/components/ChatList";
import { SubscriptionCheck } from "@/utils/subscription-check";
import DashboardLayout from "@/components/dashboard-layout";
import { RealtimeChannel } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { X, Filter, ChevronUp, ChevronDown   } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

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
  };
  latest_message_timestamp?: string;
  sentiment: string | null;
  conversation_tags: string[] | null;
};

interface AgentActivityProps {
  params: {
    id: string;
  };
  consolidatedMode?: boolean; // New prop to enable organization-only filtering
}


export default function AgentActivity({ params, consolidatedMode = false }: AgentActivityProps) {
  const searchParams = useSearchParams();
  const [tickets, setTickets] = useState<Conversation[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [channelFilter, setChannelFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>(['open']);
  const [handlerFilter, setHandlerFilter] = useState<string[]>(['human']);
  const [dateRange, setDateRange] = useState<{from: Date | undefined, to: Date | undefined}>({
    from: undefined,
    to: undefined
  });
  const [showChatList, setShowChatList] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const agentId = params.id;
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize] = useState(20); // Number of conversations per page
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [userR, setUserR] = useState<string | null>(null);
  
  // Filter states
  const [selectedChannels, setSelectedChannels] = useState<string[]>(['whatsapp', 'instagram', 'widget', 'messenger']);
  
  // Ref to store current filter values for subscription access
  const currentFiltersRef = useRef({
    channels: selectedChannels,
    statuses: statusFilter,
    handlers: handlerFilter,
    dateRange: dateRange
  });

  // Define all available channels (static list to prevent disappearing when filtered)
  const availableChannels = ['widget', 'whatsapp', 'instagram', 'playground', 'messenger'];

  // Get conversationId from URL parameters
  const conversationIdFromUrl = searchParams.get('conversationId');

  // Update filter ref when filters change
  useEffect(() => {
    currentFiltersRef.current = {
      channels: selectedChannels,
      statuses: statusFilter,
      handlers: handlerFilter,
      dateRange: dateRange
    };
  }, [selectedChannels, statusFilter, handlerFilter, dateRange]);



  // Fetch tickets function with pagination
  const fetchTickets = async (
    page: number = 0, 
    append: boolean = false,
    filters?: {
      channels?: string[];
      statuses?: string[];
      handlers?: string[];
      dateRange?: { from: Date | undefined; to: Date | undefined };
    }
  ) => {
    const supabase = createClient();
    try {
      if (page === 0) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      // Get the current user's organization ID
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("User not authenticated");
        setLoading(false);
        return;
      }

      // Get the user's organization ID and role
      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("organization_id, role")
        .eq("user_id", user.id)
        .single();

      if (userError) {
        console.error("Error fetching user data:", userError);
        setError("Error fetching user data");
        setLoading(false);
        return;
      }


      const orgId = userData?.organization_id;
      const userRole = userData?.role;
      setUserR(userRole);
      setOrganizationId(orgId);


      // Build the base query
      let countQuery = supabase
        .from("conversations")
        .select("*", { count: 'exact', head: true })
        .eq("organization_id", orgId);

      let dataQuery = supabase
        .from("conversations")
        .select(`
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
          )
        `)
        .eq("organization_id", orgId)
        

      // Only filter by agent_id if not in consolidated mode
      if (!consolidatedMode) {
        countQuery = countQuery.eq("agent_id", agentId);
        dataQuery = dataQuery.eq("agent_id", agentId);
      }else{
        if (userRole !== 'owner' && userRole !== 'admin') {
          countQuery = countQuery.eq("handed_off_to", user.id);
          dataQuery = dataQuery.eq("handed_off_to", user.id);
        }
          
        }
      

      // Apply filters
      const activeFilters = filters || {
        channels: selectedChannels,
        statuses: statusFilter,
        handlers: handlerFilter,
        dateRange: dateRange
      };

      // Channel filter
      if (activeFilters.channels && activeFilters.channels.length > 0) {
        countQuery = countQuery.in('channel', activeFilters.channels);
        dataQuery = dataQuery.in('channel', activeFilters.channels);
      }

      // Status filter (open/closed)
      if (activeFilters.statuses && activeFilters.statuses.length > 0) {
        if (activeFilters.statuses.includes('open') && !activeFilters.statuses.includes('closed')) {
          countQuery = countQuery.eq('is_closed', false);
          dataQuery = dataQuery.eq('is_closed', false);
        } else if (activeFilters.statuses.includes('closed') && !activeFilters.statuses.includes('open')) {
          countQuery = countQuery.eq('is_closed', true);
          dataQuery = dataQuery.eq('is_closed', true);
        }
        // If both are selected, no filter is applied (show all)
      }

      // Handler filter (AI/human) with role-based filtering
      if (activeFilters.handlers && activeFilters.handlers.length > 0) {
        const handlerStatuses = activeFilters.handlers.map(h => h=='human'? h.toLowerCase():h.toUpperCase());
        
        // Apply role-based filtering for human conversations
        if (handlerStatuses.includes('human') && userRole === 'member') {
          // For members, only show human conversations handed off to them
          countQuery = countQuery.or(`and(status.eq.human,handed_off_to.eq.${user.id}),status.in.(${handlerStatuses.filter(h => h !== 'human').join(',')})`);
          dataQuery = dataQuery.or(`and(status.eq.human,handed_off_to.eq.${user.id}),status.in.(${handlerStatuses.filter(h => h !== 'human').join(',')})`);
        } else {
          // For owners/admins or when not filtering human conversations, use normal filter
          countQuery = countQuery.in('status', handlerStatuses);
          dataQuery = dataQuery.in('status', handlerStatuses);
        }
      } else if (userRole === 'member') {
        // If no handler filter is applied but user is a member, still apply role-based filtering for human conversations
        countQuery = countQuery.or(`and(status.eq.human,handed_off_to.eq.${user.id}),status.eq.AI`);
        dataQuery = dataQuery.or(`and(status.eq.human,handed_off_to.eq.${user.id}),status.eq.AI`);
      }

      // Date range filter
      if (activeFilters.dateRange?.from || activeFilters.dateRange?.to) {
        if (activeFilters.dateRange.from) {
          const startDate = activeFilters.dateRange.from.toISOString();
          countQuery = countQuery.gte('created_at', startDate);
          dataQuery = dataQuery.gte('created_at', startDate);
        }
        
        if (activeFilters.dateRange.to) {
          const endDate = new Date(activeFilters.dateRange.to);
          endDate.setHours(23, 59, 59, 999);
          const endDateString = endDate.toISOString();
          countQuery = countQuery.lte('created_at', endDateString);
          dataQuery = dataQuery.lte('created_at', endDateString);
        }
      }

      // Get the total count with filters applied
      const { count, error: countError } = await countQuery;

      if (countError) {
        console.error("Error fetching count:", countError);
      } else {
        setTotalCount(count || 0);
      }

      // Fetch conversations with filters and pagination
      const { data, error: conversationsError } = await dataQuery
        .order('created_at', { ascending: false })
        .order('created_at', { foreignTable: 'conversation_details', ascending: false })
        .limit(1, { foreignTable: 'conversation_details' })
        .range(page * pageSize, (page + 1) * pageSize - 1);

      if (conversationsError) {
        console.error("Error fetching conversations:", conversationsError);
        setError("Error fetching tickets");
      } else {
        // Transform the data to include the latest message and sort properly
        const transformedData = (data || []).map(conversation => {
          const latestMessage = conversation.latest_message?.[0];
          return {
            ...conversation,
            last_message: truncateMessage(latestMessage?.message || ''),
            latest_message_timestamp: latestMessage?.created_at || conversation.updated_at || conversation.created_at
          };
        }).sort((a, b) => {
          // Sort by latest message timestamp, then by conversation updated_at, then by created_at
          const dateA = new Date(a.latest_message_timestamp || a.updated_at || a.created_at || 0);
          const dateB = new Date(b.latest_message_timestamp || b.updated_at || b.created_at || 0);
          return dateB.getTime() - dateA.getTime();
        });
        
        if (append) {
          setTickets(prev => [...prev, ...transformedData]);
        } else {
          setTickets(transformedData);
        }
        
        // Check if there are more pages
        const totalFetched = (page + 1) * pageSize;
        setHasMore(totalFetched < (count || 0));
        setCurrentPage(page);
        setError(null);
      }
    } catch (err) {
      console.error("Unexpected error:", err);
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Load more conversations
  const loadMoreConversations = async () => {
    if (!loadingMore && hasMore && organizationId) {
      await fetchTickets(currentPage + 1, true, {
        channels: selectedChannels,
        statuses: statusFilter,
        handlers: handlerFilter,
        dateRange: dateRange
      });
    }
  };

  useEffect(() => {
    const supabase = createClient();
    let subscription: { conversations: RealtimeChannel; details: RealtimeChannel } | null = null;

    // Subscribe to changes in both conversations and conversation_details tables
    const setupSubscription = async () => {
      // Get the current user's organization ID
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
      
      // Subscribe to conversations table changes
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
              // Only add the ticket if it belongs to this agent (or in consolidated mode, all agents)
              if (consolidatedMode || payload.new.agent_id === agentId) {
                // Apply role-based filtering for human conversations
                const shouldShowConversation = payload.new.status === 'AI' || 
                  (payload.new.status === 'human' && (userRole === 'owner' || userRole === 'admin' || payload.new.handed_off_to === user.id));
                
                if (shouldShowConversation) {
                  // Check if conversation matches current filters
                  const currentFilters = currentFiltersRef.current;
                  
                  console.log('🔄 INSERT: Checking if new conversation matches filters');
                  if (conversationMatchesFilters(payload.new, currentFilters)) {
                    // Fetch the conversation with latest message data
                    const { data: newConversation } = await supabase
                      .from("conversations")
                      .select(`
                        *,
                        customer:customer_id(
                          whatsapp_phone_number,
                          name
                        ),
                        latest_message:conversation_details!conversation_id(
                          message,
                          sender_type,
                          created_at
                        )
                      `)
                      .eq("id", payload.new.id)
                      .order('created_at', { foreignTable: 'conversation_details', ascending: false })
                      .limit(1, { foreignTable: 'conversation_details' })
                      .single();

                    if (newConversation) {
                      const latestMessage = newConversation.latest_message?.[0];
                      const conversationWithTimestamp = {
                        ...newConversation,
                        last_message: truncateMessage(latestMessage?.message || ''),
                        latest_message_timestamp: latestMessage?.created_at || newConversation.updated_at || newConversation.created_at
                      };
                      
                      setTickets((prev) => [conversationWithTimestamp, ...prev]);
                      // Update total count when new conversation is added
                      setTotalCount(prev => prev + 1);
                    }
                  }
                }
              }
            } else if (payload.eventType === "UPDATE") {
              console.log("Conversation updated");
              
              // Check if updated conversation matches current filters
              const currentFilters = currentFiltersRef.current;
              
              const conversationMatchesCurrentFilters = conversationMatchesFilters(payload.new, currentFilters);
              
              // Handle both status and is_resolved updates with role-based filtering
              setTickets((prev) => {
                const existingTicketIndex = prev.findIndex(ticket => ticket.id === payload.new.id);
                const existingTicket = existingTicketIndex >= 0 ? prev[existingTicketIndex] : null;
                
                // Role-based permission check
                const shouldShowConversation = payload.new.status === 'AI' || 
                  (payload.new.status === 'human' && (userRole === 'owner' || userRole === 'admin' || payload.new.handed_off_to === user.id));
                
                // If conversation doesn't match filters or user doesn't have permission, remove it
                if (!conversationMatchesCurrentFilters || !shouldShowConversation) {
                  console.log('🗑️ UPDATE: Removing conversation - filters match:', conversationMatchesCurrentFilters, 'should show:', shouldShowConversation);
                  return prev.filter(ticket => ticket.id !== payload.new.id);
                }
                
                // If conversation exists, update it
                if (existingTicket) {
                  const updatedTickets = [...prev];
                  updatedTickets[existingTicketIndex] = {
                    ...existingTicket,
                    ...payload.new,
                    status: payload.new.is_closed ? "complete" : payload.new.status
                  } as Conversation;
                  return updatedTickets;
                }
                
                // If conversation doesn't exist but should be shown, add it
                if (shouldShowConversation && conversationMatchesCurrentFilters) {
                  return [...prev, {
                    ...payload.new,
                    status: payload.new.is_closed ? "complete" : payload.new.status,
                    last_message: truncateMessage(''),
                    latest_message_timestamp: payload.new.updated_at || payload.new.created_at
                  } as Conversation];
                }

                return prev;
              });
            } else if (payload.eventType === "DELETE") {
              console.log("Conversation deleted");
              setTickets((prev) =>
                prev.filter((ticket) => ticket.id !== payload.old.id)
              );
              // Update total count when conversation is deleted
              setTotalCount(prev => Math.max(0, prev - 1));
            }
          }
        )
        .subscribe();

      // Subscribe to conversation_details table changes to re-sort when new messages arrive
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
            console.log("New message inserted");
            // Check if this message belongs to a conversation for this agent
            const { data: conversation } = await supabase
              .from("conversations")
              .select("agent_id, organization_id, status, handed_off_to")
              .eq("id", payload.new.conversation_id)
              .single();

            if (conversation && conversation.organization_id === orgId && (consolidatedMode || conversation.agent_id === agentId)) {
              // Apply role-based filtering for human conversations
              const shouldShowConversation = conversation.status === 'AI' || 
                (conversation.status === 'human' && (userRole === 'owner' || userRole === 'admin' || conversation.handed_off_to === user.id));
              
              if (shouldShowConversation) {
                // Re-fetch the conversation with updated latest message
                const { data: updatedConversation } = await supabase
                  .from("conversations")
                  .select(`
                    *,
                    customer:customer_id(
                      whatsapp_phone_number,
                      name
                    ),
                    latest_message:conversation_details!conversation_id(
                      message,
                      sender_type,
                      created_at
                    )
                  `)
                  .eq("id", payload.new.conversation_id)
                  .order('created_at', { foreignTable: 'conversation_details', ascending: false })
                  .limit(1, { foreignTable: 'conversation_details' })
                  .single();

                if (updatedConversation) {
                  // Check if updated conversation matches current filters
                  const currentFilters = currentFiltersRef.current;
                  
                  console.log('🔄 MESSAGE: Checking if updated conversation matches filters');
                  if (conversationMatchesFilters(updatedConversation, currentFilters)) {
                    const latestMessage = updatedConversation.latest_message?.[0];
                    const conversationWithTimestamp = {
                      ...updatedConversation,
                      last_message: truncateMessage(latestMessage?.message || ''),
                      latest_message_timestamp: latestMessage?.created_at || updatedConversation.updated_at || updatedConversation.created_at
                    };

                    setTickets((prev) => {
                      // Remove the old conversation and add the updated one at the top
                      const filtered = prev.filter(ticket => ticket.id !== payload.new.conversation_id);
                      return [conversationWithTimestamp, ...filtered];
                    });
                  } else {
                    // If conversation no longer matches filters, remove it from the list
                    console.log('🗑️ MESSAGE: Removing conversation - no longer matches filters');
                    setTickets((prev) => prev.filter(ticket => ticket.id !== payload.new.conversation_id));
                  }
                }
              }
            }
          }
        )
        .subscribe();

      // Store both subscriptions for cleanup
      subscription = { conversations: conversationsSubscription, details: conversationDetailsSubscription };
    };

    fetchTickets(0, false, {
      channels: ['whatsapp', 'instagram', 'widget', 'facebook'],
      statuses: ['open'],
      handlers: ['human'],
      dateRange: { from: undefined, to: undefined }
    });
    const subscriptionPromise = setupSubscription();

    // Cleanup subscription when component unmounts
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

  // Effect to pre-select conversation from URL parameter
  useEffect(() => {
    if (conversationIdFromUrl && tickets.length > 0) {
      const targetConversation = tickets.find(ticket => ticket.id === conversationIdFromUrl);
      if (targetConversation) {
        console.log('Pre-selecting conversation from URL:', conversationIdFromUrl);
        setSelectedTicket(targetConversation);
        // Keep chat list visible for consistent UX
        setShowChatList(true);
        
        // Add a temporary highlight class to the selected conversation
        setTimeout(() => {
          const conversationElement = document.querySelector(`[data-conversation-id="${conversationIdFromUrl}"]`);
          if (conversationElement) {
            // Add highlight class
            conversationElement.classList.add('bg-blue-50', 'border-l-4', 'border-blue-500');
            
            // Scroll into view
            conversationElement.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center' 
            });
            
            // Remove highlight after 3 seconds
            setTimeout(() => {
              conversationElement.classList.remove('bg-blue-50', 'border-l-4', 'border-blue-500');
            }, 3000);
          }
        }, 100);
      } else {
        // If conversation is not in current tickets, fetch it specifically
        fetchSpecificConversation(conversationIdFromUrl);
      }
    }
  }, [conversationIdFromUrl, tickets]);

  // Effect to handle conversationId when tickets are not yet loaded
  useEffect(() => {
    if (conversationIdFromUrl && !loading && tickets.length === 0) {
      // If we have a conversationId but no tickets loaded, fetch the specific conversation
      fetchSpecificConversation(conversationIdFromUrl);
    }
  }, [conversationIdFromUrl, loading, tickets.length]);

  // Function to fetch a specific conversation by ID
  const fetchSpecificConversation = async (conversationId: string) => {
    if (!organizationId) return;
    
    try {
      const supabase = createClient();
      
      // Get current user and their role
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from("users")
        .select("role")
        .eq("user_id", user.id)
        .single();

      const userRole = userData?.role;

      let query = supabase
        .from("conversations")
        .select(`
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
          )
        `)
        .eq("id", conversationId)
        .eq("organization_id", organizationId);

      // Only filter by agent_id if not in consolidated mode
      if (!consolidatedMode) {
        query = query.eq("agent_id", agentId);
      }

      const { data, error } = await query
        .order('created_at', { foreignTable: 'conversation_details', ascending: false })
        .limit(1, { foreignTable: 'conversation_details' })
        .single();

      if (error) {
        console.error("Error fetching specific conversation:", error);
        return;
      }

      if (data) {
        // Apply role-based filtering
        const shouldShowConversation = data.status === 'AI' || 
          (data.status === 'human' && (userRole === 'owner' || userRole === 'admin' || data.handed_off_to === user.id));
        
        if (!shouldShowConversation) {
          console.log('User does not have permission to view this conversation');
          return;
        }

        const latestMessage = data.latest_message?.[0];
        const conversationWithTimestamp = {
          ...data,
          last_message: truncateMessage(latestMessage?.message || ''),
          latest_message_timestamp: latestMessage?.created_at || data.updated_at || data.created_at
        };
        
        console.log('Fetched specific conversation from URL:', conversationId);
        setSelectedTicket(conversationWithTimestamp);
        setShowChatList(true);
        
        // Add a temporary highlight class to the selected conversation
        setTimeout(() => {
          const conversationElement = document.querySelector(`[data-conversation-id="${conversationId}"]`);
          if (conversationElement) {
            // Add highlight class
            conversationElement.classList.add('bg-blue-50', 'border-l-4', 'border-blue-500');
            
            // Scroll into view
            conversationElement.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center' 
            });
            
            // Remove highlight after 3 seconds
            setTimeout(() => {
              conversationElement.classList.remove('bg-blue-50', 'border-l-4', 'border-blue-500');
            }, 3000);
          }
        }, 100);
      }
    } catch (err) {
      console.error("Error fetching specific conversation:", err);
    }
  };

  // Helper function to check if a conversation matches current filters
  const conversationMatchesFilters = (conversation: any, filters: {
    channels: string[];
    statuses: string[];
    handlers: string[];
    dateRange: { from: Date | undefined; to: Date | undefined };
  }) => {
    console.log('🔍 Checking filters for conversation:', conversation.id, {
      channel: conversation.channel,
      status: conversation.status,
      is_closed: conversation.is_closed,
      filterChannels: filters.channels,
      filterStatuses: filters.statuses,
      filterHandlers: filters.handlers
    });

    // Channel filter
    if (filters.channels.length > 0 && !filters.channels.includes(conversation.channel)) {
      console.log('❌ Channel filter failed:', conversation.channel, 'not in', filters.channels);
      return false;
    }

    // Status filter (open/closed)
    if (filters.statuses.length > 0) {
      const isOpen = !conversation.is_closed;
      const isClosed = conversation.is_closed;
      
      if (filters.statuses.includes('open') && !filters.statuses.includes('closed') && !isOpen) {
        console.log('❌ Status filter failed: conversation is closed but only open filter is active');
        return false;
      }
      if (filters.statuses.includes('closed') && !filters.statuses.includes('open') && !isClosed) {
        console.log('❌ Status filter failed: conversation is open but only closed filter is active');
        return false;
      }
    }

    // Handler filter (AI/human)
    if (filters.handlers.length > 0) {
      const handlerStatuses = filters.handlers.map(h => h === 'human' ? h.toLowerCase() : h.toUpperCase());
      if (!handlerStatuses.includes(conversation.status)) {
        console.log('❌ Handler filter failed:', conversation.status, 'not in', handlerStatuses);
        return false;
      }
    }

    // Date range filter
    if (filters.dateRange.from || filters.dateRange.to) {
      const conversationDate = new Date(conversation.created_at);
      
      if (filters.dateRange.from && conversationDate < filters.dateRange.from) {
        console.log('❌ Date filter failed: conversation date is before from date');
        return false;
      }
      
      if (filters.dateRange.to) {
        const endDate = new Date(filters.dateRange.to);
        endDate.setHours(23, 59, 59, 999);
        if (conversationDate > endDate) {
          console.log('❌ Date filter failed: conversation date is after to date');
          return false;
        }
      }
    }

    console.log('✅ Conversation matches all filters');
    return true;
  };

  // Updated filter function - now just passes through since filtering is done at DB level
  const filteredTickets = tickets
    .filter((ticket) => {
      // Original tab filter (keeping this for backward compatibility)
      if (activeTab === "all") return true;
      if (activeTab === "open") return !ticket.is_closed;
      if (activeTab === "closed") return ticket.is_closed;
      if (activeTab === "ai") return ticket.status === "AI" && !ticket.is_closed;
      if (activeTab === "human") return ticket.status === "human" && !ticket.is_closed;
      
      return true;
    })
    .sort((a, b) => {
      // Sort by latest message timestamp first, then fallback to conversation timestamps
      const dateA = new Date(a.latest_message_timestamp || a.updated_at || a.created_at || 0);
      const dateB = new Date(b.latest_message_timestamp || b.updated_at || b.created_at || 0);
      return dateB.getTime() - dateA.getTime();
    });

  console.log("filteredTickets", filteredTickets);

  // Helper function to clear all filters
  const clearAllFilters = () => {
    setSelectedChannels([]);
    setStatusFilter([]);
    setHandlerFilter([]);
    setDateRange({ from: undefined, to: undefined });
    resetPagination();
    
    // Refetch data without filters (show all)
    fetchTickets(0, false, {
      channels: [],
      statuses: [],
      handlers: [],
      dateRange: { from: undefined, to: undefined }
    });
  };

  const applyAllFilters = () => {
    setSelectedChannels([]);
    setStatusFilter([]);
    setHandlerFilter([]);
    setDateRange({ from: undefined, to: undefined });
    resetPagination();
    
    // Refetch data without filters (show all)
    fetchTickets(0, false, {
      channels: [],
      statuses: [],
      handlers: [],
      dateRange: { from: undefined, to: undefined }
    });
  };

  // Reset pagination when filters change
  const resetPagination = () => {
    setCurrentPage(0);
    setHasMore(true);
    setTickets([]);
  };

  // Toggle filter selection with data refetch
  const toggleChannel = (channel: string) => {
    const newChannels = selectedChannels.includes(channel) 
      ? selectedChannels.filter(c => c !== channel)
      : [...selectedChannels, channel];
    
    setSelectedChannels(newChannels);
    resetPagination();
    
    // Refetch data with new filters
    fetchTickets(0, false, {
      channels: newChannels,
      statuses: statusFilter,
      handlers: handlerFilter,
      dateRange: dateRange
    });
  };

  const toggleStatus = (status: string) => {
    const newStatuses = statusFilter.includes(status) 
      ? statusFilter.filter(s => s !== status)
      : [...statusFilter, status];
    
    setStatusFilter(newStatuses);
    resetPagination();
    
    // Refetch data with new filters
    fetchTickets(0, false, {
      channels: selectedChannels,
      statuses: newStatuses,
      handlers: handlerFilter,
      dateRange: dateRange
    });
  };

  const toggleHandler = (handler: string) => {
    const newHandlers = handlerFilter.includes(handler) 
      ? handlerFilter.filter(h => h !== handler)
      : [...handlerFilter, handler];
    
    setHandlerFilter(newHandlers);
    resetPagination();
    
    // Refetch data with new filters
    fetchTickets(0, false, {
      channels: selectedChannels,
      statuses: statusFilter,
      handlers: newHandlers,
      dateRange: dateRange
    });
  };

  // Function to group conversations by date
  const groupConversationsByDate = (conversations: Conversation[]) => {
    const groups: { [key: string]: Conversation[] } = {};
    
    conversations.forEach((conversation) => {
      // Use latest message timestamp for grouping, fallback to conversation timestamps
      const date = new Date(conversation.latest_message_timestamp || conversation.updated_at || conversation.created_at || 0);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      
      let groupKey: string;
      if (date.toDateString() === today.toDateString()) {
        groupKey = 'Today';
      } else if (date.toDateString() === yesterday.toDateString()) {
        groupKey = 'Yesterday';
      } else {
        groupKey = date.toLocaleDateString('en-US', { 
          month: 'long', 
          day: 'numeric',
          year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined
        });
      }
      
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(conversation);
    });
    
    return groups;
  };

  // Function to format relative time
  const formatRelativeTime = (date: string | null) => {
    if (!date) return 'Recently';
    
    const now = new Date();
    const messageDate = new Date(date);
    const diffInMinutes = Math.floor((now.getTime() - messageDate.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return messageDate.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric'
    });
  };

  // Add this function after the formatRelativeTime function
  const truncateMessage = (message: string, maxLength: number = 35) => {
    if (!message) return 'No message content available';
    // Remove any extra whitespace and newlines
    const cleanMessage = message.trim().replace(/\s+/g, ' ');
    return cleanMessage.length > maxLength ? cleanMessage.substring(0, maxLength) + '...' : cleanMessage;
  };

  // Function to get priority badge based on status
  const getPriorityBadge = (status: string, isResolved: boolean) => {
    if (isResolved) return "Resolved";
    if (status === "AI") return "High";
    if (status === "human") return "Medium";
    return "Medium";
  };

  // Function to handle ticket selection
  const handleTicketClick = (ticket: Conversation) => {
    setSelectedTicket(ticket);
  };

  // Function to go back to ticket list
  const handleBackToList = () => {
    setSelectedTicket(null);
  };

  const handleToggleChatList = (show: boolean) => {
    setShowChatList(show);
  };

  // Handle tag updates from ChatView
  const handleTagsUpdate = (updatedTags: any[]) => {
    if (!selectedTicket) return;
    
    // Update the selected ticket
    const updatedSelectedTicket = {
      ...selectedTicket,
      conversation_tags: updatedTags
    };
    setSelectedTicket(updatedSelectedTicket);
    
    // Update the ticket in the main tickets array
    setTickets(prev => prev.map(ticket => 
      ticket.id === selectedTicket.id 
        ? { ...ticket, conversation_tags: updatedTags }
        : ticket
    ));
  };

  return (
    <SubscriptionCheck bypassCheck={true}>
      <style>{styles}</style>
      <DashboardLayout>
        <div className="flex flex-col h-full bg-gray-50" >

          <div className="flex flex-1 overflow-hidden">
            {/* Left Panel - Ticket List */}
            <div className={`${showChatList ? 'w-96' : 'w-0'} flex flex-col border-r border-gray-200 transition-all duration-300 overflow-hidden`}>
              <div className=" flex flex-col">
                {/* Header */}
                <div className="pt-4 pb-2 px-4 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900">Conversations</h2>
                    { (userR === 'owner' || userR === 'admin') && <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowFilters(!showFilters)}
                      className="text-xs relative"
                    >
                      <Filter className="h-4 w-4 mr-1" />
                      Filters
                      {(() => {
                        const activeFilterCount = selectedChannels.length + statusFilter.length + handlerFilter.length + (dateRange.from ? 1 : 0);
                        return activeFilterCount > 0 ? (
                          <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] h-[18px] flex items-center justify-center font-medium">
                            {activeFilterCount}
                          </span>
                        ) : null;
                      })()}
                      {showFilters ? <ChevronUp className="h-4 w-4 ml-1" /> : <ChevronDown className="h-4 w-4 ml-1" />}
                    </Button> }
                    
                  </div>
                </div>

                {/* Filters Section */}
                {showFilters && (
                  <div className="p-4 bg-gray-50 border-b border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-medium text-gray-700">Filters</h3>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={clearAllFilters}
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

                    {/* Applied Filters */}
                    {(selectedChannels.length > 0 || statusFilter.length > 0 || handlerFilter.length > 0 || dateRange.from) && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {selectedChannels.map(channel => (
                          <Badge key={channel} variant="secondary" className="py-1">
                            {channel === 'widget' ? 'Live Chat' : 
                             channel === 'whatsapp' ? 'WhatsApp' : 
                             channel === 'instagram' ? 'Instagram' : 
                             channel === 'playground' ? 'Playground' : 
                             channel}
                            <X 
                              className="ml-1 h-3 w-3 cursor-pointer" 
                              onClick={() => toggleChannel(channel)}
                            />
                          </Badge>
                        ))}
                        {statusFilter.map(status => (
                          <Badge key={status} variant="secondary" className="py-1">
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                            <X 
                              className="ml-1 h-3 w-3 cursor-pointer" 
                              onClick={() => toggleStatus(status)}
                            />
                          </Badge>
                        ))}
                        {handlerFilter.map(handler => (
                          <Badge key={handler} variant="secondary" className="py-1">
                            {handler === 'ai' ? 'AI Handled' : 'Human Handled'}
                            <X 
                              className="ml-1 h-3 w-3 cursor-pointer" 
                              onClick={() => toggleHandler(handler)}
                            />
                          </Badge>
                        ))}
                        {dateRange.from && (
                          <Badge variant="secondary" className="py-1">
                            {format(dateRange.from, 'PP')} {dateRange.to && `- ${format(dateRange.to, 'PP')}`}
                            <X 
                              className="ml-1 h-3 w-3 cursor-pointer" 
                              onClick={() => {
                                setDateRange({ from: undefined, to: undefined });
                                resetPagination();
                                fetchTickets(0, false, {
                                  channels: selectedChannels,
                                  statuses: statusFilter,
                                  handlers: handlerFilter,
                                  dateRange: { from: undefined, to: undefined }
                                });
                              }}
                            />
                          </Badge>
                        )}
                      </div>
                    )}
                    
                    {/* Filter Options Grid */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Channel Filter */}
                      <div>
                        <h4 className="text-xs font-medium text-gray-500 mb-2">Channels</h4>
                        <div className="space-y-2">
                          {availableChannels.map(channel => (
                            <div key={channel} className="flex items-center space-x-2">
                              <Checkbox 
                                id={`channel-${channel}`} 
                                checked={selectedChannels.includes(channel)}
                                onCheckedChange={() => toggleChannel(channel)} 
                              />
                              <Label 
                                htmlFor={`channel-${channel}`}
                                className="text-xs cursor-pointer"
                              >
                                {channel === 'widget' ? 'Live Chat' : 
                                 channel === 'whatsapp' ? 'WhatsApp' : 
                                 channel === 'instagram' ? 'Instagram' : 
                                 channel === 'playground' ? 'Playground' : 
                                 channel === 'messenger' ? 'Messenger' :
                                 channel}
                              </Label>
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      {/* Status & Handler Filters */}
                      <div className="space-y-4">
                        {/* Status Filter */}
                        <div>
                          <h4 className="text-xs font-medium text-gray-500 mb-2">Status</h4>
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <Checkbox 
                                id="status-open" 
                                checked={statusFilter.includes('open')}
                                onCheckedChange={() => toggleStatus('open')}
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
                                checked={statusFilter.includes('closed')}
                                onCheckedChange={() => toggleStatus('closed')}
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
                          <h4 className="text-xs font-medium text-gray-500 mb-2">Handled By</h4>
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <Checkbox 
                                id="handler-ai" 
                                checked={handlerFilter.includes('ai')}
                                onCheckedChange={() => toggleHandler('ai')}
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
                                checked={handlerFilter.includes('human')}
                                onCheckedChange={() => toggleHandler('human')}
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
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                    <span className="text-sm font-medium">Show Conversations</span>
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
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Conversation Selected</h3>
                  <p className="text-sm text-gray-500 max-w-sm">
                    Choose a conversation from the list to start chatting or take over an AI conversation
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
