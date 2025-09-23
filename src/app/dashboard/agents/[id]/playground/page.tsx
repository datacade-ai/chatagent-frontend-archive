"use client";

import { useState, useEffect } from "react";
import { createClient } from "../../../../../../supabase/client";
import { toast } from "sonner";
import ChatWidgetPreview from "@/components/widget-page/ChatWidgetPreview";
import { WidgetDetailsRepository } from "@/client-side-logic/models/widgetDetails.repository";
import Loader from "@/components/styling/Loader";
import { motion } from "framer-motion";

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

  // for the widget preview
  const [widgetStyle, setWidgetStyle] = useState({
   

    darkMode: false,
  primaryColor: "#f3f4f6",
  secondaryColor: "#ffffff",
  chatAreaColor: "#ffffff",
  widgetBottomColor: "#ffffff",
  sendButtonColor: "#deddda",
  mediaClipColor: "#deddda",
  borderRadius: "0.5rem",
  fontFamily: "Inter, sans-serif",
  chatWidth: "450px",
  chatHeight: "650px",
  headerText: "Chat Support",
  widgetTextColor: "#000000",
  headerTextColor: "#000000",
  iconColor: "#000000",
  bubbleStyle: "modern",
  avatarEnabled: true,
  position: "right" as "right" | "left",
  logoOption: "message-square" as "message-square" | "message-circle" | "messages-square" | "headset",
  chatBottom: "20px"  ,
  chatLeftRight: "20px",
  bubbleSize: "50px",
  enableWidget: true,
  headerTextSize: "18px",
  headerTextFontWeight: "600",
  headerHeight: "60px",
  logoSize: "24px",
  websiteUrl: "",
  faviconUrl: "",
  // Responsive positioning options
  mobilePosition  : "REDACTED" as "right" | "left",
  mobileChatBottom: "REDACTED",
  mobileChatLeftRight: "REDACTED",
  tabletPosition: "right" as "right" | "left",
  tabletChatBottom: "20px",
  tabletChatLeftRight: "20px",
  userBubbleColor: "#ffffff",
  assistantBubbleColor: "#ffffff",
  userBubbleTextColor: "#000000",
  assistantBubbleTextColor: "#000000",
 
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
        // .eq("user_id", user.id)
        .eq("organization_id", user.user_metadata.organization_id)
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


  if (!agent) {
   
      return (
        <Loader title="Loading Playground" subtitle="Please wait while we fetch your data..." />
      );
    
  }

  return (
    <div className="flex-1 overflow-auto h-full">
      <div className="max-w-5xl mx-auto space-y-6 p-6 h-full flex items-center justify-center">
        <div className="h-fit">
          <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          >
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
              </motion.div>
        </div>
      </div>
      
    </div>
  );
} 