"use client";

import { useParams } from "next/navigation";
import AgentSettingsForm from "@/components/agent-settings-form";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useState } from "react";

export default function AISettingsPage() {
  const params = useParams();
  const agentId = params.id as string;
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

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
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">AI Settings</h1>
        <p className="text-muted-foreground mt-2">Configure your agent's behavior and responses</p>
      </div>

      <AgentSettingsForm
        mode="edit"
        agentId={agentId}
        onSave={() => {
          // Optionally handle save success
        }}
        showSuccessCard={false}
      />
    </div>
  );
}
