"use client";
import GoogleCalendarIntegration from "./integrations";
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
  ChevronRight,
  ChevronLeft,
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
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type BuilderStep = "knowledge" | "agent" | "integrations" | "playground";

export default function ChatbotBuilder() {
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [selectedKnowledgeBaseId, setSelectedKnowledgeBaseId] = useState<string>("");
  const [currentStep, setCurrentStep] = useState<BuilderStep>("knowledge");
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
    setCurrentStep("integrations");
  };

  // Handler for knowledge base selection/upload
  const handleKnowledgeBaseSelected = (knowledgeBaseId: string) => {
    setSelectedKnowledgeBaseId(knowledgeBaseId);
    setCurrentStep("agent");
  };

  const handleBack = () => {
    if (currentStep === "agent") {
      setCurrentStep("knowledge");
    } else if (currentStep === "playground") {
      setCurrentStep("agent");
    }
  };

  const handleStepChange = (step: BuilderStep) => {
    // Only allow going to next steps if previous steps are completed
    if (step === "agent" && !selectedKnowledgeBaseId) return;
    if (step === "integrations" && !selectedAgentId) return;
    if (step === "playground" && !selectedAgentId) return;
    setCurrentStep(step);
  };

  const getProgress = () => {
    const steps: BuilderStep[] = ["knowledge", "agent", "integrations", "playground"];
    const currentIndex = steps.indexOf(currentStep);
    return ((currentIndex + 1) / steps.length) * 100;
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
                Build your AI chatbot step by step
              </p>
            </header>

            {/* Horizontal Navigation */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                {["knowledge", "agent", "integrations", "playground"].map((step, index) => (
                  <div key={step} className="flex items-center">
                    <Button
                      variant="ghost"
                      onClick={() => handleStepChange(step as BuilderStep)}
                      className={cn(
                        "flex items-center gap-2",
                        currentStep === step ? "text-primary" : "text-muted-foreground",
                        (step === "agent" && !selectedKnowledgeBaseId) ||
                        (step === "integrations" && !selectedAgentId) ||
                        (step === "playground" && !selectedAgentId)
                          ? "opacity-50 cursor-not-allowed"
                          : "cursor-pointer"
                      )}
                      disabled={
                        (step === "agent" && !selectedKnowledgeBaseId) ||
                        (step === "integrations" && !selectedAgentId) ||
                        (step === "playground" && !selectedAgentId)
                      }
                    >
                      {index + 1}.{" "}
                      {step === "knowledge"
                        ? "Knowledge Base"
                        : step === "agent"
                        ? "Instructions"
                        : step === "integrations"
                        ? "Integrations"
                        : "Playground"}
                    </Button>
                    {index < 3 && (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <Progress value={getProgress()} className="h-2" />

            <div className="flex flex-col gap-6">
              {currentStep === "knowledge" && (
                <Card className="overflow-hidden border-2">
                  <CardHeader className="border-b bg-muted/20 space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      <Database className="h-5 w-5 text-primary" />
                      Step 1: Knowledge Base
                    </CardTitle>
                    <CardDescription>
                      Upload and manage your knowledge base first
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    <KnowledgeBaseForm
                      onKnowledgeBaseUploaded={handleKnowledgeBaseSelected}
                    />
                  </CardContent>
                </Card>
              )}

              {currentStep === "agent" && (
                <Card className="overflow-hidden border-2">
                  <CardHeader className="border-b bg-muted/20 space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      <MessageSquare className="h-5 w-5 text-primary" />
                      Step 2: Instructions
                    </CardTitle>
                    <CardDescription>
                      Configure your AI agent with custom instructions
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    <AgentForm 
                      onAgentCreated={handleAgentCreated}
                      initialKnowledgeBaseId={selectedKnowledgeBaseId}
                    />
                  </CardContent>
                </Card>
              )}

              {currentStep === "integrations" && (
                <Card className="overflow-hidden border-2">
                  <CardHeader className="border-b bg-muted/20 space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      <Code className="h-5 w-5 text-primary" />
                      Step 3: Integrations
                    </CardTitle>
                    <CardDescription>
                      Connect your agent with external services (Optional)
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    <GoogleCalendarIntegration agentId={selectedAgentId} />
                  </CardContent>
                </Card>
              )}

              {currentStep === "playground" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card className="overflow-hidden border-2">
                    <CardHeader className="border-b bg-muted/20 space-y-1">
                      <CardTitle className="flex items-center gap-2">
                        <MessageCircle className="h-5 w-5 text-primary" />
                        Step 4: Playground
                      </CardTitle>
                      <CardDescription>
                        Test your agent by sending messages and viewing responses
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                      <AgentTalkPlayground
                        agentId={selectedAgentId}
                        knowledgeBaseId={selectedKnowledgeBaseId}
                      />
                    </CardContent>
                  </Card>

                  <Card className="overflow-hidden border-2">
                    <CardHeader className="border-b bg-muted/20 space-y-1">
                      <CardTitle className="flex items-center gap-2">
                        <Code className="h-5 w-5 text-primary" />
                        Embed Code
                      </CardTitle>
                      <CardDescription>
                        Add this code to your website to embed the chatbot
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                      <ChatWidgetEmbedCode
                        chatbotId={selectedAgentId}
                        knowledgeBaseId={selectedKnowledgeBaseId}
                        organizationId={organizationId}
                      />
                    </CardContent>
                  </Card>
                </div>
              )}

              <div className="flex justify-between">
                <Button
                  variant="outline"
                  onClick={handleBack}
                  className={`flex items-center gap-1 ${
                    currentStep === "knowledge" ? "invisible" : ""
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    </SubscriptionCheck>
  );
}
