"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { createClient } from "../../../../../supabase/client";
import { Loader2, Upload, Database } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

interface KnowledgeBase {
  id: string;
  name: string;
  summary?: string;
}

interface KnowledgeBaseFormProps {
  onKnowledgeBaseUploaded?: (knowledgeBaseId: string) => void;
}

export default function KnowledgeBaseForm({
  onKnowledgeBaseUploaded,
}: KnowledgeBaseFormProps) {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [selectedKnowledgeBaseId, setSelectedKnowledgeBaseId] = useState<
    string | null
  >(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [urls, setUrls] = useState<string>("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadSummary, setUploadSummary] = useState<string>("");

  // When a knowledge base is selected from the list, notify parent component
  useEffect(() => {
    if (selectedKnowledgeBaseId && onKnowledgeBaseUploaded) {
      onKnowledgeBaseUploaded(selectedKnowledgeBaseId);
    }
  }, [selectedKnowledgeBaseId, onKnowledgeBaseUploaded]);

  useEffect(() => {
    const fetchOrganizationAndKnowledgeBases = async () => {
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

          // Fetch knowledge bases for this organization from Supabase
          const { data: knowledgeBasesData, error: knowledgeBasesError } =
            await supabase
              .from("knowledge_bases")
              .select("id, name")
              .eq("organization_id", userData.organization_id);

          if (knowledgeBasesError) {
            throw knowledgeBasesError;
          }

          setKnowledgeBases(knowledgeBasesData || []);
        }
      } catch (error) {
        console.error("Error fetching knowledge bases:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrganizationAndKnowledgeBases();
  }, []);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    setSelectedFiles(files);
  };

  const handleUpload = async () => {
    if ((!selectedFiles.length && !urls.trim()) || !organizationId) return;

    setIsUploading(true);
    setUploadError("");
    setUploadSuccess("");
    setUploadSummary("");

    const formData = new FormData();
    formData.append("organization_id", organizationId);
    formData.append("urls", urls);

    // Append all selected files
    selectedFiles.forEach((file) => {
      formData.append("file", file);
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_FAST_URL}/knowledge-base/upload`,
        {
          method: "POST",
          headers: {
            accept: "application/json",
          },
          body: formData,
          signal: controller.signal,
        },
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error("Failed to upload knowledge base");
      }

      const data = await response.json();

      // Store the knowledge base in Supabase
      if (data.uuid && organizationId && userId) {
        const supabase = createClient();
        const { error: insertError } = await supabase
          .from("knowledge_bases")
          .insert({
            id: data.uuid,
            organization_id: organizationId,
            user_id: userId,
            name: selectedFiles.length > 0 ? selectedFiles[0].name : "URL Knowledge Base",
            summary: data.summary,
          });

        if (insertError) {
          console.error("Error storing knowledge base in database:", insertError);
        }
      }

      setUploadSuccess(`Knowledge base uploaded successfully with ID: ${data.uuid}`);
      setUploadSummary(data.summary);

      // Add the new knowledge base to the list
      setKnowledgeBases([
        ...knowledgeBases,
        {
          id: data.uuid,
          name: selectedFiles.length > 0 ? selectedFiles[0].name : "URL Knowledge Base",
          summary: data.summary,
        },
      ]);

      // Select the newly uploaded knowledge base
      setSelectedKnowledgeBaseId(data.uuid);

      // Notify parent component
      if (onKnowledgeBaseUploaded) {
        onKnowledgeBaseUploaded(data.uuid);
      }

      // Reset form
      setSelectedFiles([]);
      setUrls("");
    } catch (error: any) {
      console.error("Error uploading knowledge base:", error);
      if (error.name === "AbortError") {
        setUploadError(
          "Upload timed out after 10 minutes. Please try again with smaller files or check your connection.",
        );
      } else {
        setUploadError("Failed to upload knowledge base. Please try again.");
      }
    } finally {
      clearTimeout(timeoutId);
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* <div>
        <h2 className="text-2xl font-bold">Knowledge Base Management</h2>
        <p className="text-muted-foreground">
          Upload and manage knowledge bases to power your AI chatbot
        </p>
      </div> */}

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-2">Loading knowledge bases...</span>
        </div>
      ) : (
        <div className="space-y-4">
          {knowledgeBases.length > 0 ? (
            <div className="space-y-4">
              <Label>Your knowledge bases</Label>
              <RadioGroup
                value={selectedKnowledgeBaseId || ""}
                onValueChange={(value) =>
                  setSelectedKnowledgeBaseId(value || null)
                }
                className="space-y-2"
              >
                {knowledgeBases.map((kb) => (
                  <div key={kb.id} className="flex items-center space-x-2">
                    <RadioGroupItem value={kb.id} id={kb.id} />
                    <Label htmlFor={kb.id} className="cursor-pointer">
                      {kb.name}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center text-center p-4">
                  <Database className="h-10 w-10 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium">
                    No knowledge bases found
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 mb-4">
                    Upload documents or add URLs to create your first knowledge base.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="pt-4 space-y-4">
            <div>
              <Label htmlFor="knowledge-base-upload" className="mb-2 block">
                Upload documents
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="knowledge-base-upload"
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={handleFileSelect}
                  multiple
                  disabled={isUploading}
                  className="flex-1"
                />
                {isUploading && (
                  <Loader2 className="h-4 w-4 animate-spin text-primary ml-2" />
                )}
              </div>
              {selectedFiles.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm font-medium">Selected files:</p>
                  <ul className="text-sm text-muted-foreground list-disc list-inside">
                    {selectedFiles.map((file, index) => (
                      <li key={index}>{file.name}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="urls" className="mb-2 block">
                Add URLs (comma-separated)
              </Label>
              <Textarea
                id="urls"
                value={urls}
                onChange={(e) => setUrls(e.target.value)}
                placeholder="https://example.invalid https://example.invalid"
                disabled={isUploading}
                className="min-h-[100px]"
              />
            </div>

            <Button
              onClick={handleUpload}
              disabled={isUploading || (!selectedFiles.length && !urls.trim())}
              className="w-full"
            >
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                "Upload Knowledge Base"
              )}
            </Button>

            <p className="text-xs text-muted-foreground">
              Supported formats: PDF, DOCX, TXT, MD. Note: Processing may take several minutes for large files.
            </p>
          </div>

          {uploadError && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative">
              {uploadError}
            </div>
          )}

          {uploadSuccess && (
            <div className="space-y-4">
              <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative">
                {uploadSuccess}
              </div>
              {uploadSummary && (
                <div className="bg-blue-50 border border-blue-200 text-blue-700 px-4 py-3 rounded relative">
                  <h4 className="font-medium mb-2">Summary:</h4>
                  <p className="text-sm">{uploadSummary}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
