"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "../../../../../../supabase/client";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import AgentTalkPlayground from "../../chatbot-builder/agent-talk-playground";
import ChatWidgetPreview from "@/components/widget-page/ChatWidgetPreview";
import { WidgetDetailsRepository } from "@/client-side-logic/models/widgetDetails.repository";

interface Agent {
  id: string;
  name: string;
  description: string;
  created_at: string;
  user_id: string;
  welcome_message: string;
  organization_id: string;
}

interface KnowledgeBase {
  id: string;
  name: string;
}

interface UserData {
  organization_id: string;
}

export default function PlaygroundPage({ params }: { params: { id: string } }) {
  const [agent, setAgent] = useState<Agent | null>(null);
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userData, setUserData] = useState<UserData | null>(null);
  const router = useRouter();

  // for the widget preview
  const [widgetStyle, setWidgetStyle] = useState({
    darkMode: false,
    primaryColor: "#2563eb",
    secondaryColor: "#000000",
    borderRadius: "0.5rem",
    fontFamily: "Inter, sans-serif",
    chatWidth: "450px",
    chatHeight: "650px",
    headerText: "Chat Support",
    bubbleStyle: "modern",
    avatarEnabled: true,
    position: "bottom-right" as "bottom-right" | "bottom-left",
    logoOption: "message-square" as "message-square" | "message-circle" | "messages-square" | "headset"
  });

  const fetchWidgetDetails = async (showToast = false) => {
    try {
      const widgetDetailsRepository = new WidgetDetailsRepository();
      const widgetDetails = await widgetDetailsRepository.getWidgetDetailsByAgentId(params.id as string);
      
      if (widgetDetails && widgetDetails.length > 0) {
        const uiConfig = widgetDetails[0].ui_config as any;
        setWidgetStyle(uiConfig);
        console.log('widgetStyle fetched:::', uiConfig);
        if (showToast) {
          toast.success('Widget settings refreshed!');
        }
      } else {
        console.log('No widget details found, using default styles');
        if (showToast) {
          toast.info('No custom widget settings found');
        }
      }
    } catch (error) {
      console.error('Error fetching widget details:', error);
      if (showToast) {
        toast.error('Failed to refresh widget settings');
      }
    }
  };

  const fetchData = async () => {
    try {
      const supabase = createClient();

      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setIsLoading(false);
        return;
      }

      // Get user's organization ID
      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("organization_id")
        .eq("id", user.id)
        .single();

      if (userError) throw userError;
      setUserData(userData);

      // Fetch agent details
      const { data: agentData, error: agentError } = await supabase
        .from("agents")
        .select("*")
        .eq("id", params.id)
        .eq("user_id", user.id)
        .single();

      if (agentError) throw agentError;

      // Fetch associated knowledge bases
      const { data: kbData, error: kbError } = await supabase
        .from("knowledge_bases")
        .select(`
          id,
          name
        `)
        .eq("agent_id", params.id);

      if (kbError) throw kbError;

      setAgent(agentData);
      // Extract and flatten knowledge bases from the nested structure
      const formattedKBs = kbData
        .filter(kb => kb !== null)
        .flat();
      setKnowledgeBases(formattedKBs);

    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load playground data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Fetch initial data
    fetchData();
    
    // Fetch widget details once
    fetchWidgetDetails(false);
  }, [params.id]);

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="max-w-5xl mx-auto p-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="flex-1 overflow-auto">
        <div className="max-w-5xl mx-auto p-6">
          <div className="text-center py-8">
            <h2 className="text-lg font-semibold">Agent not found</h2>
            <p className="text-muted-foreground mt-2">
              The agent you're looking for doesn't exist or you don't have access to it.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-5xl mx-auto space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* <Button
              variant="ghost"
              size="icon"
              onClick={() => router.back()}
              className="rounded-full hover:bg-gray-100"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button> */}
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                {agent.name} - Playground
              </h1>
              <p className="text-muted-foreground">
                Test your agent's responses in real-time
              </p>
            </div>
          </div>

        </div>

            {/* <AgentTalkPlayground
              agentId={agent.id}
              knowledgeBaseId={knowledgeBases[0]?.id}
              organizationId={userData?.organization_id}
            /> */}
        <div className="h-fit">
            <ChatWidgetPreview
              widgetStyle={widgetStyle}
              calendlyConfig={{
                enabled: false,
                username: "",
                eventType: ""
              }}
              logoOption="message-square"
              agentId={agent.id}
              knowledgeBaseId={knowledgeBases[0]?.id}
              organizationId={userData?.organization_id}
            />
        </div>
      </div>
      
    </div>
  );
} 