"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../../../supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Trash2, AlertCircle, Globe} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import KnowledgeBaseForm from "../../chatbot-builder/knowledge-base-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { FileIcon, defaultStyles } from 'react-file-icon';

interface KnowledgeBase {
  id: string;
  name: string;
  summary: string;
  created_at: string;
  file_size?: number;
  file_type?: string;
}

interface Agent {
  id: string;
  name: string;
  knowledge_bases: KnowledgeBase[];
}

// Add this function to get the appropriate file icon based on extension
const getFileIcon = (fileName: string) => {
  // Check if it's a website PDF (starts with https_ or http and ends with .pdf)
  if ((fileName.startsWith('https_') || fileName.startsWith('http')) && 
      fileName.toLowerCase().endsWith('.pdf')) {
    return (
      <div className="h-6 w-6 text-blue-500">
        <Globe className="h-6 w-6" />
      </div>
    );
  }
  
  // Default behavior for other files - show icon based on extension
  const extension = fileName.split('.').pop()?.toLowerCase() || '';
  
  return (
    <div className="h-6 w-6">
      <FileIcon 
        extension={extension} 
        {...defaultStyles[extension as keyof typeof defaultStyles]} 
      />      
    </div>
  );
};

// Add this function somewhere before your component
const formatRelativeTime = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - date.getTime());
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
  // Check if it's today
  if (date.toDateString() === now.toDateString()) {
    return 'Today';
  }
  
  // Check if it's yesterday
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday';
  }
  
  // Less than a week
  if (diffDays < 7) {
    return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
  }
  
  // Less than a month
  if (diffDays < 30) {
    const diffWeeks = Math.floor(diffDays / 7);
    return `${diffWeeks} week${diffWeeks !== 1 ? 's' : ''} ago`;
  }
  
  // Less than a year
  if (diffDays < 365) {
    const diffMonths = Math.floor(diffDays / 30);
    return `${diffMonths} month${diffMonths !== 1 ? 's' : ''} ago`;
  }
  
  // More than a year
  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears} year${diffYears !== 1 ? 's' : ''} ago`;
};

// Now, update the card component across all tabs
const KnowledgeBaseCard = ({ kb, onRemove, deletingId }: { kb: KnowledgeBase, onRemove: (id: string) => void, deletingId: string | null }) => {
  const isDeleting = deletingId === kb.id;
  
  return (
    <motion.div
      key={kb.id}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
    >
      <Card className="overflow-hidden shadow-none hover:shadow-md transition-shadow duration-300 border-gray-200">
        <div className="p-5 flex items-center justify-between">
          <div className="flex justify-center items-center gap-3">
            {getFileIcon(kb.name)} 
            
            <div>
              <h3 className="font-medium text-base truncate max-w-[180px]">
                {kb.name}
              </h3>
              <p className="text-xs text-muted-foreground">
                Created: {formatRelativeTime(kb.created_at)}
              </p>
            </div>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onRemove(kb.id)}
                  className="h-8 w-8 rounded-full hover:bg-red-50 hover:text-red-500 transition-colors"
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{isDeleting ? "Deleting..." : "Remove knowledge base"}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </Card>
    </motion.div>
  );
};

export default function SourcesPage() {
  const params = useParams();
  const agentId = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showKnowledgeBaseForm, setShowKnowledgeBaseForm] = useState(true);
  const [currentKnowledgeBases, setCurrentKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [deletingKnowledgeBaseId, setDeletingKnowledgeBaseId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [dataDeleted, setDataDeleted] = useState(false);
  const [refetchCounter, setRefetchCounter] = useState(0);
  const [refetchSourcesFromPage, setRefetchSourcesFromPage] = useState(false);
  // Function to map between form input types and tab values
  const mapInputMethodToTab = (method: string) => {
    switch(method) {
      case "files": return "files";
      case "text": return "text";
      case "website": return "url";
      default: return "all";
    }
  };
  
  // Function to map tab values to form input types
  const mapTabToInputMethod = (tab: string) => {
    switch(tab) {
      case "files": return "files";
      case "text": return "text";
      case "url": return "website";
      default: return "files";
    }
  };

  const handleUploadSuccess = () => {
    console.log('handleUploadSuccess');
    setRefetchSourcesFromPage(!refetchSourcesFromPage);
  }

  const fetchAgentAndKnowledgeBases = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      console.log('User: ', await supabase.auth.getUser());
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

      setCurrentKnowledgeBases(knowledgeBasesData.map((kb: any) => kb.knowledge_bases));
      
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

  useEffect(() => {
    console.log('refetchCounter -->', refetchCounter);
    fetchAgentAndKnowledgeBases();
  }, [agentId, dataDeleted, refetchCounter, refetchSourcesFromPage]);

 

  const handleKnowledgeBaseUploaded = async (knowledgeBaseId: string) => {
    console.log('knowledgeBaseUpload');
    try {
      const supabase = createClient();
      console.log('User: ', await supabase.auth.getUser());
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
      setRefetchCounter(prev => prev + 1);
    } catch (err) {
      console.error("Error refreshing knowledge bases:", err);
      setError("Failed to refresh knowledge bases");
    }
  };

  const handleRemoveKnowledgeBase = async (knowledgeBaseId: string) => {
    try {
      // Set the ID of the knowledge base being deleted
      setDeletingKnowledgeBaseId(knowledgeBaseId);
      
      const supabase = createClient();
      console.log('User: ', await supabase.auth.getUser());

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
      const response = await fetch(`/api/knowledge-base/protected/delete`, {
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

      // After everything is done, reset the deleting state
      setDeletingKnowledgeBaseId(null);
      setRefetchSourcesFromPage(!refetchSourcesFromPage);
      // setDataDeleted(!dataDeleted);

    } catch (err) {
      console.error("Error removing knowledge base:", err);
      setError("Failed to remove knowledge base");
      // Make sure to reset the deleting state on error too
      setDeletingKnowledgeBaseId(null);
    }
  };

  // Add this handler for when the form input method changes
  const handleInputMethodChange = (method: string) => {
    // Only change tab if not "all"
    if (method !== "all") {
      setActiveTab(mapInputMethodToTab(method));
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
        <h1 className="text-2xl font-bold">Knowledge Bases </h1>
      </div>

      {/* Update the grid to use 2 columns and fix col spans */}
      <div className="w-full">
        <div className="w-full">
          <AnimatePresence>
            {showKnowledgeBaseForm && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-card rounded-lg border p-6"
              >
                <KnowledgeBaseForm
                  onUploadSuccess={handleUploadSuccess}
                  onKnowledgeBaseUploaded={handleKnowledgeBaseUploaded}
                  savedState={null}
                  onStateChange={() => {}}
                  isSourcesPage={true}
                  agentId={agentId}
                  activeInputMethod={mapTabToInputMethod(activeTab)}
                  onInputMethodChange={handleInputMethodChange}
                  currentKnowledgeBaseData={currentKnowledgeBases}
                  refetchSources={refetchSourcesFromPage}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
      
      </div>

      <div className="flex-col">
        <div className="flex items-center justify-between mb-4">
          <h6 className="font-bold">Current Knowledge Bases for <span className="text-primary">{agent?.name}</span></h6>
        </div>
        
        <Tabs 
          value={activeTab} 
          onValueChange={setActiveTab} 
          className="w-full"
        >
          {/* <TabsList className="mb-4">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="files">Files</TabsTrigger>
            <TabsTrigger value="text">Text</TabsTrigger>
            <TabsTrigger value="url">URL</TabsTrigger>
          </TabsList> */}
          
          <TabsContent value="all" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence>
                {agent?.knowledge_bases.map((kb) => (
                  <KnowledgeBaseCard 
                    key={kb.id} 
                    kb={kb} 
                    onRemove={handleRemoveKnowledgeBase}
                    deletingId={deletingKnowledgeBaseId}
                  />
                ))}
              </AnimatePresence>
            </div>
          </TabsContent>
          
          <TabsContent value="files" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence>
                {agent?.knowledge_bases
                  .filter(kb => {
                    const extension = kb.name.split('.').pop()?.toLowerCase() || '';
                    return extension && ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'csv', 'txt', 'md'].includes(extension);
                  })
                  .map((kb) => (
                    <KnowledgeBaseCard 
                      key={kb.id} 
                      kb={kb} 
                      onRemove={handleRemoveKnowledgeBase}
                      deletingId={deletingKnowledgeBaseId}
                    />
                  ))}
              </AnimatePresence>
            </div>
          </TabsContent>
          
          <TabsContent value="text" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence>
                {agent?.knowledge_bases
                  .filter(kb => kb.name === 'Text Knowledge Base')
                  .map((kb) => (
                    <KnowledgeBaseCard 
                      
                      key={kb.id} 
                      kb={kb} 
                      onRemove={handleRemoveKnowledgeBase}
                      deletingId={deletingKnowledgeBaseId}
                    />
                  ))}
              </AnimatePresence>
            </div>
          </TabsContent>
          
          <TabsContent value="url" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence>
                {agent?.knowledge_bases
                  .filter(kb => kb.name.startsWith('http') || kb.name.includes('https://example.invalid') || kb.name.includes('://'))
                  .map((kb) => (
                    <KnowledgeBaseCard 
                      key={kb.id} 
                      kb={kb} 
                      onRemove={handleRemoveKnowledgeBase}
                      deletingId={deletingKnowledgeBaseId}
                    />
                  ))}
              </AnimatePresence>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}