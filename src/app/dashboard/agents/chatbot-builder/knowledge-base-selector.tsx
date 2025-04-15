"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { createClient } from "../../../../../supabase/client";
import { Loader2, Upload, Database } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

interface KnowledgeBase {
  id: string;
  name: string;
}

interface KnowledgeBaseSelectorProps {
  onSelect: (knowledgeBaseId: string | null) => void;
  selectedKnowledgeBaseId: string | null;
}

export default function KnowledgeBaseSelector({
  onSelect,
  selectedKnowledgeBaseId,
}: KnowledgeBaseSelectorProps) {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [organizationId, setOrganizationId] = useState<string | null>(null);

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

          // Fetch knowledge bases for this organization
          const response = await fetch(
            `${process.env.NEXT_PUBLIC_FAST_URL}/knowledge-base/organizations/${userData.organization_id}`,
            {
              headers: {
                accept: "application/json",
              },
            },
          );

          if (!response.ok) {
            throw new Error("Failed to fetch knowledge bases");
          }

          const data = await response.json();
          setKnowledgeBases(data.knowledge_bases || []);
        }
      } catch (error) {
        console.error("Error fetching knowledge bases:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrganizationAndKnowledgeBases();
  }, []);

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file || !organizationId) return;

    setIsUploading(true);
    setUploadError("");
    setUploadSuccess("");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("organization_id", organizationId);
    formData.append("urls", "");

    // Create an AbortController with a 10-minute timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 600000); // 10 minutes in milliseconds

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

      // Clear the timeout since the request completed
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error("Failed to upload knowledge base");
      }

      const data = await response.json();
      setUploadSuccess(
        `Knowledge base uploaded successfully with ID: ${data.uuid}. Processing may take a few minutes.`,
      );

      // Add the new knowledge base to the list
      setKnowledgeBases([
        ...knowledgeBases,
        {
          id: data.uuid,
          name: file.name,
        },
      ]);

      // Select the newly uploaded knowledge base
      onSelect(data.uuid);
    } catch (error: any) {
      console.error("Error uploading knowledge base:", error);
      if (error.name === "AbortError") {
        setUploadError(
          "Upload timed out after 10 minutes. Please try again with a smaller file or check your connection.",
        );
      } else {
        setUploadError("Failed to upload knowledge base. Please try again.");
      }
    } finally {
      clearTimeout(timeoutId); // Ensure timeout is cleared in all cases
      setIsUploading(false);
      // Reset the file input
      event.target.value = "";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium mb-2">Knowledge Base</h3>
        <p className="text-sm text-muted-foreground">
          Select an existing knowledge base or upload a new one to power your
          chatbot.
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-2">Loading knowledge bases...</span>
        </div>
      ) : (
        <div className="space-y-4">
          {knowledgeBases.length > 0 ? (
            <div className="space-y-4">
              <Label>Select a knowledge base</Label>
              <RadioGroup
                value={selectedKnowledgeBaseId || ""}
                onValueChange={(value) => onSelect(value || null)}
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
                    Upload a document to create your first knowledge base.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="pt-4">
            <Label htmlFor="knowledge-base-upload" className="mb-2 block">
              Upload new knowledge base
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="knowledge-base-upload"
                type="file"
                accept=".pdf,.docx,.txt,.md"
                onChange={handleFileUpload}
                disabled={isUploading}
                className="flex-1"
              />
              {isUploading && (
                <Loader2 className="h-4 w-4 animate-spin text-primary ml-2" />
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Supported formats: PDF, DOCX, TXT, MD. Note: Processing may take
              several minutes for large files.
            </p>
          </div>

          {uploadError && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative">
              {uploadError}
            </div>
          )}

          {uploadSuccess && (
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative">
              {uploadSuccess}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
