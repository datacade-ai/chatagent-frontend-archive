"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../../../supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Plus, Trash2, AlertCircle, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import KnowledgeBaseForm from "../../chatbot-builder/knowledge-base-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface KnowledgeBase {
  id: string;
  name: string;
  summary: string;
  created_at: string;
}

interface Agent {
  id: string;
  name: string;
  knowledge_bases: KnowledgeBase[];
}

export default function SourcesPage() {
  const params = useParams();
  const agentId = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // const [showKnowledgeBaseForm, setShowKnowledgeBaseForm] = useState(false);
  const [showKnowledgeBaseForm, setShowKnowledgeBaseForm] = useState(true);
  

  useEffect(() => {
    const fetchAgentAndKnowledgeBases = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const supabase = createClient();

        // Fetch agent details
        const { data: agentData, error: agentError } = await supabase
          .from("agents")
          .select("*")
          .eq("id", agentId)
          .single();

        if (agentError) throw agentError;

        // Fetch associated knowledge bases
        const { data: knowledgeBasesData, error: kbError } = await supabase
          .from("agents_knowledge_bases")
          .select(`
            knowledge_bases (
              id,
              name,
              summary,
              created_at
            )
          `)
          .eq("agent_id", agentId);

        if (kbError) throw kbError;

        setAgent({
          ...agentData,
          knowledge_bases: knowledgeBasesData.map((kb: any) => kb.knowledge_bases)
        });
      } catch (err) {
        console.error("Error fetching data:", err);
        setError("Failed to load agent and knowledge bases");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAgentAndKnowledgeBases();
  }, [agentId]);

  const handleKnowledgeBaseUploaded = async (knowledgeBaseId: string) => {
    try {
      const supabase = createClient();

      // Refresh the data
      const { data: knowledgeBasesData, error: kbError } = await supabase
        .from("agents_knowledge_bases")
        .select(`
          knowledge_bases (
            id,
            name,
            summary,
            created_at
          )
        `)
        .eq("agent_id", agentId);

      if (kbError) throw kbError;

      setAgent(prev => prev ? {
        ...prev,
        knowledge_bases: knowledgeBasesData.map((kb: any) => kb.knowledge_bases)
      } : null);
      setShowKnowledgeBaseForm(true);
    } catch (err) {
      console.error("Error refreshing knowledge bases:", err);
      setError("Failed to refresh knowledge bases");
    }
  };

  const handleRemoveKnowledgeBase = async (knowledgeBaseId: string) => {
    try {
      const supabase = createClient();

      // First remove the relationship from agents_knowledge_bases table
      const { error: relationError } = await supabase
        .from("agents_knowledge_bases")
        .delete()
        .eq("agent_id", agentId)
        .eq("knowledge_base_id", knowledgeBaseId);

      if (relationError) throw relationError;

      // Then delete the knowledge base itself
      const { error: kbError } = await supabase
        .from("knowledge_bases")
        .delete()
        .eq("id", knowledgeBaseId);

      if (kbError) throw kbError;

      // Call the delete API endpoint
      const response = await fetch(`/api/knowledge-base/delete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: knowledgeBaseId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete knowledge base');
      }

      // Refresh the data
      const { data: knowledgeBasesData, error: refreshError } = await supabase
        .from("agents_knowledge_bases")
        .select(`
          knowledge_bases (
            id,
            name,
            summary,
            created_at
          )
        `)
        .eq("agent_id", agentId);

      if (refreshError) throw refreshError;

      setAgent(prev => prev ? {
        ...prev,
        knowledge_bases: knowledgeBasesData.map((kb: any) => kb.knowledge_bases)
      } : null);
    } catch (err) {
      console.error("Error removing knowledge base:", err);
      setError("Failed to remove knowledge base");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" className="m-4">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Knowledge Bases for {agent?.name}</h1>
        {/* <Button 
          onClick={() => setShowKnowledgeBaseForm(!showKnowledgeBaseForm)}
          variant={showKnowledgeBaseForm ? "outline" : "default"}
        >
          {showKnowledgeBaseForm ? (
            <>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 mr-2" />
              Add Knowledge Base
            </>
          )}
        </Button> */}
      </div>

      <AnimatePresence>
        {showKnowledgeBaseForm && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-card rounded-lg border p-6"
          >
            <KnowledgeBaseForm
              onKnowledgeBaseUploaded={handleKnowledgeBaseUploaded}
              savedState={null}
              onStateChange={() => {}}
              isSourcesPage={true}
              agentId={agentId}
            />
          </motion.div>
        )}
      </AnimatePresence>
<div className="flex-col">
      <div className="flex items-center justify-between mb-4">
        <h6 className=" font-bold">Current Knowledge Bases for {agent?.name}</h6>
       
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence>
          {agent?.knowledge_bases.map((kb) => (
            <motion.div
              key={kb.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    {kb.name}
                  </CardTitle>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveKnowledgeBase(kb.id)}
                          className="h-8 w-8 p-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Remove knowledge base</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground line-clamp-3">
                    {kb.summary}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Created: {new Date(kb.created_at).toLocaleDateString()}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      </div>
    </div>
  );
}