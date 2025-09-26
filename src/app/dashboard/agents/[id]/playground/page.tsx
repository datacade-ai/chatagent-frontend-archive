"use client";

import { useState, useEffect } from "react";
import { createClient } from "../../../../../../supabase/client";
import { toast } from "sonner";
import Loader from "@/components/styling/Loader";
import { motion } from "framer-motion";
import ChatWidget from "@/components/chat-widget/chat-widget";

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
            <ChatWidget
              chatbotId={agent.id}
              knowledgeBaseId={knowledgeBases[0]?.id}
              organizationId={userData?.organization_id}
              isPreview={true}
            />
          </motion.div>
        </div>
      </div>

    </div>
  );
} 