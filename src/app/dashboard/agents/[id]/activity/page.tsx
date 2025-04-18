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
            console.log("Received change:", payload);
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
  const filteredTickets = tickets.filter((ticket) => {
    if (activeTab === "all") return true;
    if (activeTab === "open") return ticket.status === "AI";
    if (activeTab === "pending") return ticket.status === "human";
    if (activeTab === "closed") return ticket.status === "complete";
    return true;
  });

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
        ? "bg-gray-100 text-gray-800"
        : priorityBadge === "Medium"
          ? "bg-gray-100 text-gray-800"
          : "bg-gray-100 text-gray-800";

    // Determine if this ticket can be taken over (only AI tickets can be taken over)
    const canTakeOver = ticket.status === "AI";

    return (
      <div
        key={ticket.id}
        className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm cursor-pointer hover:shadow-md transition-shadow"
        onClick={() => handleTicketClick(ticket)}
      >
        <div className="p-4">
          <div className="flex items-start justify-between mb-2">
            <div className="flex items-center">
              <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center mr-3">
                <span className="text-gray-600">👤</span>
              </div>
              <div>
                <h3 className="font-medium text-gray-900">
                  User #{ticket.id.substring(0, 8)}
                </h3>
                <p className="text-sm text-gray-500">redacted@example.invalid</p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-medium ${priorityClass}`}
            >
              {priorityBadge}
            </span>
          </div>

          <h4 className="font-medium text-gray-900 mb-1">
            {ticket.thread_id
              ? `Thread #${ticket.thread_id.substring(0, 8)}`
              : "Support Request"}
          </h4>

          <p className="text-gray-600 text-sm mb-3 line-clamp-2">
            {ticket.last_message || "No message content available"}
          </p>

          <div className="flex justify-between items-center">
            <div className="flex space-x-2">
              <span className="text-gray-500">💬</span>
              <span className="text-gray-500">📎</span>
              {canTakeOver && (
                <button
                  onClick={(e) => handleTakeOver(ticket.id, e)}
                  className="ml-2 text-xs bg-black text-white px-2 py-1 rounded hover:bg-gray-800 transition-colors"
                >
                  Take Over
                </button>
              )}
            </div>
            <span className="text-xs text-gray-500">
              {ticket.updated_at
                ? new Date(ticket.updated_at).toLocaleString()
                : "Recently"}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <SubscriptionCheck bypassCheck={true}>
      <DashboardLayout>
        <div className="flex flex-col gap-6 p-6 bg-gray-50 min-h-screen">
          {selectedTicket ? (
            <ChatView
              conversationId={selectedTicket.id}
              onBack={handleBackToList}
            />
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold text-gray-900">
                  Support Tickets
                </h1>
                <Button className="bg-black hover:bg-gray-800 text-white">
                  <Ticket className="mr-2 h-4 w-4" />
                  New Ticket
                </Button>
              </div>

              <Tabs
                defaultValue="all"
                className="w-full"
                onValueChange={setActiveTab}
              >
                <TabsList className="mb-4 bg-white border border-gray-200 p-1 rounded-lg">
                  <TabsTrigger
                    value="all"
                    className="data-[state=active]:bg-black data-[state=active]:text-white rounded-md"
                  >
                    All Tickets
                  </TabsTrigger>
                  <TabsTrigger
                    value="open"
                    className="data-[state=active]:bg-black data-[state=active]:text-white rounded-md"
                  >
                    AI
                  </TabsTrigger>
                  <TabsTrigger
                    value="pending"
                    className="data-[state=active]:bg-black data-[state=active]:text-white rounded-md"
                  >
                    Human
                  </TabsTrigger>
                  <TabsTrigger
                    value="closed"
                    className="data-[state=active]:bg-black data-[state=active]:text-white rounded-md"
                  >
                    Complete
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="all" className="space-y-4">
                  {loading ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="animate-pulse">Loading tickets...</div>
                    </div>
                  ) : error ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="text-gray-800">{error}</div>
                    </div>
                  ) : filteredTickets.length === 0 ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="text-gray-500">
                        No tickets to display. Tickets from customer interactions
                        will appear here.
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredTickets.map(renderTicketCard)}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="open" className="space-y-4">
                  {loading ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="animate-pulse">Loading tickets...</div>
                    </div>
                  ) : error ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="text-gray-800">{error}</div>
                    </div>
                  ) : filteredTickets.length === 0 ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="text-gray-500">No AI tickets to display.</div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredTickets.map(renderTicketCard)}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="pending" className="space-y-4">
                  {loading ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="animate-pulse">Loading tickets...</div>
                    </div>
                  ) : error ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="text-gray-800">{error}</div>
                    </div>
                  ) : filteredTickets.length === 0 ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="text-gray-500">
                        No human tickets to display.
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredTickets.map(renderTicketCard)}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="closed" className="space-y-4">
                  {loading ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="animate-pulse">Loading tickets...</div>
                    </div>
                  ) : error ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="text-gray-800">{error}</div>
                    </div>
                  ) : filteredTickets.length === 0 ? (
                    <div className="p-8 text-center bg-white rounded-lg border border-gray-200">
                      <div className="text-gray-500">
                        No complete tickets to display.
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredTickets.map(renderTicketCard)}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </DashboardLayout>
    </SubscriptionCheck>
  );
}
