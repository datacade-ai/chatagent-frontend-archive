"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../../../supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Trash2, AlertCircle, Globe, FileText, Check, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import KnowledgeBaseForm from "../../chatbot-builder/knowledge-base-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { FileIcon, defaultStyles } from 'react-file-icon';
import Loader from "@/components/styling/Loader";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";


interface KnowledgeBase {
  id: string;
  name: string;
  created_at: string;
  file_size?: number;
  file_type?: string;
  status?: string;
}

interface Agent {
  id: string;
  name: string;
  knowledge_bases: KnowledgeBase[];
}

// Add this function to format website names nicely
const formatWebsiteName = (fileName: string): string => {
  // Check if it's a website file (contains http_ or https_ and ends with .html)
  if ((fileName.includes('http_') || fileName.includes('https_')) && fileName.includes('.html')) {
    // Remove the UUID prefix (everything before the first slash)
    const withoutUUID = fileName.includes('/') ? fileName.split('/').slice(1).join('/') : fileName;
    
    // Remove the protocol prefix (http_ or https_)
    let cleanName = withoutUUID.replace(/^https?_/, '');
    
    // Remove the .html extension
    cleanName = cleanName.replace(/\.html$/, '');
    
    // Split by underscores to rebuild the URL structure
    const parts = cleanName.split('_');
    
    if (parts.length > 0) {
      // First part is the domain
      const domain = parts[0];
      
      // Rest are path segments
      const pathSegments = parts.slice(1);
      
      // Join path segments with forward slashes
      const path = pathSegments.join('/');
      
      // For special cases like Google Docs with very long IDs, truncate
      if (domain.includes('docs.google.com') && path.length > 50) {
        const pathParts = path.split('/');
        if (pathParts.length > 2) {
          return `${domain}/${pathParts[0]}/${pathParts[1]}/...`;
        }
      }
      
      return path ? `${domain}/${path}` : domain;
    }
    
    return cleanName;
  }
  
  // For uploaded files with format: UUID/hash:filename.extension
  if (fileName.includes('/') && fileName.includes(':')) {
    const parts = fileName.split('/');
    if (parts.length >= 2) {
      const fileWithHash = parts[parts.length - 1]; // Get the last part (hash:filename.extension)
      const colonIndex = fileWithHash.indexOf(':');
      if (colonIndex !== -1) {
        // Extract just the filename after the colon
        return fileWithHash.substring(colonIndex + 1);
      }
    }
  }
  
  // For other files, return the original name
  return fileName;
};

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
  // Since we're now using UUIDs for names, show a generic file icon
  return (
    <div className="h-6 w-6 text-blue-500">
      <FileText className="h-6 w-6" />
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
const KnowledgeBaseCard = ({ kb, onRemove, deletingId }: { kb: KnowledgeBase, onRemove: (id: string, name: string) => void, deletingId: string | null }) => {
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
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
              <h3 className="font-medium text-base truncate max-w-[180px]">
                      {formatWebsiteName(kb.name)}
              </h3>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="max-w-xs break-words">{formatWebsiteName(kb.name)}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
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
                  onClick={() => onRemove(kb.id, kb.name)}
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
  const [lastUpdateTime, setLastUpdateTime] = useState<number>(0);

  useEffect(() => {
    console.log('agent.knowledge_bases', agent?.knowledge_bases);
    console.log('currentKnowledgeBases', currentKnowledgeBases);
  }, [agent, currentKnowledgeBases]);
  
  // Poll only non-completed statuses safely on client
  useEffect(() => {
    const pending = (agent?.knowledge_bases || []).filter(k => k.status !== 'completed');
    if (pending.length === 0) return;

    let cancelled = false;
    let inFlight = false;
    const supabase = createClient();

    const tick = async () => {
      if (cancelled || inFlight) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

      const ids = (agent?.knowledge_bases || [])
        .filter(k => k.status !== 'completed')
        .map(k => k.id);
      if (ids.length === 0) return;

      inFlight = true;
      try {
        const { data, error } = await supabase
          .from('knowledge_bases')
          .select('id,status')
          .in('id', ids);
        if (error || !data) return;

        setAgent(prev => prev ? {
          ...prev,
          knowledge_bases: prev.knowledge_bases.map(kb => {
            const row = data.find(d => d.id === kb.id);
            return row ? { ...kb, status: row.status as string } : kb;
          })
        } : prev);

        setCurrentKnowledgeBases(prev => prev.map(kb => {
          const row = data.find(d => d.id === kb.id);
          return row ? { ...kb, status: row.status as string } : kb;
        }));
      } finally {
        inFlight = false;
      }
    };

    tick();
    const interval = setInterval(tick, 20000); // 20s to reduce load
    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void tick();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    return () => {
      cancelled = true;
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [agent?.knowledge_bases?.length]);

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
    // Use timestamp instead of boolean toggle to prevent unnecessary refetches
    setLastUpdateTime(Date.now());
  }

  const fetchAgentAndKnowledgeBases = async (forceRefresh = false) => {
    // Only fetch if forced or if we haven't fetched recently
    const now = Date.now();
    const shouldFetch = forceRefresh || now - lastUpdateTime > 5000 || isLoading;
    
    if (!shouldFetch && agent) return;
    
    if (forceRefresh || isLoading) {
      setIsLoading(true);
    }
    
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
        .from("knowledge_bases")
        .select(`
          *
        `)
        .eq("agent_id", agentId);

      if (kbError) throw kbError;

      setCurrentKnowledgeBases(knowledgeBasesData);
      
      setAgent({
        ...agentData,
        knowledge_bases: knowledgeBasesData
      });
      
    } catch (err) {
      console.error("Error fetching data:", err);
      setError("Failed to load agent and knowledge bases");
    } finally {
      setIsLoading(false);
    }
  };

  // Initial load only
  useEffect(() => {
    fetchAgentAndKnowledgeBases(true);
  }, [agentId]);

  // Handle updates more efficiently
  useEffect(() => {
    if (lastUpdateTime > 0) {
      fetchAgentAndKnowledgeBases(true);
    }
  }, [lastUpdateTime]);

  const handleKnowledgeBaseUploaded = async (knowledgeBaseId: string) => {
    console.log('knowledgeBaseUpload');
    try {
      const supabase = createClient();
      console.log('User: ', await supabase.auth.getUser());
      
      // Optimistic: add a temporary placeholder to table while fetching
      setAgent(prev => prev ? {
        ...prev,
        knowledge_bases: [
          ...prev.knowledge_bases,
          { id: knowledgeBaseId, name: 'Processing...', created_at: new Date().toISOString(), status: 'processing' } as any,
        ]
      } : prev);
      setCurrentKnowledgeBases(prev => [
        ...prev,
        { id: knowledgeBaseId, name: 'Processing...', created_at: new Date().toISOString(), status: 'processing' } as any,
      ]);
      
      // Only fetch the new knowledge base instead of all data
      const { data: newKnowledgeBase, error: kbError } = await supabase
        .from("knowledge_bases")
        .select(`
          id,
          name,
          created_at,
          status
        `)
        .eq("id", knowledgeBaseId)
        .single();

      if (kbError) throw kbError;

      // Replace the optimistic row with the fetched one
      setAgent(prev => prev ? {
        ...prev,
        knowledge_bases: prev.knowledge_bases.map(kb => kb.id === knowledgeBaseId ? newKnowledgeBase as any : kb)
      } : null);
      
      setCurrentKnowledgeBases(prev => prev.map(kb => kb.id === knowledgeBaseId ? newKnowledgeBase as any : kb));
      setShowKnowledgeBaseForm(true);
      
      // Use timestamp for efficient updates (force refresh)
      setLastUpdateTime(Date.now());
    } catch (err) {
      console.error("Error refreshing knowledge bases:", err);
      setError("Failed to refresh knowledge bases");
    }
  };

  const handleRemoveKnowledgeBase = async (knowledgeBaseId: string, name: string) => {
    try {
      // Set the ID of the knowledge base being deleted
      setDeletingKnowledgeBaseId(knowledgeBaseId);
      
      const supabase = createClient();
      console.log('User: ', await supabase.auth.getUser());

      // First remove the relationship from knowledge_bases table
      const { error: relationError } = await supabase
        .from("knowledge_bases")
        .delete()
        .eq("agent_id", agentId)
        .eq("id", knowledgeBaseId);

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
        body: JSON.stringify({ id: knowledgeBaseId, agent_id: agentId, name: name}),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete knowledge base');
      }

      // Update state directly instead of refetching everything
      setAgent(prev => prev ? {
        ...prev,
        knowledge_bases: prev.knowledge_bases.filter(kb => kb.id !== knowledgeBaseId)
      } : null);

      setCurrentKnowledgeBases(prev => prev.filter(kb => kb.id !== knowledgeBaseId));

      // After everything is done, reset the deleting state
      setDeletingKnowledgeBaseId(null);
      
      // Use timestamp for efficient updates
      setLastUpdateTime(Date.now());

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

  function InlineURLStatus({ userId, agentId, urls }: { userId: string | null; agentId: string; urls: string[] }) {
    const [processingStatus, setProcessingStatus] = useState<Map<string, { status: 'pending' | 'processing' | 'completed' | 'failed'; message?: string; timestamp?: string }>>(new Map());
    const [isListening, setIsListening] = useState(false);
  
    // Initialize pending status for all URLs
    useEffect(() => {
      if (urls.length > 0) {
        console.log('Initializing Inline URL Status with URLs:', urls);
        const initialStatus = new Map();
        urls.forEach(url => {
          initialStatus.set(url, { status: 'pending' });
        });
        setProcessingStatus(initialStatus);
      }
    }, [urls]);
  
    // Listen to notifications
    useEffect(() => {
      if (!userId || urls.length === 0) return;
  
      console.log('Setting up Inline URL Status for URLs:', urls, 'Agent ID:', agentId);
  
      const supabase = createClient();
      const channel = supabase.channel(`notification-${userId}`);
  
      const subscription = channel
        .on('broadcast', { event: '*' }, (payload) => {
          console.log('Inline URL Status notification received:', payload);
  
          // Check if this is a notification event
          if (payload.event === 'notification' && payload.payload) {
            console.log('payload.payload', payload.payload);
            const { url, message, name, agent_id } = payload.payload;
  
            console.log('Processing inline notification for URL:', url, 'Agent ID:', agent_id, 'Current Agent ID:', agentId);
  
            // Check if this notification is for our current agent and URL
            if (url && agent_id === agentId && urls.includes(url)) {
              console.log('Updating inline status for URL:', url);
              setProcessingStatus(prev => {
                const newStatus = new Map(prev);
                newStatus.set(url, {
                  status: 'completed',
                  message: message || 'URL processed successfully',
                  timestamp: new Date().toLocaleTimeString()
                });
                return newStatus;
              });
            }
          }
        })
        .subscribe((status) => {
          console.log('Inline URL Status subscription status:', status);
          setIsListening(status === 'SUBSCRIBED');
  
          // When subscription is successful, mark all URLs as processing
          if (status === 'SUBSCRIBED') {
            setProcessingStatus(prev => {
              const newStatus = new Map(prev);
              urls.forEach(url => {
                if (newStatus.get(url)?.status === 'pending') {
                  newStatus.set(url, {
                    status: 'processing',
                    message: 'Upload started - waiting for processing...',
                    timestamp: new Date().toLocaleTimeString()
                  });
                }
              });
              return newStatus;
            });
          }
        });
  
      return () => {
        subscription.unsubscribe();
      };
    }, [userId, urls, agentId]);
  
    const getStatusIcon = (status: string) => {
      switch (status) {
        case 'pending':
          return <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" />;
        case 'processing':
          return <Loader2 className="w-3 h-3 animate-spin text-blue-500" />;
        case 'completed':
          return <Check className="w-3 h-3 text-green-500" />;
        case 'failed':
          return <X className="w-3 h-3 text-red-500" />;
        default:
          return <div className="w-2 h-2 bg-gray-400 rounded-full" />;
      }
    };
  
    InlineURLStatus({ userId, agentId, urls });
  
    const getStatusColor = (status: string) => {
      switch (status) {
        case 'pending':
          return 'text-gray-500';
        case 'processing':
          return 'text-blue-500';
        case 'completed':
          return 'text-green-600';
        case 'failed':
          return 'text-red-500';
        default:
          return 'text-gray-500';
      }
    };
  
    if (urls.length === 0) return null;
  
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>URL Processing Status</span>
        </div>
  
        <div className="space-y-2 max-h-40 overflow-y-auto">
          {urls.map((url) => {
            const status = processingStatus.get(url);
            return (
              <div key={url} className="flex items-center justify-between p-2 bg-muted/20 rounded-lg">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {getStatusIcon(status?.status || 'pending')}
                  <span className={cn("text-sm font-medium", getStatusColor(status?.status || 'pending'))}>
                    {status?.status?.toUpperCase() || 'PENDING'}
                  </span>
                  <span className="text-xs text-gray-600 truncate flex-1" title={url}>
                    {url}
                  </span>
                </div>
                {status?.timestamp && (
                  <span className="text-xs text-gray-500 ml-2">
                    {status.timestamp}
                  </span>
                )}
              </div>
            );
          })}
        </div>
  
        <div className="flex justify-between items-center text-xs text-gray-600">
          <span>Total: {urls.length}</span>
          <span>Completed: {Array.from(processingStatus.values()).filter(s => s.status === 'completed').length}</span>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <Loader title="Loading Knowledge Base" subtitle="Please wait while we fetch your data..." />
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
      <div className="mb-4 md:mb-0">
        <h1 className="text-4xl font-bold text-slate-900 mb-2">
          Knowledge Base
        </h1>
        <p className="text-slate-600 text-lg">
          Add and manage your knowledge base for your AI agent
        </p>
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
        
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-center p-2">Name</TableHead>
                <TableHead className="text-center p-2">Type</TableHead>
                <TableHead className="text-center p-2">Created</TableHead>
                <TableHead className="text-center p-2">Status</TableHead>
                <TableHead className="text-center p-2">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {agent?.knowledge_bases.map((kb) => {
                const isDeleting = deletingKnowledgeBaseId === kb.id;
                const isCompleted = kb.status === 'completed';
                return (
                  <TableRow key={kb.id}>
                    <TableCell className="max-w-[360px] truncate p-2 text-center">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>{formatWebsiteName(kb.name)}</span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="max-w-xs break-words">{formatWebsiteName(kb.name)}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </TableCell>
                    <TableCell className="flex justify-center content-center p-2">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="flex items-center">{getFileIcon(kb.name)}</div>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="max-w-xs break-words">{kb.name.slice(kb.name.lastIndexOf('.') + 1)}</p>
                          </TooltipContent>
                        </Tooltip>
                        
                      </TooltipProvider>
                    </TableCell>
                    <TableCell className="text-center p-2">{formatRelativeTime(kb.created_at)}</TableCell>
                    <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                    <TableCell className="flex justify-center content-center">
                      {kb.status !== 'completed' ? (
                        
                        <Loader2 className="h-4 w-4 text-green-500 animate-spin" />
                         
                      ) : (
                        

                        <Check className="h-4 w-4 text-green-600" />
                          
                           
                          
                      )}
                    </TableCell>
                    </TooltipTrigger>
                          <TooltipContent>
                            <p className="max-w-xs break-words">{kb.status === 'completed' ? 'Completed' : 'Processing, may take a while to complete'}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                    <TableCell className="text-center p-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveKnowledgeBase(kb.id, kb.name)}
                              className="h-8 w-8 rounded-full hover:bg-red-50 hover:text-red-500 transition-colors"
                              disabled={isDeleting || !isCompleted}
                            >
                              {isDeleting ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                    </TableCell>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>{isDeleting ? "Deleting..." : (isCompleted ? "Remove knowledge base" : "Deletion disabled until complete")}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}