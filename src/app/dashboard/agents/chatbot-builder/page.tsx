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
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="agent" className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  <span>Agent Settings</span>
                </TabsTrigger>
                <TabsTrigger
                  value="playground"
                  className="flex items-center gap-2"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Playground</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="agent" className="mt-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Left Column - Agent Form */}
                  <Card className="h-fit">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <MessageSquare className="h-5 w-5" />
                        Create AI Agent
                      </CardTitle>
                      <CardDescription>
                        Configure your AI agent with custom instructions and knowledge base
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <AgentForm onAgentCreated={handleAgentCreated} />
                    </CardContent>
                  </Card>

                  {/* Right Column - Knowledge Base and Embed Code */}
                  <div className="space-y-8">
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Database className="h-5 w-5" />
                          Knowledge Base
                        </CardTitle>
                        <CardDescription>
                          Upload and manage knowledge bases to power your chatbot
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <KnowledgeBaseForm
                          onKnowledgeBaseUploaded={handleKnowledgeBaseSelected}
                        />
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                     
                        <CardTitle className="flex items-center gap-2">
                          <Code className="h-5 w-5" />
                          Get Embed Code
                        </CardTitle>
                        <CardDescription>
                        Copy the code below to embed your chatbot on your website.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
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
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="playground" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <MessageCircle className="h-5 w-5" />
                      Agent Talk Playground
                    </CardTitle>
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
            </Tabs>
          </div>
        </div>
      </DashboardLayout>
    </SubscriptionCheck>
  );
}
