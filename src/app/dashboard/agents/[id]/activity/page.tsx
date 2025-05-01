"use client";

import { useEffect, useState } from "react";
import { Ticket } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createClient } from "../../../../../../supabase/client";
import { Tables } from "@/types/supabase";
import ChatView from "@/components/ChatView";
import { SubscriptionCheck } from "@/components/subscription-check";
import DashboardLayout from "@/components/dashboard-layout";
import { RealtimeChannel } from "@supabase/supabase-js";

type Conversation = {
  id: string;
  thread_id: string;
  status: "AI" | "human" | "complete";
  organization_id: string;
  agent_id: string;
  last_message: string;
  created_at: string | null;
  updated_at: string | null;
};

interface AgentActivityProps {
  params: {
    id: string;
  };
}

export default function AgentActivity({ params }: AgentActivityProps) {
  const [tickets, setTickets] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [selectedTicket, setSelectedTicket] = useState<Conversation | null>(null);
  const agentId = params.id;
  const [organizationId, setOrganizationId] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let subscription: any;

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

        // Fetch conversations for the specific agent
        const { data, error: conversationsError } = await supabase
          .from("conversations")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("agent_id", agentId);

        if (conversationsError) {
          console.error("Error fetching conversations:", conversationsError);
          setError("Error fetching tickets");
        } else {
          setTickets(data || []);
          setError(null);
        }
      } catch (err) {
        console.error("Unexpected error:", err);
        setError("An unexpected error occurred");
      } finally {
        setLoading(false);
      }
    };

    // Subscribe to changes in the conversations table for this agent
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

      subscription = supabase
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
              // Only add the ticket if it belongs to this agent
              if (payload.new.agent_id === agentId) {
                setTickets((prev) => [payload.new as Conversation, ...prev]);
              }
            } else if (payload.eventType === "UPDATE") {
              setTickets((prev) =>
                prev.map((ticket) =>
                  ticket.id === payload.new.id ? payload.new as Conversation : ticket
                )
              );
            } else if (payload.eventType === "DELETE") {
              setTickets((prev) =>
                prev.filter((ticket) => ticket.id !== payload.old.id)
              );
            }
          }
        )
        .subscribe();
    };

    fetchTickets();
    const subscriptionPromise = setupSubscription();

    // Cleanup subscription when component unmounts
    return () => {
      if (subscription) {
        const supabase = createClient();
        supabase.removeChannel(subscription as RealtimeChannel);
      }
    };
  }, [organizationId, agentId]);

  // Filter tickets based on active tab
  const filteredTickets = tickets
    .filter((ticket) => {
      if (activeTab === "all") return true;
      if (activeTab === "open") return ticket.status === "AI";
      if (activeTab === "pending") return ticket.status === "human";
      if (activeTab === "closed") return ticket.status === "complete";
      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.updated_at || a.created_at || 0);
      const dateB = new Date(b.updated_at || b.created_at || 0);
      return dateB.getTime() - dateA.getTime();
    });

  // Function to group conversations by date
  const groupConversationsByDate = (conversations: Conversation[]) => {
    const groups: { [key: string]: Conversation[] } = {};
    
    conversations.forEach((conversation) => {
      const date = new Date(conversation.updated_at || conversation.created_at || 0);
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

  // Function to get priority badge based on status
  const getPriorityBadge = (status: string) => {
    if (status === "AI") return "High";
    if (status === "human") return "Medium";
    if (status === "complete") return "Low";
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

  // Function to handle taking over a conversation
  const handleTakeOver = async (ticketId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent the card click event from firing

    try {
      const supabase = createClient();

      // First get the current status and thread_id
      const { data: conversation } = await supabase
        .from("conversations")
        .select("status, thread_id")
        .eq("id", ticketId)
        .single();

      if (!conversation) {
        console.error("Conversation not found");
        return;
      }

      // Update the conversation status to 'human'
      const { error } = await supabase
        .from("conversations")
        .update({ status: "human" })
        .eq("id", ticketId);

      if (error) {
        console.error("Error taking over conversation:", error);
        return;
      }

      // Broadcast the status change to the chat widget
      if (conversation.thread_id) {
        await supabase
          .channel(`conversation-status-${conversation.thread_id}`)
          .send({
            type: "broadcast",
            event: "status-update",
            payload: {
              status: "human",
              previousStatus: conversation.status,
              conversation_id: ticketId,
              thread_id: conversation.thread_id
            },
          });
      }
    } catch (err) {
      console.error("Unexpected error taking over conversation:", err);
    }
  };

  // Function to render ticket card
  const renderTicketCard = (ticket: Conversation) => {
    const priorityBadge = getPriorityBadge(ticket.status);
    const priorityClass =
      priorityBadge === "High"
        ? "bg-red-100 text-red-800"
        : priorityBadge === "Medium"
          ? "bg-yellow-100 text-yellow-800"
          : "bg-green-100 text-green-800";

    // Determine if this ticket can be taken over (only AI tickets can be taken over)
    const canTakeOver = ticket.status === "AI";

    return (
      <div
        key={ticket.id}
        className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm cursor-pointer hover:shadow-md transition-all duration-200 hover:border-gray-300"
        onClick={() => handleTicketClick(ticket)}
      >
        <div className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                <span className="text-gray-600 text-sm">👤</span>
              </div>
              <div>
                <h3 className="font-medium text-gray-900 text-sm">
                  User #{ticket.id.substring(0, 8)}
                </h3>
                <p className="text-xs text-gray-500">redacted@example.invalid</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span
                className={`px-2 py-1 rounded-full text-xs font-medium ${priorityClass}`}
              >
                {priorityBadge}
              </span>
              {canTakeOver && (
                <button
                  onClick={(e) => handleTakeOver(ticket.id, e)}
                  className="text-xs bg-black text-white px-2 py-1 rounded hover:bg-gray-800 transition-colors"
                >
                  Take Over
                </button>
              )}
            </div>
          </div>

          <div className="pl-11">
            <h4 className="font-medium text-gray-900 text-sm mb-1">
              {ticket.thread_id
                ? `Thread #${ticket.thread_id.substring(0, 8)}`
                : "Support Request"}
            </h4>

            <p className="text-gray-600 text-sm mb-3 line-clamp-2">
              {ticket.last_message || "No message content available"}
            </p>

            <div className="flex justify-between items-center text-xs text-gray-500">
              <div className="flex space-x-3">
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  Chat
                </span>
                <span className="flex items-center">
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                  </svg>
                  Attachments
                </span>
              </div>
              <span>
                {ticket.updated_at
                  ? new Date(ticket.updated_at).toLocaleString()
                  : "Recently"}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <SubscriptionCheck bypassCheck={true}>
      <DashboardLayout>
        <div className="flex flex-col h-screen bg-gray-50">
          {/* Top Navigation */}
          <div className="bg-white shadow-sm relative z-10">
            <div className="max-w-screen-2xl mx-auto">
              <div className="flex items-center px-6 gap-8">
                <button className="flex items-center py-5 px-4 relative group">
                  <span className="mr-2">
                    <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </span>
                  <span className="text-sm font-medium text-gray-900">Chat Logs</span>
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-black transform origin-left transition-transform duration-200 ease-out scale-x-100"></span>
                </button>
                {/* <button className="flex items-center py-5 px-4 relative group">
                  <span className="mr-2">
                    <svg className="w-5 h-5 text-gray-400 group-hover:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </span>
                  <span className="text-sm font-medium text-gray-500 group-hover:text-gray-900">Active Tickets</span>
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-black transform origin-left transition-transform duration-200 ease-out scale-x-0 group-hover:scale-x-100"></span>
                </button> */}
              </div>
            </div>
          </div>

          <div className="flex flex-1 overflow-hidden">
            {/* Left Panel - Ticket List */}
            <div className="w-[400px] flex flex-col bg-white shadow-lg relative z-0">
              {/* Search Bar */}
              <div className="p-4 border-b border-gray-100">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search conversations..."
                    className="w-full bg-gray-50 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-black/5 focus:bg-white transition-all duration-200"
                  />
                  <svg
                    className="absolute left-3 top-3 w-5 h-5 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>

              {/* Ticket List */}
              <div className="flex-1 overflow-y-auto">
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
                                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center flex-shrink-0 shadow-sm">
                                    <span className="text-gray-600 text-lg">👤</span>
                                  </div>
                                  {ticket.status === 'AI' && (
                                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-1">
                                    <h3 className="text-sm font-semibold text-gray-900 truncate">
                                      User #{ticket.id.substring(0, 8)}
                                    </h3>
                                    <span className="text-xs text-gray-500 flex items-center">
                                      {formatRelativeTime(ticket.updated_at)}
                                    </span>
                                  </div>
                                  <p className="text-sm text-gray-600 truncate">
                                    {ticket.last_message || 'No message content available'}
                                  </p>
                                  <div className="flex items-center mt-2 space-x-2">
                                    {ticket.status === 'AI' && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleTakeOver(ticket.id, e);
                                        }}
                                        className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-white bg-black rounded-full hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-black transition-colors duration-200"
                                      >
                                        Take Over
                                      </button>
                                    )}
                                    <span className={`inline-flex items-center px-2.5 py-1 text-xs rounded-full ${
                                      ticket.status === 'AI' 
                                        ? 'bg-green-100 text-green-800'
                                        : ticket.status === 'human'
                                        ? 'bg-blue-100 text-blue-800'
                                        : 'bg-gray-100 text-gray-800'
                                    }`}>
                                      {ticket.status}
                                    </span>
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
            <div className="flex-1 flex bg-white">
              {selectedTicket ? (
                <ChatView
                  conversationId={selectedTicket.id}
                  onBack={handleBackToList}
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
