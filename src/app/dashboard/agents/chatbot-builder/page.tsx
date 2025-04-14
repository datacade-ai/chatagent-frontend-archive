"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/components/dashboard-layout";
import { redirect } from "next/navigation";
import { SubscriptionCheck } from "@/components/subscription-check";
import {
  MessageSquare,
  Database,
  Play,
  Code,
  Plus,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AgentForm from "./agent-form";
import KnowledgeBaseForm from "./knowledge-base-form";
import AgentTalkPlayground from "./agent-talk-playground";
import ChatWidgetEmbedCode from "@/components/chat-widget-embed-code";
import { createClient } from "../../../../../supabase/client";

export default function ChatbotBuilder() {
  // State to track selected agent and knowledge base IDs
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [selectedKnowledgeBaseId, setSelectedKnowledgeBaseId] =
    useState<string>("");
  const [activeTab, setActiveTab] = useState<string>("agent");
  const [organizationId, setOrganizationId] = useState<string>("");

  // Get organization ID on component mount
  useEffect(() => {
    const fetchOrganizationId = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const { data: userData } = await supabase
            .from("users")
            .select("organization_id")
            .eq("id", user.id)
            .single();

          if (userData?.organization_id) {
            setOrganizationId(userData.organization_id);
            // Store in localStorage for persistence
            localStorage.setItem("organizationId", userData.organization_id);
          }
        }
      } catch (error) {
        console.error("Error fetching organization ID:", error);
      }
    };

    fetchOrganizationId();
  }, []);

  // Handler for agent creation
  const handleAgentCreated = (agentId: string) => {
    setSelectedAgentId(agentId);
    // Automatically switch to playground tab when an agent is created
    setActiveTab("playground");
  };

  // Handler for knowledge base selection/upload
  const handleKnowledgeBaseSelected = (knowledgeBaseId: string) => {
    setSelectedKnowledgeBaseId(knowledgeBaseId);
  };

  return (
    <SubscriptionCheck bypassCheck={true}>
      <DashboardLayout>
        <div className="w-full">
          <div className="container mx-auto px-4 py-8 flex flex-col gap-8">
            {/* Header Section */}
            <header className="flex flex-col gap-4">
              <h1 className="text-3xl font-bold">Chatbot Builder</h1>
              <p className="text-muted-foreground">
                Customize and configure your AI chatbot
              </p>
            </header>

            {/* Chatbot Builder Tabs */}
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="agent" className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  <span>Agent Settings</span>
                </TabsTrigger>
                {/* <TabsTrigger
                  value="knowledge"
                  className="flex items-center gap-2"
                >
                  <Database className="h-4 w-4" />
                  <span>Knowledge Base</span>
                </TabsTrigger> */}
                <TabsTrigger
                  value="playground"
                  className="flex items-center gap-2"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Playground</span>
                </TabsTrigger>
                <TabsTrigger value="embed" className="flex items-center gap-2">
                  <Code className="h-4 w-4" />
                  <span>Embed</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="agent" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Create AI Agent</CardTitle>
                    <CardDescription>
                      Configure your AI agent with custom instructions and
                      knowledge base
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-8">
                      <AgentForm onAgentCreated={handleAgentCreated} />
                      <KnowledgeBaseForm
                        onKnowledgeBaseUploaded={handleKnowledgeBaseSelected}
                      />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* <TabsContent value="knowledge" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Knowledge Base</CardTitle>
                    <CardDescription>
                      Upload and manage knowledge bases to power your chatbot
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 gap-8">
                      <KnowledgeBaseForm
                        onKnowledgeBaseUploaded={handleKnowledgeBaseSelected}
                      />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent> */}

              <TabsContent value="playground" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Agent Talk Playground</CardTitle>
                    <CardDescription>
                      Test your agent by sending messages and viewing responses
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <AgentTalkPlayground
                      agentId={selectedAgentId}
                      knowledgeBaseId={selectedKnowledgeBaseId}
                    />
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="embed" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Get Embed Code</CardTitle>
                    <CardDescription>
                      Add your chatbot to your website or Shopify store
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {selectedAgentId ? (
                      <ChatWidgetEmbedCode
                        chatbotId={selectedAgentId}
                        knowledgeBaseId={selectedKnowledgeBaseId}
                        organizationId={
                          organizationId ||
                          localStorage.getItem("organizationId") ||
                          ""
                        }
                        title="Chat Support"
                        primaryColor="#2563eb"
                        secondaryColor="#f3f4f6"
                        position="bottom-right"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center py-8 text-center">
                        <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
                        <h3 className="text-lg font-medium">
                          No Agent Selected
                        </h3>
                        <p className="text-sm text-muted-foreground mt-2 max-w-md">
                          Please create or select an agent first to generate the
                          embed code. Go to the "Make Agent" tab to create a new
                          agent.
                        </p>
                        <Button
                          onClick={() => setActiveTab("agent")}
                          className="mt-4"
                        >
                          Create Agent
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </DashboardLayout>
    </SubscriptionCheck>
  );
}
