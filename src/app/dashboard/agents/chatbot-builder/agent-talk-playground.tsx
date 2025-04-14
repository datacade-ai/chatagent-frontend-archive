"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { MessageSquare, Send, RefreshCw } from "lucide-react";
import { createClient } from "../../../../../supabase/client";

interface Message {
  content: string;
  role: "user" | "ai";
}

interface AgentTalkResponse {
  messages: Message[];
  thread_id: string;
}

interface AgentTalkPlaygroundProps {
  agentId?: string;
  knowledgeBaseId?: string;
  organizationId?: string;
}

export default function AgentTalkPlayground({
  agentId: initialAgentId = "",
  knowledgeBaseId = "",
  organizationId: initialOrganizationId = "",
}: AgentTalkPlaygroundProps) {
  // State for input fields
  const [userMessage, setUserMessage] = useState("");
  const [threadId, setThreadId] = useState("");
  const [agentId, setAgentId] = useState(initialAgentId);
  const [organizationId, setOrganizationId] = useState(initialOrganizationId);
  const [knowledgeBases, setKnowledgeBases] = useState(knowledgeBaseId); // Comma-separated list

  // State for conversation
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentThreadId, setCurrentThreadId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isFetchingOrgId, setIsFetchingOrgId] = useState(false);

  // Fetch user's organization ID if not provided
  useEffect(() => {
    const fetchUserOrganizationId = async () => {
      // Skip if organization ID is already set or we're already fetching
      if (organizationId || isFetchingOrgId) return;

      setIsFetchingOrgId(true);
      try {
        const supabase = createClient();

        // Get current user
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          console.error("User not authenticated");
          return;
        }

        // Get user's organization ID
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("organization_id")
          .eq("id", user.id)
          .single();

        if (userError) {
          console.error("Error fetching user data:", userError);
          return;
        }

        if (userData?.organization_id) {
          setOrganizationId(userData.organization_id);
        }
      } catch (error) {
        console.error("Error fetching organization ID:", error);
      } finally {
        setIsFetchingOrgId(false);
      }
    };

    fetchUserOrganizationId();
  }, [organizationId, isFetchingOrgId]);

  // Function to talk to the agent
  const talkToAgent = async () => {
    if (!userMessage) {
      setError("Please enter a message");
      return;
    }

    if (!threadId && !organizationId) {
      setError("Either Thread ID or Organization ID is required");
      return;
    }

    if (organizationId && !knowledgeBases) {
      setError("Knowledge bases are required when using Organization ID");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const payload: any = {
        latest_user_message: userMessage,
      };

      // Add optional fields if they exist
      if (threadId) payload.thread_id = threadId;
      if (agentId) payload.agent_id = agentId;
      if (organizationId) payload.organization_id = organizationId;
      if (knowledgeBases) {
        payload.knowledge_bases = knowledgeBases
          .split(",")
          .map((kb) => kb.trim())
          .filter((kb) => kb);
      }

      // First, store the conversation in Supabase
      const supabase = createClient();
      let conversationId = "";

      if (organizationId) {
        try {
          let conversationData;

          // Check if a conversation with this thread_id already exists
          if (threadId) {
            const { data: existingConversation, error: fetchError } =
              await supabase
                .from("conversations")
                .select()
                .eq("thread_id", threadId)
                .eq("organization_id", organizationId)
                .order("created_at", { ascending: false })
                .limit(1)
                .single();

            if (!fetchError && existingConversation) {
              conversationData = existingConversation;
              // console.log("Using existing conversation:", conversationData.id);
            }
          }

          // If no existing conversation found, create a new one
          if (!conversationData) {
            const { data: newConversation, error: conversationError } =
              await supabase
                .from("conversations")
                .insert({
                  thread_id: threadId || "new_thread",
                  status: "AI",
                  organization_id: organizationId,
                })
                .select()
                .single();

            if (conversationError) throw conversationError;
            conversationData = newConversation;
            // console.log("Created new conversation:", conversationData?.id);
          }

          if (conversationData) {
            conversationId = conversationData.id;

            // Store the user message
            await supabase.from("conversation_details").insert({
              conversation_id: conversationId,
              message: userMessage,
              sender_type: "user",
            });
          }
        } catch (error) {
          console.error("Error storing conversation in Supabase:", error);
          // Continue with the API call even if Supabase storage fails
        }
      }

      // Call the external API
      const response = await fetch(`${process.env.FAST_URL}/agent/graph`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "Cache-Control": "no-cache, no-store",
          Pragma: "no-cache",
        },
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.message ||
            `Error: ${response.status} ${response.statusText}`,
        );
      }

      const data: AgentTalkResponse = await response.json();
      setMessages(data.messages);
      setCurrentThreadId(data.thread_id);

      // Update thread ID field with the new thread ID if it was empty
      if (!threadId) {
        setThreadId(data.thread_id);

        // Update the thread_id in the conversation record if we created one
        if (conversationId && organizationId) {
          await supabase
            .from("conversations")
            .update({ thread_id: data.thread_id })
            .eq("id", conversationId);
        }
      }

      // Store the AI response in Supabase if we have a conversation ID
      if (conversationId && data.messages.length > 0) {
        try {
          // Get the last message (AI response)
          const aiMessage = data.messages[data.messages.length - 1];
          if (aiMessage.role === "ai") {
            await supabase.from("conversation_details").insert({
              conversation_id: conversationId,
              message: aiMessage.content,
              sender_type: "ai",
            });
          }
        } catch (error) {
          console.error("Error storing AI response in Supabase:", error);
        }
      }

      // Clear the message input
      setUserMessage("");
    } catch (err: any) {
      setError(err.message || "Failed to communicate with agent");
    } finally {
      setIsLoading(false);
    }
  };

  // Reset the conversation
  const resetConversation = () => {
    setMessages([]);
    setThreadId("");
    setCurrentThreadId("");
    setError("");
  };

  // Update fields when props change
  useEffect(() => {
    if (initialAgentId) {
      setAgentId(initialAgentId);
    }
    if (knowledgeBaseId) {
      setKnowledgeBases(knowledgeBaseId);
    }
    if (initialOrganizationId) {
      setOrganizationId(initialOrganizationId);
    }
  }, [initialAgentId, knowledgeBaseId, initialOrganizationId]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Left side: Configuration */}
      <div className="space-y-6">
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Agent Configuration</h3>

          <div className="space-y-2">
            <Label htmlFor="threadId">Thread ID</Label>
            <Input
              id="threadId"
              value={threadId}
              onChange={(e) => setThreadId(e.target.value)}
              placeholder="For continuing an existing conversation"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="agentId">Agent ID</Label>
            <Input
              id="agentId"
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              placeholder="Optional: ID of the agent to use"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="organizationId">Organization ID</Label>
            <Input
              id="organizationId"
              value={organizationId}
              onChange={(e) => setOrganizationId(e.target.value)}
              placeholder="Required for new conversations"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="knowledgeBases">Knowledge Base IDs</Label>
            <Input
              id="knowledgeBases"
              value={knowledgeBases}
              onChange={(e) => setKnowledgeBases(e.target.value)}
              placeholder="Comma-separated list of knowledge base IDs"
            />
          </div>
        </div>

        {currentThreadId && (
          <div className="p-4 bg-muted rounded-md">
            <p className="text-sm font-medium">Current Thread ID:</p>
            <p className="text-sm font-mono break-all">{currentThreadId}</p>
          </div>
        )}

        {error && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-md">
            <p className="text-sm">{error}</p>
          </div>
        )}

        <Button
          variant="outline"
          onClick={resetConversation}
          className="w-full"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Reset Conversation
        </Button>
      </div>

      {/* Right side: Chat */}
      <div className="flex flex-col h-[600px] border rounded-lg overflow-hidden">
        {/* Chat messages */}
        <div className="flex-1 p-4 space-y-4 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-muted-foreground">
              <p>Start a conversation with the agent</p>
            </div>
          ) : (
            messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] p-3 rounded-lg ${message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-6 h-6 rounded-full bg-background flex items-center justify-center text-xs">
                      {message.role === "user" ? "U" : "AI"}
                    </div>
                    <span className="text-xs font-medium">
                      {message.role === "user" ? "You" : "Agent"}
                    </span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">
                    {message.content}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input area */}
        <div className="border-t p-4">
          <div className="flex gap-2">
            <Textarea
              value={userMessage}
              onChange={(e) => setUserMessage(e.target.value)}
              placeholder="Type your message..."
              className="min-h-[60px] resize-none"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  talkToAgent();
                }
              }}
            />
            <Button onClick={talkToAgent} disabled={isLoading} className="px-3">
              {isLoading ? (
                <RefreshCw className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
