"use client";

import { useState, useEffect } from "react";
import dynamic from 'next/dynamic';
import AgentSettingsForm from "@/components/agent-settings-form";

interface AgentFormProps {
  onAgentCreated: (agentId: string) => void;
  initialKnowledgeBaseId?: string;
  savedState: {
    success: boolean;
    agent: {
      id: string;
      name: string;
      mainPrompt: string;
      knowledgeBaseId?: string;
    } | null;
  } | null;
  onStateChange: (state: AgentFormProps['savedState']) => void;
}

// Dynamically import AgentTalkPlayground
const AgentTalkPlayground = dynamic(() => import('./agent-talk-playground'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center p-8">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  ),
});

export default function AgentForm({ 
  onAgentCreated, 
  initialKnowledgeBaseId,
  savedState,
  onStateChange 
}: AgentFormProps) {
  return (
    <AgentSettingsForm
      mode="create"
      onAgentCreated={onAgentCreated}
      savedState={savedState}
      onStateChange={onStateChange}
      initialKnowledgeBaseId={initialKnowledgeBaseId}
    />
  );
}
