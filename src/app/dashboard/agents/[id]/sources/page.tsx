"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../../../supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Plus, Trash2, AlertCircle, AlignLeft, FileText, Globe, FileArchive, FileSpreadsheet, FileCode, File } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import KnowledgeBaseForm from "../../chatbot-builder/knowledge-base-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

// Updated SourcesCard Component
const SourcesCard = ({ knowledgeBases }: { knowledgeBases: KnowledgeBase[] }) => {
  // Group sources by file type
  const groupedSources: Record<string, KnowledgeBase[]> = {};
  
  knowledgeBases.forEach(kb => {
    let fileType = 'Document';
    
    // Check if it's Text Knowledge Base
    if (kb.name === 'Text Knowledge Base') {
      fileType = 'Text';
    } 
    // Check if it's a URL
    else if (kb.name.startsWith('http') || kb.name.includes('https://example.invalid') || kb.name.includes('://')) {
      fileType = 'Website';
    } 
    // Otherwise, determine by file extension
    else {
      const extension = kb.name.split('.').pop()?.toLowerCase() || '';
      
      if (['pdf'].includes(extension)) fileType = 'PDF';
      if (['docx', 'doc'].includes(extension)) fileType = 'Word';
      if (['xlsx', 'xls', 'csv'].includes(extension)) fileType = 'Spreadsheet';
      if (['txt', 'md'].includes(extension)) fileType = 'Text';
    }
    
    if (!groupedSources[fileType]) {
      groupedSources[fileType] = [];
    }
    
    groupedSources[fileType].push(kb);
  });
  
  // Get appropriate icon for file type
  const getIconForType = (type: string) => {
    switch (type) {
      case 'Website':
        return <Globe className="h-5 w-5 mr-2" />;
      case 'PDF':
        return <FileText className="h-5 w-5 mr-2" />;
      case 'Word':
        return <FileText className="h-5 w-5 mr-2" />;
      case 'Spreadsheet':
        return <FileText className="h-5 w-5 mr-2" />;
      case 'Document':
        return <FileText className="h-5 w-5 mr-2" />;
      case 'Text':
        return <AlignLeft className="h-5 w-5 mr-2" />;
      default:
        return <FileText className="h-5 w-5 mr-2" />;
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-lg uppercase">SOURCES</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* List of sources grouped by type */}
        {Object.entries(groupedSources).map(([type, sources]) => (
          <div key={type} className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                {getIconForType(type)}
                <span>{type}</span>
              </div>
              <span>{sources.length} {sources.length === 1 ? 'file' : 'files'}</span>
            </div>
            
            {/* List actual files under each type */}
            {/* <div className="ml-7 space-y-0">
              {sources.map(source => (
                <div key={source.id} className="text-sm text-muted-foreground truncate">
                  {source.name}
                </div>
              ))}
            </div> */}
          </div>
        ))}
        
        {/* If there are no sources, show a message */}
        {Object.keys(groupedSources).length === 0 && (
          <div className="text-center text-muted-foreground py-4">
            No sources added yet
          </div>
        )}
      </CardContent>
      
      {/* Optional button for retraining - add if needed */}
      {/* <div className="p-4 pt-0">
        <Button className="w-full" variant="default">
          Retrain agent
        </Button>
      </div> */}
    </Card>
  );
};

// Add this function to get the appropriate file icon based on extension
const getFileIcon = (fileName: string) => {
  const extension = fileName.split('.').pop()?.toLowerCase() || '';
  
  switch(extension) {
    case 'pdf':
      return <FileText className="h-5 w-5 text-red-500" />;
    case 'docx':
    case 'doc':
      return <FileText className="h-5 w-5 text-blue-500" />;
    case 'xlsx':
    case 'xls':
    case 'csv':
      return <FileSpreadsheet className="h-5 w-5 text-green-500" />;
    case 'zip':
    case 'rar':
      return <FileArchive className="h-5 w-5 text-yellow-500" />;
    case 'js':
    case 'ts':
    case 'html':
    case 'css':
      return <FileCode className="h-5 w-5 text-purple-500" />;
    case 'txt':
    case 'md':
      return <AlignLeft className="h-5 w-5 text-gray-500" />;
    default:
      if (fileName === 'Text Knowledge Base') {
        return <AlignLeft className="h-5 w-5 text-indigo-500" />;
      } else if (fileName.startsWith('http') || fileName.includes('https://example.invalid') || fileName.includes('://')) {
        return <Globe className="h-5 w-5 text-sky-500" />;
      }
      return <File className="h-5 w-5 text-gray-500" />;
  }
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
      <Card className="overflow-hidden hover:shadow-md transition-shadow duration-300 border-gray-200">
        <div className="p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {getFileIcon(kb.name)}
            <div>
              <h3 className="font-medium text-base truncate max-w-[180px]">
                {kb.name}
              </h3>
              <p className="text-xs text-muted-foreground">
                Created: {new Date(kb.created_at).toLocaleDateString()}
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

        setCurrentKnowledgeBases(knowledgeBasesData.map((kb: any) => kb.knowledge_bases));
        console.log('currentKnowledgeBases',currentKnowledgeBases);
        console.log('knowledgeBasesData',knowledgeBasesData);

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
      // Set the ID of the knowledge base being deleted
      setDeletingKnowledgeBaseId(knowledgeBaseId);
      
      const supabase = createClient();
      console.log('knowledgeBaseId for remove', knowledgeBaseId);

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

      // After everything is done, reset the deleting state
      setDeletingKnowledgeBaseId(null);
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
        <h1 className="text-2xl font-bold">Knowledge Bases for {agent?.name}</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className={`${agent?.knowledge_bases && agent.knowledge_bases.length > 0 ? 'md:col-span-2' : 'md:col-span-3'}`}>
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
                  activeInputMethod={mapTabToInputMethod(activeTab)}
                  onInputMethodChange={handleInputMethodChange}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {agent?.knowledge_bases && agent.knowledge_bases.length > 0 && (
          <SourcesCard knowledgeBases={agent.knowledge_bases} />
        )}
      </div>

      <div className="flex-col">
        <div className="flex items-center justify-between mb-4">
          <h6 className="font-bold">Current Knowledge Bases for {agent?.name}</h6>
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