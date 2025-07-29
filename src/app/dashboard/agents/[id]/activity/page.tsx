"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../../../../../supabase/client";
import ChatView from "@/components/ChatView";
import { SubscriptionCheck } from "@/utils/subscription-check";
import DashboardLayout from "@/components/dashboard-layout";
import { RealtimeChannel } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import Image from 'next/image';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { CalendarIcon, FilterIcon, X, Filter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";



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

type Conversation = {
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
}

export default function AgentActivity({ params }: AgentActivityProps) {
  const [tickets, setTickets] = useState<Conversation[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [channelFilter, setChannelFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [handlerFilter, setHandlerFilter] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState<{from: Date | undefined, to: Date | undefined}>({
    from: undefined,
    to: undefined
  });
  const [showChatList, setShowChatList] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const agentId = params.id;
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  
  // Filter states
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);

  // Extract all available channels for filter options
  const availableChannels = Array.from(new Set(tickets.map(ticket => ticket.channel || 'unknown')));

  useEffect(() => {
    const supabase = createClient();
    let subscription: { conversations: RealtimeChannel; details: RealtimeChannel } | null = null;

    // Fetch initial tickets
    const fetchTickets = async () => {
      try {
        setLoading(true);

        // Get the current user's organization ID
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          setError("User not authenticated");
          setLoading(false);
          return;
        }

        // Get the user's organization ID
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("organization_id")
          .eq("user_id", user.id)
          .single();

        if (userError) {
          console.error("Error fetching user data:", userError);
          setError("Error fetching user data");
          setLoading(false);
          return;
        }

        const organizationId = userData?.organization_id;
        setOrganizationId(organizationId);

        // Fetch conversations for the specific agent with proper sorting by latest message
        const { data, error: conversationsError } = await supabase
          .from("conversations")
          .select(`
            *,
            customer:customer_id(
              whatsapp_phone_number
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
          .eq("organization_id", organizationId)
          .eq("agent_id", agentId)
          .order('created_at', { foreignTable: 'conversation_details', ascending: false })
          .limit(1, { foreignTable: 'conversation_details' });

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
          
          setTickets(transformedData);
          setError(null);
        }
      } catch (err) {
        console.error("Unexpected error:", err);
        setError("An unexpected error occurred");
      } finally {
        setLoading(false);
      }
    };

   

    // Subscribe to changes in both conversations and conversation_details tables
    const setupSubscription = async () => {
      const supabase = createClient();

      // Get the current user's organization ID
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from("users")
        .select("organization_id")
        .eq("user_id", user.id)
        .single();

      const organizationId = userData?.organization_id;
      if (!organizationId) return;
      console.log("org id before postgres changes", organizationId);
      
      // Subscribe to conversations table changes
      const conversationsSubscription = supabase
        .channel("conversations-changes")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "conversations",
            filter: `organization_id=eq.${organizationId}`,
          },
          async (payload) => {
            if (payload.eventType === "INSERT") {
              console.log("New conversation inserted");
              // Only add the ticket if it belongs to this agent
              if (payload.new.agent_id === agentId) {
                // Fetch the conversation with latest message data
                const { data: newConversation } = await supabase
                  .from("conversations")
                  .select(`
                    *,
                    customer:customer_id(
                      whatsapp_phone_number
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
                }
              }
            } else if (payload.eventType === "UPDATE") {
              console.log("Conversation updated");
              // Handle both status and is_resolved updates
              setTickets((prev) =>
                prev.map((ticket) =>
                  ticket.id === payload.new.id ? {
                    ...ticket,
                    ...payload.new,
                    // If is_resolved is true, we don't need to show the status
                    status: payload.new.is_closed ? "complete" : payload.new.status
                  } as Conversation : ticket
                )
              );
            } else if (payload.eventType === "DELETE") {
              console.log("Conversation deleted");
              setTickets((prev) =>
                prev.filter((ticket) => ticket.id !== payload.old.id)
              );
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
              .select("agent_id, organization_id")
              .eq("id", payload.new.conversation_id)
              .single();

            if (conversation && conversation.agent_id === agentId && conversation.organization_id === organizationId) {
              // Re-fetch the conversation with updated latest message
              const { data: updatedConversation } = await supabase
                .from("conversations")
                .select(`
                  *,
                  customer:customer_id(
                    whatsapp_phone_number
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
              }
            }
          }
        )
        .subscribe();

      // Store both subscriptions for cleanup
      subscription = { conversations: conversationsSubscription, details: conversationDetailsSubscription };
    };

    fetchTickets();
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

  // useEffect(() => {
  //   console.log("tickets", tickets);
  // }, [tickets]);

  // Updated filter function
  const filteredTickets = tickets
    .filter((ticket) => {
      // Channel filter
      if (selectedChannels.length > 0 && !selectedChannels.includes(ticket.channel || 'unknown')) {
        return false;
      }
      
      // Status filter (open/closed)
      if (statusFilter.length > 0) {
        const ticketStatus = ticket.is_closed ? 'closed' : 'open';
        if (!statusFilter.includes(ticketStatus)) {
          return false;
        }
      }
      
      // Handler filter (AI/human)
      if (handlerFilter.length > 0 && !handlerFilter.includes(ticket.status.toLowerCase())) {
        return false;
      }
      
      // Date range filter
      if (dateRange.from || dateRange.to) {
        const ticketDate = new Date(ticket.latest_message_timestamp || ticket.updated_at || ticket.created_at || 0);
        
        if (dateRange.from && ticketDate < dateRange.from) {
          return false;
        }
        
        if (dateRange.to) {
          const endDate = new Date(dateRange.to);
          endDate.setHours(23, 59, 59, 999); // End of the selected day
          if (ticketDate > endDate) {
            return false;
          }
        }
      }
      
      // Original tab filter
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
  };

  // Toggle filter selection
  const toggleChannel = (channel: string) => {
    setSelectedChannels(prev => 
      prev.includes(channel) 
        ? prev.filter(c => c !== channel)
        : [...prev, channel]
    );
  };

  const toggleStatus = (status: string) => {
    setStatusFilter(prev => 
      prev.includes(status) 
        ? prev.filter(s => s !== status)
        : [...prev, status]
    );
  };

  const toggleHandler = (handler: string) => {
    setHandlerFilter(prev => 
      prev.includes(handler) 
        ? prev.filter(h => h !== handler)
        : [...prev, handler]
    );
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
        <div className="flex flex-col h-screen bg-gray-50" >

          <div className="flex flex-1 overflow-hidden">
            {/* Left Panel - Ticket List */}
            <div className={`${showChatList ? 'w-96' : 'w-0'} flex flex-col border-r border-gray-200 transition-all duration-300 overflow-hidden`}>
              <div className=" flex flex-col">
                {/* Header */}
                <div className="pt-4 pb-2 px-4 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900">Conversations</h2>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowFilters(!showFilters)}
                      className="text-xs"
                    >
                      <Filter className="h-4 w-4 mr-1" />
                      Filters
                    </Button>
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
                    </div>

                    {/* Applied Filters */}
                    {(selectedChannels.length > 0 || statusFilter.length > 0 || handlerFilter.length > 0 || dateRange.from) && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {selectedChannels.map(channel => (
                          <Badge key={channel} variant="secondary" className="py-1">
                            {channel === 'widget' ? 'Live Chat' : channel === 'whatsapp' ? 'WhatsApp' : channel}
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
                              onClick={() => setDateRange({ from: undefined, to: undefined })}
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
                                 channel === 'playground' ? 'Playground' : 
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
              <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'none' }}>
                {loading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="animate-pulse flex flex-col items-center">
                      <div className="w-8 h-8 bg-gray-200 rounded-full mb-4"></div>
                      <div className="text-sm text-gray-400">Loading conversations...</div>
                    </div>
                  </div>
                ) : error ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-sm text-red-500">{error}</div>
                  </div>
                ) : filteredTickets.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center px-6">
                    <svg className="w-12 h-12 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    <div className="text-sm text-gray-500">No conversations yet</div>
                    <p className="text-xs text-gray-400 mt-1">Start chatting to see your conversations here</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {Object.entries(groupConversationsByDate(filteredTickets)).map(([date, conversations]) => (
                      
                      <div key={date}>
                        <div className="sticky top-0 bg-white px-4 py-2 border-b border-gray-100">
                          <h3 className="text-xs font-medium text-gray-500">{date}</h3>
                        </div>
                        {/* <Button onClick={() => {
                          console.log("conversations", conversations);
                        }}>
                          Open AI
                        </Button> */}
                        {conversations.map((ticket) => (
                          <div
                            key={ticket.id}
                            className={`relative transition-all duration-200 ${
                              selectedTicket?.id === ticket.id 
                                ? 'bg-gray-50' 
                                : 'hover:bg-gray-50'
                            }`}
                            
                            onClick={() => handleTicketClick(ticket)}
                          >
                            
                            <div className="p-4 cursor-pointer">
                              <div className="flex items-start space-x-4">
                                <div className="relative">
                                  <div className="relative w-12 h-12 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center flex-shrink-0 shadow-sm">
                                    <span className="text-gray-600 text-lg">👤</span>
                                    
                                    {ticket.channel && ticket.channel !== 'playground' && (
                                      <span className="absolute top-8 left-9 w-5 h-5 rounded-full bg-white flex items-center justify-center shadow border border-gray-200">
                                        <Image
                                          src={ticket.channel === 'widget' ? '/inbox/live-chat.png' :'/inbox/whatsapp.png' }
                                          alt={ticket.channel === 'widget' ? 'Live Chat' : ticket.channel === 'whatsapp' ? 'WhatsApp' : ''}
                                          width={20}
                                          height={20}
                                          className="object-contain"
                                        />
                                      </span>
                                    )}
                                    {ticket.channel && ticket.channel === 'playground' && (
                                      <span className="absolute top-10 left-5 rounded-full bg-black shadow text-white px-1" style={{fontSize: '10px'}}>
                                        playground
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-1">
                                    {/* <h3 className="text-sm font-semibold text-gray-900 max-w-[127px] truncate block">
                                      {ticket.channel === 'whatsapp' && ticket.customer?.whatsapp_phone_number 
                                        ? ticket.customer.whatsapp_phone_number 
                                        : `REDACTED`}
                                    </h3> */}
                                    <div className="flex items-center justify-between gap-x-1 w-full">
                                      <div>
                                        {ticket.conversation_tags && ticket.conversation_tags.length > 0 && (
                                          <div className="flex items-end gap-x-0.5">
                                          <TooltipProvider>
                                                <Tooltip>
                                                  <TooltipTrigger>
                                            <Badge 
                                              variant="secondary" 
                                              className="text-xs px-1 py-0.5 bg-blue-100 text-blue-800 hover:bg-blue-200 transition-colors"
                                            >
                                              {typeof ticket.conversation_tags[0] === 'string' 
                                                ? ticket.conversation_tags[0] 
                                                : (ticket.conversation_tags[0] as any)?.tag_name}
                                            </Badge>
                                            </TooltipTrigger>
                                                  <TooltipContent>
                                                    <div className="flex flex-col gap-1">
                                                    {typeof ticket.conversation_tags[0] === 'string' 
                                                ? ticket.conversation_tags[0] 
                                                : (ticket.conversation_tags[0] as any)?.tag_name}
                                                    </div>
                                                  </TooltipContent>
                                                </Tooltip>
                                              </TooltipProvider>
                                            {ticket.conversation_tags.length > 1 && (
                                              <TooltipProvider>
                                                <Tooltip>
                                                  <TooltipTrigger>
                                                    <Badge 
                                                      variant="outline" 
                                                      className="text-xs px-1 py-0.5 bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors cursor-help"
                                                    >
                                                      +{ticket.conversation_tags.length - 1}
                                                    </Badge>
                                                  </TooltipTrigger>
                                                  <TooltipContent>
                                                    <div className="flex flex-col gap-1">
                                                      {ticket.conversation_tags.slice(1).map((tag: any, index: number) => (
                                                        <span key={index} className="text-sm">
                                                          {typeof tag === 'string' ? tag : tag?.tag_name}
                                                        </span>
                                                      ))}
                                                    </div>
                                                  </TooltipContent>
                                                </Tooltip>
                                              </TooltipProvider>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                      <span className="text-xs text-gray-500">
                                        {formatRelativeTime(ticket.latest_message_timestamp || ticket.updated_at)}
                                      </span>
                                    </div>
                                    
                                  </div>
                                  <p className="text-sm text-gray-600 flex items-center justify-between">
                                    <span className="max-w-[200px] truncate block">{ticket.last_message}</span>
                                    <div className="flex items-center gap-x-0.5">
                                    { ticket.sentiment && (
                                      <TooltipProvider>
                                        <Tooltip>
                                          <TooltipTrigger>
                                          <Badge variant="secondary" className={`text-xs px-1 py-0.5 ${ticket.sentiment === 'positive' ? 'bg-green-100' : ticket.sentiment === 'negative' ? 'bg-red-100' : 'bg-gray-100'} hover:${ticket.sentiment === 'positive' ? 'bg-green-200' : ticket.sentiment === 'negative' ? 'bg-red-200' : 'bg-gray-200'} transition-colors`}>
                                        {ticket.sentiment === 'positive' ? '👍' : ticket.sentiment === 'negative' ? '👎' : '😐'}
                                      </Badge>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                            {ticket.sentiment === 'positive' ? 'Positive' : ticket.sentiment === 'negative' ? 'Negative' : 'Neutral'}
                                          </TooltipContent>
                                        </Tooltip>

                                      </TooltipProvider>
                                      
                                    )}
                                    {ticket.channel === 'playground' ? (
                                      <span className="ml-2 inline-flex items-center px-2.5 py-1 text-xs rounded-full bg-purple-100 text-purple-800 flex-shrink-0">
                                        Playground
                                      </span>
                                    ) : (
                                      <span className={`ml-2 inline-flex items-center px-2.5 py-1 text-xs rounded-full flex-shrink-0 ${
                                        ticket.is_closed
                                          ? 'bg-gray-100 text-gray-800'
                                          : 'bg-green-100 text-green-800'
                                      }`}>
                                        {ticket.is_closed ? 'Closed' : 'Open'}
                                      </span>
                                    )}
                                    </div>
                                  </p>
                                  <div className="flex items-center mt-2 space-x-2">
                                    {ticket.channel !== 'playground' && !ticket.is_closed && (
                                      <span className={`inline-flex items-center px-2.5 py-1 text-xs rounded-full ${
                                        ticket.status === 'AI' 
                                          ? 'text-gray-600 bg-white relative before:absolute before:inset-0 before:rounded-full before:p-[1px] before:bg-gradient-to-r before:from-slate-200 before:via-slate-500 before:to-slate-200 before:bg-[length:300%_100%] before:animate-[borderFlow_2s_linear_infinite] before:content-[""] before:-z-10'
                                          : ticket.status === 'human'
                                          ? 'bg-blue-100 text-blue-800'
                                          : 'bg-gray-100 text-gray-800'
                                      }`}>
                                        {ticket.status === 'AI' 
                                          ? '✨ this conversation is being handled by AI' 
                                          : ticket.status}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
