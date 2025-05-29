"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "../../../../../supabase/client";
import { FileText, Globe, Loader2, X, Upload, Check, ChevronDown, ChevronUp, AlertCircle, Search, AlignLeft } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
type InputMethod = "files" | "text" | "website";

interface KnowledgeBaseFormProps {
  onKnowledgeBaseUploaded: (knowledgeBaseId: string) => void;
  savedState: {
    success: string;
    summary: string;
    id: string;
    uploadedContent: { type: string; content: string[] } | null;
    stats: { files: number; urls: number; text: number };
  } | null;
  onStateChange: (state: KnowledgeBaseFormProps['savedState']) => void;
  isSourcesPage?: boolean;
  agentId?: string;
  activeInputMethod?: InputMethod;
  onInputMethodChange?: (method: string) => void;
  currentKnowledgeBaseData?: any;
  refetchSources?:any
  setRefetchSources?:()=>void
  onUploadSuccess?: () => void;
}

export default function KnowledgeBaseForm({
  onUploadSuccess,
  setRefetchSources,
  onKnowledgeBaseUploaded,
  savedState,
  onStateChange,
  isSourcesPage = false,
  agentId = "",
  activeInputMethod,
  onInputMethodChange,
  refetchSources
}: KnowledgeBaseFormProps) {
  const router = useRouter();
  const [activeMethod, setActiveMethod] = useState<InputMethod>(activeInputMethod || "files");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState(savedState?.success || "");
  const [uploadSummary, setUploadSummary] = useState(savedState?.summary || "");
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [urls, setUrls] = useState<string[]>([]);
  const [newUrl, setNewUrl] = useState<string>("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [textInput, setTextInput] = useState<string>("");
  const [showUploadForm, setShowUploadForm] = useState(!savedState?.success);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(true);
  const [uploadedContent, setUploadedContent] = useState(savedState?.uploadedContent || null);
  const [uploadStats, setUploadStats] = useState(savedState?.stats || { files: 0, urls: 0, text: 0 });
  const [knowledgeBaseId, setKnowledgeBaseId] = useState<string>("");
  const [isParsingUrls, setIsParsingUrls] = useState(false);
  const [parseError, setParseError] = useState("");
  const [retrainAgentButton, setRetrainAgentButton] = useState(false);
  const [retrainAgentModal, setRetrainAgentModal] = useState(false);
  const [isClient, setIsClient] = useState(false);
  
  // const [confirmationModal, setConfirmationModal] = useState(false);

  // for sources page
  const [currentKnowledgeBases, setCurrentKnowledgeBases] = useState<any[]>([]);
 

  
  useEffect(() => {
    const fetchOrganization = async () => {
      setIsLoading(true);
      try {
        const supabase = createClient();

        // Get current user
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          throw new Error("User not authenticated");
        }

        setUserId(user.id);

        // Get user's organization ID
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("organization_id")
          .eq("id", user.id)
          .single();

        if (userError) {
          throw userError;
        }

        if (userData?.organization_id) {
          setOrganizationId(userData.organization_id);
        }
      } catch (error) {
        console.error("Error fetching organization:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrganization();
  }, [knowledgeBaseId]); // Add knowledgeBaseId as a dependency

  useEffect(() => {
    if (uploadSuccess) {
      onStateChange({
        success: uploadSuccess,
        summary: uploadSummary,
        id: knowledgeBaseId,
        uploadedContent,
        stats: uploadStats
      });
    }
  }, [uploadSuccess, uploadSummary, knowledgeBaseId, uploadedContent, uploadStats]);

  useEffect(() => {
    const fetchAgentAndKnowledgeBases = async () => {
      setIsLoading(true);
      if(setRefetchSources) {
        setRefetchSources();
      }
      // setError(null);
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
        

          // setAgent({
          //   ...agentData,
          //   knowledge_bases: knowledgeBasesData.map((kb: any) => kb.knowledge_bases)
          // });
      } catch (err) {
        console.error("Error fetching data:", err);
        // setError("Failed to load agent and knowledge bases");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAgentAndKnowledgeBases();
  }, [uploadSuccess, uploadError, refetchSources]);

  useEffect(() => {
    if (activeInputMethod && activeInputMethod !== activeMethod) {
      setActiveMethod(activeInputMethod);
    }
  }, [activeInputMethod]);

  useEffect(() => {
    // Initialize knowledgeBaseId from savedState if available
    if (savedState?.id) {
      setKnowledgeBaseId(savedState.id);
    }
  }, [savedState]);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const getPathname = () => {
    if (isClient) {
      return window.location.pathname;
    }
    return '';
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    console.log('event.target.files', event.target.files);
    if (event.target.files) {
      if (event.target.files.length < 2) {
        // Single file selected - check if it's a duplicate
        const newFile = event.target.files[0];
        const isDuplicate = selectedFiles.some(file => file.name === newFile.name);
        
        if (!isDuplicate) {
          setSelectedFiles(prevFiles => [...prevFiles, newFile]);
        } else {
          toast.info(`File "${newFile.name}" is already selected.`);
        }
      } else {
        // Multiple files selected - filter out duplicates
        const newFiles = Array.from(event.target.files);
        const uniqueNewFiles = newFiles.filter(newFile => 
          !selectedFiles.some(existingFile => existingFile.name === newFile.name)
        );
        
        // Add only unique files
        if (uniqueNewFiles.length > 0) {
          setSelectedFiles(prevFiles => [...prevFiles, ...uniqueNewFiles]);
        }
        
        // Show notification about skipped duplicates
        const duplicatesCount = newFiles.length - uniqueNewFiles.length;
        if (duplicatesCount > 0) {
          toast.info(`${duplicatesCount} duplicate file(s) were skipped.`);
        }
      }
    }
  };

  const handleAddUrl = () => {
    if (newUrl.trim() && !urls.includes(newUrl.trim())) {
      setUrls([...urls, newUrl.trim()]);
      setNewUrl("");
    }
  };

  const handleRemoveUrl = (urlToRemove: string) => {
    setUrls(urls.filter(url => url !== urlToRemove));
  };


  const handleTextInputDirect = async () => {
    if (!textInput.trim() || !organizationId) return;

    setIsUploading(true);
    setUploadError("");
    setUploadSuccess("");
    setUploadSummary("");

    // Create a text file from the input
    const textFile = new File([textInput], "text-input.txt", { type: "text/plain" });
    setSelectedFiles([textFile]);

    // Use the file upload mechanism
    const formData = new FormData();
    formData.append("organization_id", organizationId);
    formData.append("agent_id", agentId);
    formData.append("file", textFile);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000);

    try {
      const response = await fetch('/api/knowledge-base/protected/upload-file-direct', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error("Failed to upload text content");
      }

      const data = await response.json();
      const knowledgeBaseId = data.id;

      setKnowledgeBaseId(knowledgeBaseId);
      setUploadSuccess("Text content uploaded successfully");
      setUploadSummary(data.summary);
      setShowUploadForm(false);

      // Store the knowledge base in Supabase
      if (knowledgeBaseId && organizationId && userId) {
        const supabase = createClient();
        const { error: insertError } = await supabase
          .from("knowledge_bases")
          .insert({
            id: knowledgeBaseId,
            organization_id: organizationId,
            user_id: userId,
            name: "Text Knowledge Base",
            summary: data.summary,
          });

        if (insertError) {
          console.error("Error storing knowledge base in database:", insertError);
        }

        // Create the relationship with the agent
        if (agentId) {
          const { error: relationError } = await supabase
            .from("agents_knowledge_bases")
            .insert({
              agent_id: agentId,
              knowledge_base_id: knowledgeBaseId,
              user_id: userId
            });

          if (relationError) {
            console.error("Error linking knowledge base to agent:", relationError);
          }
        }
      }

      onKnowledgeBaseUploaded(knowledgeBaseId);

    } catch (error: any) {
      console.error("Error uploading text content:", error);
      if (error.name === "AbortError") {
        setUploadError(
          "Upload timed out after 10 minutes. Please try again or check your connection."
        );
      } else {
        setUploadError("Failed to upload text content. Please try again.");
      }
    } finally {
      clearTimeout(timeoutId);
      setIsUploading(false);
    }
  };

  const handleUploadDirect = async () => {
    if ((!selectedFiles.length && !urls.length && !textInput) || !organizationId) return;

    setIsUploading(true);
    setUploadError("");
    
    // Update upload stats
    setUploadStats({
      files: selectedFiles.length,
      urls: urls.length,
      text: textInput ? 1 : 0
    });

    // Save what was uploaded - collect all content
    const uploadedItems: string[] = [];
    if (selectedFiles.length > 0) {
      uploadedItems.push(selectedFiles[0].name);
    }
    if (urls.length > 0) {
      uploadedItems.push(...urls);
    }
    if (textInput) {
      uploadedItems.push('Text input');
    }

    setUploadedContent({
      type: urls.length > 0 ? 'website' : selectedFiles.length > 0 ? 'files' : 'text',
      content: uploadedItems
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000);

    try {
      let response;
      let data;

      if (activeMethod === "website" && urls.length > 0) {
        // Handle URL uploads
        response = await fetch('/api/knowledge-base/protected/upload-urls-direct', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            agent_id: agentId,
            urls: urls
          }),
          signal: controller.signal,
        });
      } else {
        // Handle file uploads
        const formData = new FormData();
        formData.append("organization_id", organizationId);
        formData.append("agent_id", agentId);

        if (selectedFiles.length > 0) {
          formData.append("file", selectedFiles[0]);
        }

        response = await fetch('/api/knowledge-base/protected/upload-file-direct', {
          method: 'POST',
          body: formData,
          signal: controller.signal,
        });
      }

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error("Failed to upload knowledge base");
      }

      data = await response.json();
      const knowledgeBaseId = data.id;

      setKnowledgeBaseId(knowledgeBaseId);
      setUploadSuccess("Knowledge base uploaded successfully");
      setUploadSummary(data.summary);
      setShowUploadForm(false);

      // Store the knowledge base in Supabase
      if (knowledgeBaseId && organizationId && userId) {
        const supabase = createClient();
        
        // Handle multiple documents for URL uploads
        if (activeMethod === "website" && data.documents) {
          // Insert all documents into knowledge_bases
          const { error: insertError } = await supabase
            .from("knowledge_bases")
            .insert(
              data.documents.map((doc: any) => ({
                id: doc.id,
                organization_id: organizationId,
                user_id: userId,
                name: doc.file_name,
                summary: doc.message,
              }))
            );

          if (insertError) {
            console.error("Error storing knowledge bases in database:", insertError);
          }

          // Create relationships with the agent for all documents
          if (agentId) {
            const { error: relationError } = await supabase
              .from("agents_knowledge_bases")
              .insert(
                data.documents.map((doc: any) => ({
                  agent_id: agentId,
                  knowledge_base_id: doc.id,
                  user_id: userId,
                  organization_id: organizationId
                }))
              );

            if (relationError) {
              console.error("Error linking knowledge bases to agent:", relationError);
            }
          }
        } else {
          // Handle single document upload (file or text)
          const { error: insertError } = await supabase
            .from("knowledge_bases")
            .insert({
              id: knowledgeBaseId,
              organization_id: organizationId,
              user_id: userId,
              name: selectedFiles.length > 0 
                ? selectedFiles[0].name 
                : urls.length > 0 
                  ? urls[0] 
                  : "Text Knowledge Base",
              summary: data.summary,
            });

          if (insertError) {
            console.error("Error storing knowledge base in database:", insertError);
          }

          // Create the relationship with the agent
          if (agentId) {
            const { error: relationError } = await supabase
              .from("agents_knowledge_bases")
              .insert({
                agent_id: agentId,
                knowledge_base_id: knowledgeBaseId,
                user_id: userId,
                organization_id: organizationId
              });

            if (relationError) {
              console.error("Error linking knowledge base to agent:", relationError);
            }
          }
        }
      }

      onKnowledgeBaseUploaded(knowledgeBaseId);

    } catch (error: any) {
      console.error("Error uploading knowledge base:", error);
      if (error.name === "AbortError") {
        setUploadError(
          "Upload timed out after 10 minutes. Please try again with smaller files or check your connection."
        );
      } else {
        setUploadError("Failed to upload knowledge base. Please try again.");
      }
    } finally {
      clearTimeout(timeoutId);
      setIsUploading(false);
    }
  };

  const handleUpload = async () => {
    // Return if nothing to upload or missing organization ID
    if ((!selectedFiles.length && !urls.length && !textInput) || !organizationId) return;

    setIsUploading(true);
    setUploadError("");

    // Update upload stats for all content types
    setUploadStats({
      files: selectedFiles.length,
      urls: urls.length,
      text: textInput ? 1 : 0,
    });

    // Track all uploaded items for UI display
    const uploadedItems: string[] = [];
    if (selectedFiles.length > 0) {
      uploadedItems.push(...selectedFiles.map(file => file.name));
    }
    if (urls.length > 0) {
      uploadedItems.push(...urls);
    }
    if (textInput) {
      uploadedItems.push('Text input');
    }

    // Track uploaded docs for Supabase insert
    const uploadedResults: { id: string; summary: string; name: string }[] = [];
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000);

    try {
      // If ONLY text input without files/URLs, use the dedicated text handler
      if (!selectedFiles.length && !urls.length && textInput) {
        // Close the current process and call handleTextInput instead
        clearTimeout(timeoutId);
        setIsUploading(false);
        return handleTextInput();
      }

      // 1. Process file uploads first (if any)
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append('organization_id', organizationId);
        formData.append('agent_id', agentId);
        formData.append('file', file);

        try {
          const response = await fetch('/api/knowledge-base/protected/upload-file', {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });

          if (!response.ok) {
            console.error(`Failed to upload file: ${file.name}`);
            continue;
          }

          const data = await response.json();
          uploadedResults.push({ id: data.id, summary: data.summary, name: file.name });
        } catch (err) {
          console.error(`Error uploading ${file.name}:`, err);
        }
      }

      // 2. Process URL uploads (if any)
      if (urls.length > 0) {
        const response = await fetch('/api/knowledge-base/protected/upload-urls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agent_id: agentId, urls }),
          signal: controller.signal,
        });

        if (response.ok) {
          const data = await response.json();
          const documents = data.response;
          if (documents && documents.length) {
            documents.forEach((doc: any) => {
              uploadedResults.push({ id: doc.id, summary: doc.message, name: doc.file_name });
            });
          }
        } else {
          console.error('Failed to upload URLs');
        }
      }

      // 3. Process text input (if any) - only if there are also files or URLs
      if (textInput && (selectedFiles.length > 0 || urls.length > 0)) {
        const textFile = new File([textInput], "text-input.txt", { type: "text/plain" });
        const formData = new FormData();
        formData.append("organization_id", organizationId);
        formData.append("agent_id", agentId);
        formData.append("file", textFile);

        try {
          const response = await fetch('/api/knowledge-base/protected/upload-file', {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });

          if (response.ok) {
            const data = await response.json();
            uploadedResults.push({ id: data.id, summary: data.summary, name: 'Text Knowledge Base' });
          }
        } catch (err) {
          console.error("Error uploading text content:", err);
        }
      }

      // Update UI based on upload results
      if (uploadedResults.length) {
        setKnowledgeBaseId(uploadedResults[0].id);
        setUploadSuccess(`${uploadedResults.length} item(s) uploaded successfully`);
        setUploadSummary(`Processed ${uploadedResults.length} document(s)`);
        setShowUploadForm(false);
        
        // Store uploaded content for display
        setUploadedContent({
          type: uploadedItems.length > 1 ? 'mixed' : activeMethod,
          content: uploadedItems
        });

        // Store all uploadedResults in Supabase
        if (organizationId && userId) {
          const supabase = createClient();
          
          const { error: insertError } = await supabase
            .from('knowledge_bases')
            .insert(
              uploadedResults.map((doc) => ({ 
                id: doc.id, 
                organization_id: organizationId, 
                user_id: userId, 
                name: doc.name, 
                summary: doc.summary 
              }))
            );
          if (insertError) console.error('Error storing knowledge bases:', insertError);
          
          if (agentId) {
            const { error: relationError } = await supabase
              .from('agents_knowledge_bases')
              .insert(
                uploadedResults.map((doc) => ({ 
                  agent_id: agentId, 
                  knowledge_base_id: doc.id, 
                  user_id: userId,
                  organization_id: organizationId
                }))
              );
            if (relationError) console.error('Error linking knowledge bases to agent:', relationError);
          }
        }
        
        if (onUploadSuccess) {
          onUploadSuccess();
        }
      } else {
        setUploadError('No knowledge bases were successfully uploaded');
      }
    } catch (error: any) {
      console.error('Error uploading knowledge base:', error);
      if (error.name === 'AbortError') {
        setUploadError('Upload timed out after 10 minutes. Please try again with smaller files or check your connection.');
      } else {
        setUploadError('Failed to upload knowledge base. Please try again.');
      }
    } finally {
      clearTimeout(timeoutId);
      setIsUploading(false);
    }
  };
  

  const handleTextInput = async () => {
    if (!textInput.trim() || !organizationId) return;

    setIsUploading(true);
    setUploadError("");
    setUploadSuccess("");
    setUploadSummary("");

    // Create a text file from the input
    const textFile = new File([textInput], "text-input.txt", { type: "text/plain" });
    setSelectedFiles([textFile]);

    // Use the file upload mechanism
    const formData = new FormData();
    formData.append("organization_id", organizationId);
    formData.append("agent_id", agentId);
    formData.append("file", textFile);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000);

    try {
      const response = await fetch('/api/knowledge-base/protected/upload-file', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      setRetrainAgentButton(true);

      

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error("Failed to upload text content");
      }

      const data = await response.json();
      const knowledgeBaseId = data.id;

      setKnowledgeBaseId(knowledgeBaseId);
      setUploadSuccess(`Text content uploaded successfully`);
      setUploadSummary(data.summary);
      setShowUploadForm(false);

      // Store the knowledge base in Supabase
      if (knowledgeBaseId && organizationId && userId) {
        const supabase = createClient();
        const { error: insertError } = await supabase
          .from("knowledge_bases")
          .insert({
            id: knowledgeBaseId,
            organization_id: organizationId,
            user_id: userId,
            name: "Text Knowledge Base",
            summary: data.summary,
          });

        if (insertError) {
          console.error("Error storing knowledge base in database:", insertError);
        }

        // Create the relationship with the agent
        if (agentId) {
          const { error: relationError } = await supabase
            .from("agents_knowledge_bases")
            .insert({
              agent_id: agentId,
              knowledge_base_id: knowledgeBaseId,
              user_id: userId,
              organization_id: organizationId
            });

          if (relationError) {
            console.error("Error linking knowledge base to agent:", relationError);
          }
        }
      }

    } catch (error: any) {
      console.error("Error uploading text content:", error);
      if (error.name === "AbortError") {
        setUploadError(
          "Upload timed out after 10 minutes. Please try again or check your connection."
        );
      } else {
        setUploadError("Failed to upload text content. Please try again.");
      }
    } finally {
      clearTimeout(timeoutId);
      setIsUploading(false);
    }

    if (knowledgeBaseId) {
      onKnowledgeBaseUploaded(knowledgeBaseId);
    }
  };

  const handleRetrainAgent = async () => {
    try {
      const response = await fetch('/api/knowledge-base/protected/retrain-agent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        throw new Error('Failed to retrain agent');
      }

      // const data = await response.json();

      setRetrainAgentButton(false);
    } catch (error: any) {
      console.error('Error retraining agent:', error);
    }
  }

  const handleRetrainAgentModal = () => {
    setRetrainAgentModal(true);
  }

  const clearForm = () => {
    setUploadSuccess("");
    setUploadSummary("");
    setUploadedContent(null);
    setShowUploadForm(true);
    setUploadStats({ files: 0, urls: 0, text: 0 });
    setSelectedFiles([]);
    setUrls([]);
    setTextInput("");
    setUploadError("");
    setKnowledgeBaseId("");
    onStateChange(null);
  };

  // Add new function to parse URLs from sitemap and robots.txt
  const parseUrlsFromWebsite = async (baseUrl: string) => {
    setIsParsingUrls(true);
    setParseError("");
    
    try {
      const response = await fetch('/api/knowledge-base/protected/parse-urls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: baseUrl }),
      });

      if (!response.ok) {
        throw new Error('Failed to parse URLs');
      }

      const data = await response.json();
      
      if (data.urls && data.urls.length > 0) {
        setUrls(prev => {
          // Combine arrays and remove duplicates using filter
          const combined = [...prev, ...data.urls].filter((url, index, self) => 
            self.indexOf(url) === index
          );
          return combined.slice(0, 5); // Keep max 5 URLs
        });
      } else {
        setParseError("No URLs found in sitemap or robots.txt");
      }
    } catch (error) {
      console.error("Error parsing URLs:", error);
      setParseError("Failed to parse URLs from website");
    } finally {
      setIsParsingUrls(false);
    }
  };

  const handleMethodChange = (method: InputMethod) => {
    setActiveMethod(method);
    if (onInputMethodChange) {
      onInputMethodChange(method);
    }
  };



  return (
    <div className="space-y-6">
      {isLoading ? (
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          className="flex items-center justify-center py-8"
        >
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-2">Loading...</span>
        </motion.div>
      ) : (
        <div className="flex gap-6">
          {/* Sidebar */}
          <div className="w-48 shrink-0 space-y-2">
            <TooltipProvider>
              {[
                { 
                  type: 'files' as const, 
                  icon: Upload, 
                  label: 'Files',
                  description: 'Upload PDF, DOCX, or TXT files',
                  count: showUploadForm ? selectedFiles.length : uploadStats.files 
                },
                { 
                  type: 'text' as const, 
                  icon: FileText, 
                  label: 'Text',
                  description: 'Directly input text content',
                  count: showUploadForm ? (textInput ? 1 : 0) : uploadStats.text
                },
                { 
                  type: 'website' as const, 
                  icon: Globe, 
                  label: 'Website',
                  description: 'Add URLs to include web content',
                  count: showUploadForm ? urls.length : uploadStats.urls
                }
              ].map(item => (
                <Tooltip key={item.type}>
                  <TooltipTrigger asChild>
                    <motion.div 
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      className={cn(
                        "flex items-center justify-between gap-3 p-3 rounded-lg cursor-pointer transition-all",
                        activeMethod === item.type 
                          ? "bg-primary/10 text-primary border border-primary/20" 
                          : "text-muted-foreground hover:bg-muted border border-transparent",
                        !showUploadForm && "opacity-75 cursor-not-allowed"
                      )}
                      onClick={() => showUploadForm && handleMethodChange(item.type)}
                    >
                      <div className="flex items-center gap-3">
                        <item.icon className="h-4 w-4" />
                        <p className="text-sm font-medium">{item.label}</p>
                      </div>
                      {item.count > 0 && (
                        <span className={cn(
                          "text-xs px-2 py-1 rounded-full",
                          activeMethod === item.type 
                            ? "bg-primary text-white" 
                            : "bg-muted-foreground/20"
                        )}>
                          {item.count}
                        </span>
                      )}
                    </motion.div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{item.description}</p>
                  </TooltipContent>
                </Tooltip>
              ))}
            </TooltipProvider>
          </div>

          {/* Main content area */}
          <div className="flex-1">
            {/* Content container - use grid for sources page layout */}
            {/* <div className={isSourcesPage ? "grid grid-cols-2 gap-6" : ""}> */}
            <div className={"grid grid-cols-2 gap-6"}>
              {/* Upload form container */}
              <div>
                <AnimatePresence mode="wait">
                  {showUploadForm ? (
                    <motion.div
                      key="upload-form"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      className="space-y-6"
                    >
                      {/* Existing form fields */}
                      {activeMethod === "files" && (
                        <div className="space-y-4">
                          <div className="flex flex-col gap-2">
                            <p className="text-sm text-muted-foreground flex items-center gap-2">
                              <Upload className="h-4 w-4" />
                              Upload a PDF, DOCX, or TXT file
                            </p>
                            <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
                              <Input
                                type="file"
                                multiple={true}
                                accept=".pdf,.docx,.txt,.md"
                                onChange={handleFileSelect}
                                disabled={isUploading}
                                className="hidden"
                                id="file-upload"
                              />
                              <label 
                                htmlFor="file-upload"
                                className="cursor-pointer flex flex-col items-center gap-2"
                              >
                                <div className="p-3 rounded-full bg-primary/10">
                                  <Upload className="h-6 w-6 text-primary" />
                                </div>
                                <span className="text-sm font-medium">Choose a file or drag & drop</span>
                                <span className="text-xs text-muted-foreground">PDF, DOCX, TXT up to 10MB</span>
                              </label>
                            </div>
                            {selectedFiles.length > 0 && (
                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="bg-muted/20 rounded-lg p-3"
                              >
                                <div className="max-h-40 overflow-y-auto thin-black-scrollbar">
                                  <div className="flex-col items-center gap-2">
                                    {selectedFiles && selectedFiles.map((file, index) => (
                                      <div key={index} className="flex justify-between items-center gap-2">
                                        <div className="flex gap-2">
                                        <FileText className="h-4 w-4 text-primary" />
                                        <span className="text-sm">{file?.name}</span>
                                        </div>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => setSelectedFiles(selectedFiles.filter((_, i) => i !== index))}
                                        >
                                          <X className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    ))}
                                    
                                    {/* <span className="text-sm">{selectedFiles[0].name}</span> */}
                                  </div>
                                  
                                </div>
                              </motion.div>
                            )}
                          </div>
                        </div>
                      )}

                      {activeMethod === "website" && (
                        <div className="space-y-4">
                          <p className="text-sm text-muted-foreground flex items-center gap-2">
                            <Globe className="h-4 w-4" />
                            Add URLs to include web content
                          </p>
                          <div className="flex gap-2">
                            <Input
                              type="url"
                              placeholder="https://example.invalid"
                              value={newUrl}
                              onChange={(e) => setNewUrl(e.target.value)}
                              disabled={isUploading || isParsingUrls}
                              className="flex-1"
                            />
                            <Button
                              onClick={handleAddUrl}
                              disabled={isUploading || isParsingUrls || !newUrl.trim()}
                              variant="outline"
                            >
                              Add URL
                            </Button>
                            <Button
                              onClick={() => parseUrlsFromWebsite(newUrl)}
                              disabled={isUploading || isParsingUrls || !newUrl.trim()}
                              variant="outline"
                              className="whitespace-nowrap"
                            >
                              {isParsingUrls ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Parsing...
                                </>
                              ) : (
                                <>
                                  <Search className="mr-2 h-4 w-4" />
                                  Parse URLs
                                </>
                              )}
                            </Button>
                          </div>
                          
                          {parseError && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="flex items-center gap-2 bg-destructive/10 text-destructive px-4 py-3 rounded-lg"
                            >
                              <AlertCircle className="h-4 w-4" />
                              {parseError}
                            </motion.div>
                          )}

                          {urls.length > 0 && (
                            <motion.div className="space-y-2">
                              <div className="flex items-center justify-between text-sm text-muted-foreground">
                                <span>Found URLs ({urls.length}/5)</span>
                                {urls.length > 0 && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setUrls([])}
                                    disabled={isUploading || isParsingUrls}
                                  >
                                    Clear All
                                  </Button>
                                )}
                              </div>
                              <div className="max-h-40 overflow-y-auto thin-black-scrollbar">
                              {urls.map((url, index) => (
                                <motion.div
                                  key={url}
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 10 }}
                                  className="flex items-center justify-between p-3 bg-muted/20 rounded-lg"
                                >
                                  <div className="flex items-center gap-2 flex-1 min-w-0">
                                    <Globe className="h-4 w-4 text-primary shrink-0" />
                                    <span className="text-sm truncate">{url}</span>
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleRemoveUrl(url)}
                                    disabled={isUploading || isParsingUrls}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </motion.div>
                              ))}
                              </div>
                            </motion.div>
                          )}
                        </div>
                      )}

                      {activeMethod === "text" && (
                        <div className="space-y-4">
                          <p className="text-sm text-muted-foreground flex items-center gap-2">
                            <FileText className="h-4 w-4" />
                            Directly input text content
                          </p>
                          <Textarea
                            placeholder="Enter your text content here..."
                            value={textInput}
                            onChange={(e) => setTextInput(e.target.value)}
                            disabled={isUploading}
                            className="min-h-[200px] resize-y"
                          />
                        </div>
                      )}

                      <Button
                        // onClick={ window.location.pathname.includes('sources') ? 
                        //   activeMethod === "text" ? handleTextInput : handleUpload : 
                        //   activeMethod === "text" ? handleTextInputDirect : handleUploadDirect}
                        onClick={
                          activeMethod === "text" ? handleTextInput : handleUpload 
                          }
                        disabled={
                          isUploading || 
                          (activeMethod === "files" && !selectedFiles.length) ||
                          (activeMethod === "website" && !urls.length) ||
                          (activeMethod === "text" && !textInput.trim())
                        }
                        className="w-full"
                      >
                        {isUploading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {activeMethod === "text" ? "Processing..." : "Uploading..."}
                          </>
                        ) : (
                          "Upload Knowledge Base"
                        )}
                      </Button>

                      {uploadError && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex items-center gap-2 bg-destructive/10 text-destructive px-4 py-3 rounded-lg"
                        >
                          <AlertCircle className="h-4 w-4" />
                          {uploadError}
                        </motion.div>
                      )}
                    </motion.div>
                  ) : null}

                  {uploadSuccess && (
                    <motion.div
                      key="success-card"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      // className={isSourcesPage ? "" : "mt-8"}
                      // className={ "mt-8"}
                    >
                      {/* Fix width issues by removing fixed width */}
                      
                      <div className="bg-card border rounded-lg overflow-hidden">
                       
                        <div className="bg-primary/5 border-b px-6 py-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                                <Check className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <h3 className="font-medium">Knowledge Base Created</h3>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setIsSummaryExpanded(!isSummaryExpanded)}
                              className="hover:bg-primary/10"
                            >
                              {isSummaryExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                        <div className="overflow-y-auto shadow-sm max-h-[250px]" style={{
                       
                          scrollbarWidth: 'none',
                          
                        }}>
                        <AnimatePresence>
                          {isSummaryExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                            >
                              {uploadedContent && (
                                <div className="px-6 py-4 border-b">
                                  <h4 className="font-medium text-sm text-muted-foreground mb-3">Uploaded Content</h4>
                                  <p className="text-sm text-muted-foreground mb-3">
                                    Press <span className="font-bold text-black">{
                                      getPathname().includes('sources') ? 'Retrain Agent' : 'Train Agent'
                                    }</span> to train your agent with the uploaded knowledge base or press <span className="font-bold text-black">Upload Another</span> to add more knowledge bases
                                  </p>
                                  
                                  <div className="space-y-2">
                                    {uploadedContent.content.map((item, index) => (
                                      <motion.div
                                        key={index}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        className="flex items-center gap-2 text-sm bg-muted/10 p-2 rounded"
                                      >
                                        {uploadedContent.type === 'website' ? (
                                          <Globe className="h-4 w-4 text-primary" />
                                        ) : (
                                          <FileText className="h-4 w-4 text-primary" />
                                        )}
                                        <span className="truncate flex-1">{item}</span>
                                      </motion.div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              
                              {uploadSummary && (
                                <div className="px-6 py-4">
                                  <h4 className="font-medium text-sm text-muted-foreground mb-3">Content Summary</h4>
                                  <p className="text-sm leading-relaxed bg-muted/10 p-3 rounded">{uploadSummary}</p>
                                </div>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                        </div>
                        <div className="bg-muted/5 px-6 py-4 flex items-center justify-between">
                          <Button
                            variant="outline"
                            onClick={clearForm}
                            className="hover:bg-primary/5"
                          >
                            Upload Another
                          </Button>
                          {/* { !window.location.pathname.includes('sources') &&
                            <Button
                              onClick={() => setConfirmationModal(true)}
                              className="ml-auto bg-primary hover:bg-primary/90"
                            >
                              Next Step
                            </Button>
                          } */}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {!isSourcesPage && (
                  <p className="text-sm text-muted-foreground text-center mt-4">
                    Supported formats: PDF, DOCX, TXT, MD. Note: Processing may take several minutes for large files.
                  </p>
                )}
              </div>

              {/* Sources card - Only shown on sources page */}
              {/* {isSourcesPage && ( */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-card border rounded-lg overflow-hidden shadow-sm h-fit"
                >
                  {/* <div className="bg-primary/5 border-b px-6 py-4"> */}
                  <div className=" px-6 pt-4">
                   
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                       
                        <div>
                          <p className="text-sm font-bold">
                            {/* {currentKnowledgeBaseData && currentKnowledgeBaseData.length > 0  */}
                            {currentKnowledgeBases && currentKnowledgeBases.length > 0 
                              ? "SOURCES" 
                              : "No Sources Uploaded"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="px-6 py-4 min-h-40 flex flex-col justify-between">
                   
                    {currentKnowledgeBases && currentKnowledgeBases.length > 0 ? (
                      <div className="space-y-2">
                        
                        <div className="space-y-2">
                          {/* {currentKnowledgeBaseData.filter((item: any) => !item.name.includes('://') && !item.name.includes('Text Knowledge Base')).length > 0 && ( */}
                          {currentKnowledgeBases.filter((item: any) => !item.name.includes('://') && !item.name.includes('Text Knowledge Base')).length > 0 && (
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-muted-foreground" />
                              {/* <span className="text-sm">{currentKnowledgeBaseData.filter((item: any) => !item.name.includes('://') && !item.name.includes('Text Knowledge Base')).length} File{currentKnowledgeBaseData.filter((item: any) => !item.name.includes('://') && !item.name.includes('Text Knowledge Base')).length !== 1 ? 's' : ''}</span> */}
                              <span className="text-sm">{currentKnowledgeBases.filter((item: any) => !item.name.includes('://') && !item.name.includes('Text Knowledge Base')).length} File{currentKnowledgeBases.filter((item: any) => !item.name.includes('://') && !item.name.includes('Text Knowledge Base')).length !== 1 ? 's' : ''}</span>
                            </div>
                          )}
                          
                          {/* {currentKnowledgeBaseData.filter((item: any) => item.name.includes('Text Knowledge Base')).length > 0 && ( */}
                          {currentKnowledgeBases.filter((item: any) => item.name.includes('Text Knowledge Base')).length > 0 && (
                            <div className="flex items-center gap-2">
                              <AlignLeft className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm">Text</span>
                            </div>
                          )}
                          
                          {/* {currentKnowledgeBaseData.filter((item: any) => item.name.includes('://')).length > 0 && ( */}
                          
                          {(() => {
  const urlCount = currentKnowledgeBases.filter((item: any) => 
    item.name.startsWith('https_') || item.name.startsWith('http_')).length;
  return (
    <div className="flex items-center gap-2">
      <Globe className="h-4 w-4 text-muted-foreground" />
      <span className="text-sm">{urlCount} {urlCount !== 1 ? 'URLs' : 'URL'}</span>
    </div>
  );
})()}
                        </div>
                                            
                      </div>
                    ) : (
                      <div className="text-center py-6">
                        <p className="text-muted-foreground mb-2">No knowledge sources have been uploaded yet</p>
                        
                      </div>
                    )}
                    {/* { window.location.pathname.includes('sources') && */}
                          <Button
                        onClick={handleRetrainAgentModal}
                        disabled={window.location.pathname.includes('chatbot-builder') && currentKnowledgeBases.length === 0 ? true : false}
                        className="ml-auto bg-primary hover:bg-primary/90 mt-10 w-full"
                      >
                        
                        {window.location.pathname.includes('sources') ? "Retrain Agent" : "Train Agent"}
                          </Button>
                        {/* }  */}
                  
                    <Dialog
                      open={retrainAgentModal}
                      onOpenChange={setRetrainAgentModal}
                    >
                     
                      <DialogContent>
                    
                        <div className="p-6">
                          <h3 className="text-lg font-medium mb-2">Retrain Agent</h3>
                          <p className="mb-4">Are you sure? This might take a minute or two depending on the size of the knowledge base.</p>
                          <div className="flex justify-end gap-3">
                            <Button variant="outline" onClick={() => setRetrainAgentModal(false)}>Cancel</Button>
                            <Button onClick={() => {
                              handleRetrainAgent();
                              setRetrainAgentModal(false);
                              if(!window.location.pathname.includes('sources')){
                                router.push(`/dashboard/agents/${agentId}/playground`);
                              }
                            }}>Confirm</Button>
                          </div>
                        </div>
                      </DialogContent>
                
                    </Dialog>
                  </div>
                </motion.div>
              {/* )} */}
            </div>
            
            
          </div>
        </div>
      )}
      {/* <Dialog
        open={confirmationModal}
        onOpenChange={setConfirmationModal}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmation</DialogTitle>
            <DialogDescription>
              Are you sure you want to proceed to the playground?
              <p className="text-sm text-muted-foreground">Press Train Agent </p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmationModal(false)}>Cancel</Button>
            <Button onClick={() => {
              onKnowledgeBaseUploaded(knowledgeBaseId);
              setConfirmationModal(false);
              router.push(`/dashboard/agents/${agentId}/playground`);
            }}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> */}

    </div>
  );
}
