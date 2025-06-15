"use client";
import { useState, useEffect } from "react";
import DashboardLayout from "@/components/dashboard-layout";
import { SubscriptionCheck } from "@/utils/subscription-check";
import dynamic from 'next/dynamic';
import {
  MessageSquare,
  Database,
  ChevronLeft,
  ArrowLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "../../../../../supabase/client";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
type BuilderStep = "agent" | "knowledge" | "playground" | "integrations";
import { FileIcon, defaultStyles } from "react-file-icon";
import { AnimatePresence, motion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2, Trash2, Globe } from "lucide-react";

interface KnowledgeBase {
  id: string;
  name: string;
  created_at: string;
  file_size?: number;
  file_type?: string;
}

// Dynamically import components that use browser APIs
const AgentForm = dynamic(() => import('./agent-form'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center p-8">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  ),
});

const KnowledgeBaseForm = dynamic(() => import('./knowledge-base-form'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center p-8">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  ),
});

// Add this function to get the appropriate file icon based on extension
const getFileIcon = (fileName: string) => {
  if ((fileName.includes('http_') || fileName.includes('https_')) && fileName.includes('.html')) {
    return (
      <div className="h-6 w-6 text-blue-500">
        <Globe className="h-6 w-6" />
      </div>
    );
  }
  if (fileName.includes('.docx') || fileName.includes('.doc')) {
    return (
      <div className="h-6 w-6 text-blue-500">
        <FileIcon extension="docx" {...defaultStyles.docx} />
      </div>
    );
  }
  if (fileName.includes('.xlsx') || fileName.includes('.xls')) {
    return (
      <div className="h-6 w-6 text-blue-500">
        <FileIcon extension="xlsx" {...defaultStyles.xlsx} />
      </div>
    );
  }
  if (fileName.includes('.pptx') || fileName.includes('.ppt')) {
    return (
      <div className="h-6 w-6 text-blue-500">
        <FileIcon extension="pptx" {...defaultStyles.pptx} />
      </div>
    );
  }
  if (fileName.includes('.csv')) {
    return (
      <div className="h-6 w-6 text-blue-500">
        <FileIcon extension="csv" {...defaultStyles.csv} />
      </div>
    );
  }
  if (fileName.includes('.txt')) {
    return (
      <div className="h-6 w-6 text-blue-500">
        <FileIcon extension="txt" {...defaultStyles.txt} />
      </div>
    );
  }
  if (fileName.includes('.pdf')) {
    return (
      <div className="h-6 w-6 text-blue-500">
        <FileIcon extension="pdf" {...defaultStyles.pdf} />
      </div>
    );
  }
  
  // Check if it's a website PDF (starts with https_ or http and ends with .pdf)
  if ((fileName.startsWith('https_') || fileName.startsWith('http')) && 
      fileName.toLowerCase().endsWith('.html')) {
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

export default function ChatbotBuilder() {
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [selectedKnowledgeBaseId, setSelectedKnowledgeBaseId] = useState<string>("");
  const [currentStep, setCurrentStep] = useState<BuilderStep>("agent");
  const [organizationId, setOrganizationId] = useState<string>("");
  const [refetchSourcesCreateAgent, setRefetchSourcesCreateAgent] = useState<boolean>(false);
  const [deletingKnowledgeBaseId, setDeletingKnowledgeBaseId] = useState<string | null>(null);
  // Add state for knowledge base form
  const [knowledgeBaseState, setKnowledgeBaseState] = useState<{
    success: string;
    id: string;
    uploadedContent: { type: string; content: string[] } | null;
    stats: { files: number; urls: number; text: number };
  } | null>(null);

  // Add state for agent form
  const [agentState, setAgentState] = useState<{
    success: boolean;
    agent: {
      id: string;
      name: string;
      mainPrompt: string;
      knowledgeBaseId?: string;
    } | null;
  } | null>(null);

  const [knowledgeBasesData, setKnowledgeBasesData] = useState<KnowledgeBase[]>([]);
  const [refetchSources, setRefetchSources] = useState<boolean>(false);
  const [showCreateAgentNotification, setShowCreateAgentNotification] = useState(false);
  const [refetchSourcesFromPage, setRefetchSourcesFromPage] = useState<boolean>(false);

  // Add a state to track if we're on the client
  const [isClient, setIsClient] = useState(false);

  // Set isClient to true when component mounts
  useEffect(() => {
    setIsClient(true);
  }, []);

  const handleUploadSuccess = () => {
    setRefetchSourcesFromPage(!refetchSourcesFromPage);
  }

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

  useEffect(() => {
    if(currentStep !== "knowledge" && selectedAgentId !== null) {
      return;
    }
    
    const fetchAgentKnowledgeBases = async () => {
      const supabase = createClient();
      const { data: knowledgeBasesData, error: kbError } = await supabase
          .from("knowledge_bases")
          .select(`
            id,
            name,
            created_at
          `)
          .eq("agent_id", selectedAgentId);

        if (kbError) throw kbError;
        console.log('agentId -->', selectedAgentId);
        
        setKnowledgeBasesData(knowledgeBasesData);


        if (kbError) throw kbError;
    };
    fetchAgentKnowledgeBases();
  }, [currentStep, refetchSourcesCreateAgent, refetchSourcesFromPage]);

  useEffect(() => {
    console.log('knowledgeBasesData -->', knowledgeBasesData);
  }, [knowledgeBasesData]);

  const handleRemoveKnowledgeBase = async (knowledgeBaseId: string) => {
    try {
      // Set the ID of the knowledge base being deleted
      setDeletingKnowledgeBaseId(knowledgeBaseId);
      
      const supabase = createClient();
      console.log('knowledgeBaseId for remove', knowledgeBaseId);
  
      // First remove the relationship from knowledge_bases table
      const { error: relationError } = await supabase
        .from("knowledge_bases")
        .delete()
        .eq("agent_id", selectedAgentId)
        .eq("id", knowledgeBaseId);
  
      if (relationError) throw relationError;
  
      // Then delete the knowledge base itself
      const { error: kbError } = await supabase
        .from("knowledge_bases")
        .delete()
        .eq("id", knowledgeBaseId);
  
      if (kbError) throw kbError;
  
      // Call the delete API endpoint
      const response = await fetch(`/api/knowledge-base/protecteddelete`, {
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
        .from("knowledge_bases")
        .select(`
            id,
            name,
            created_at
          `)
        .eq("agent_id", selectedAgentId);
  
      if (refreshError) throw refreshError;
  
      
  
      // After everything is done, reset the deleting state
      setDeletingKnowledgeBaseId(null);
      setRefetchSources(!refetchSources);
      // setDataDeleted(!dataDeleted);
  
    } catch (err) {
      console.error("Error removing knowledge base:", err);
      // Make sure to reset the deleting state on error too
      setDeletingKnowledgeBaseId(null);
    }
  };

  // Handler for agent creation
  const handleAgentCreated = (agentId: string) => {
    setSelectedAgentId(agentId);
    setCurrentStep("knowledge");
  };

  // Handler for knowledge base selection/upload
  const handleKnowledgeBaseSelected = (knowledgeBaseId: string) => {
    // setSelectedKnowledgeBaseId(knowledgeBaseId);
    // setCurrentStep("playground");
    console.log('knowledgeBaseId -->', knowledgeBaseId);
  };

  const handleKnowledgeBaseStateChange = (newState: typeof knowledgeBaseState) => {
    setKnowledgeBaseState(newState);
  };

  const handleAgentStateChange = (newState: typeof agentState) => {
    setAgentState(newState);
  };

  const handleBack = () => {
    if (currentStep === "knowledge") {
      setCurrentStep("agent");
    } else if (currentStep === "playground") {
      setCurrentStep("knowledge");
    }
  };

  const handleNext = () => {
    if (currentStep === "agent") {
      if (!selectedAgentId) {
        setShowCreateAgentNotification(true);
        return;
      }
      setCurrentStep("knowledge");
    } else if (currentStep === "knowledge") {
      setCurrentStep("playground");
    }
  };

  const handleStepChange = (step: BuilderStep) => {
    // Only allow navigation to other steps if we have an agent or if going to the agent step
    if (step !== "agent" && !selectedAgentId) {
      setShowCreateAgentNotification(true);
      return;
    }
    setCurrentStep(step);
  };

  const router = useRouter();

  // Modify the navigation to use router only on client side
  const handleNavigation = (path: string) => {
    if (isClient) {
      router.push(path);
    }
  };

  return (
    <SubscriptionCheck bypassCheck={true}>
      {/* <DashboardNavbar /> */}
      <DashboardLayout>
        
        <div className="max-w-6xl mx-auto space-y-6 p-6" >
        <div className="flex items-center justify-between" >
          <div className="container mx-auto flex flex-col gap-8" >
            {/* Header Section */}
            <header className="flex justify-between items-center w-full" >
              <div className="flex flex-col gap-4">
              <h1 className="text-3xl font-bold">Chatbot Builder</h1>
              <p className="text-muted-foreground">
                Build your AI chatbot step by step
              </p>
              </div>
              <Button variant="outline" onClick={() => handleNavigation("/dashboard/agents")}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Agents
              </Button>
            </header>

            {/* Steps Navigation */}
            <nav>
              <div className="flex items-center justify-evenly border-b" >
                {["agent", "knowledge"].map((step) => {
                  const isActive = currentStep === step;
                  
                  return (
                    <button
                      key={step}
                      onClick={() => handleStepChange(step as BuilderStep)}
                      className={cn(
                        "px-6 py-2 -mb-[2px] transition-all relative",
                        isActive && "text-primary border-b-2 border-primary font-medium",
                        !isActive && "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {step === "agent"
                        ? "Instructions"
                        : step === "knowledge"
                        ? "Knowledge Base"
                        : step === "playground"
                        ? "Playground"
                        : "Integrations"}
                    </button>
                  );
                })}
              </div>
            </nav>
            <div className={`flex items-center gap-4 ${currentStep === "agent" ? "justify-center" : "justify-between "}`} >
            <Button
                  variant="outline"
                  onClick={handleBack}
                  className={`flex items-center gap-1 rounded-full ${
                    currentStep === "agent" ? "hidden" : ""
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" />
                  
            </Button>
            <div className="flex flex-col gap-6">

            
              {currentStep === "agent" && (
                <Card className="overflow-hidden shadow-sm">
                  {/* <CardHeader className="border-b bg-muted/20 space-y-1"> */}
                  <CardHeader className="border-b bg-muted/20 space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      <MessageSquare className="h-5 w-5 text-primary" />
                      Step 1: Instructions
                    </CardTitle>
                    <CardDescription>
                      Configure your AI agent with custom instructions
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    <AgentForm 
                      onAgentCreated={handleAgentCreated}
                      initialKnowledgeBaseId={selectedKnowledgeBaseId}
                      savedState={agentState}
                      onStateChange={handleAgentStateChange}
                    />
                  </CardContent>
                </Card>
              )}

              {currentStep === "knowledge" && (
                <Card className="overflow-hidden shadow-sm">
                  <CardHeader className="border-b bg-muted/20 space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      <Database className="h-5 w-5 text-primary" />
                      Step 2: Knowledge Base
                    </CardTitle>
                    <CardDescription>
                      Upload and manage your knowledge base
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="mb-4">

                    <KnowledgeBaseForm
                      onUploadSuccess={handleUploadSuccess}
                      refetchSources={refetchSources}
                      setRefetchSources={()=>setRefetchSourcesCreateAgent(!refetchSourcesCreateAgent)}
                      onKnowledgeBaseUploaded={handleKnowledgeBaseSelected}
                      savedState={knowledgeBaseState}
                      onStateChange={handleKnowledgeBaseStateChange}
                      agentId={selectedAgentId}
                      />
                      </div>
                    <div className={`grid gap-4 md:grid-cols-2 lg:grid-cols-3  ${knowledgeBasesData.length > 0 ? "border-t pt-4" : ""}`}>
                    <AnimatePresence>
                      {knowledgeBasesData.map((kb) => (
                        <KnowledgeBaseCard 
                          key={kb.id} 
                          kb={kb} 
                          onRemove={handleRemoveKnowledgeBase}
                          deletingId={deletingKnowledgeBaseId}
                        />
                      ))}
                    </AnimatePresence>
                    </div>
                  </CardContent>
                </Card>
              )}

              
              
            </div>

            {/* <Button
                  variant="outline"
                  onClick={handleNext}
                  className={`flex items-center gap-1 rounded-full ${
                    currentStep === "playground" || currentStep === "agent" ? "hidden" : ""
                  }`}
                >
                  <ChevronRight className="h-4 w-4" />
                  
            </Button> */}
            {currentStep === "playground" && (
              <Button variant="outline" onClick={() => handleNavigation("/dashboard/agents")} className="flex items-center gap-1 rounded-full">
                Done
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            )}
            </div>
            
          </div>
          
        </div>
        </div>
       
      </DashboardLayout>
      {showCreateAgentNotification && (
  <motion.div 
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center z-50"
  >
    <motion.div 
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="bg-card rounded-lg shadow-lg p-6 max-w-md w-full mx-4 border"
    >
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center">
          <MessageSquare className="h-7 w-7 text-primary" />
        </div>
        
        <h3 className="text-xl font-semibold mb-3">
          Agent Required
        </h3>
        
        <p className="text-muted-foreground mb-6">
          Please create an agent with a name and instructions before proceeding.
        </p>
        
        <Button 
          variant="default"
          size="default"
          className="px-6"
          onClick={() => setShowCreateAgentNotification(false)}
        >
          Got it
        </Button>
      </div>
    </motion.div>
  </motion.div>
)}
    </SubscriptionCheck>
  );
}
