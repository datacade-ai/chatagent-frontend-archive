"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "../../../../../supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Tables } from "@/types/supabase";
import { Database } from "lucide-react";

interface FormErrors {
  name?: string;
  welcomeMessage?: string;
  mainPrompt?: string;
  specialInstructions?: string;
  knowledgeBase?: string;
}

type Agent = Tables<"agents">;

interface AgentFormProps {
  onAgentCreated?: (agentId: string) => void;
  initialKnowledgeBaseId?: string;
}

export default function AgentForm({ onAgentCreated, initialKnowledgeBaseId }: AgentFormProps) {
  const [name, setName] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("Hello! I'm your AI assistant. How can I help you today?");
  const [mainPrompt, setMainPrompt] = useState("You are a helpful customer support agent for our e-commerce store...");
  const [specialInstructions, setSpecialInstructions] = useState("Always maintain a friendly tone. Refer users to human support for order issues...");
  const [selectedKnowledgeBase, setSelectedKnowledgeBase] = useState<string>(initialKnowledgeBaseId || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [existingAgents, setExistingAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [knowledgeBases, setKnowledgeBases] = useState<any[]>([]);

  // Fetch existing agents and knowledge bases when component mounts
  useEffect(() => {
    const fetchData = async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          setIsLoading(false);
          return;
        }

        // Fetch agents
        const { data: agentsData } = await supabase
          .from("agents")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        // Fetch knowledge bases
        const { data: kbData } = await supabase
          .from("knowledge_bases")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        setExistingAgents(agentsData || []);
        setKnowledgeBases(kbData || []);
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  const validateForm = () => {
    const newErrors: FormErrors = {};
    let isValid = true;

    if (!name.trim()) {
      newErrors.name = "Agent name is required";
      isValid = false;
    }

    if (!welcomeMessage.trim()) {
      newErrors.welcomeMessage = "Welcome message is required";
      isValid = false;
    }

    if (!mainPrompt.trim()) {
      newErrors.mainPrompt = "Main prompt is required";
      isValid = false;
    }

    if (!specialInstructions.trim()) {
      newErrors.specialInstructions = "Special instructions are required";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage("");
    setErrorMessage("");

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("User not authenticated");
      }

      // First insert the agent
      const { data: insertedAgent, error: agentError } = await supabase
        .from("agents")
        .insert({
          user_id: user.id,
          name: name,
          welcome_message: welcomeMessage,
          main_prompt: mainPrompt,
          special_instructions: specialInstructions,
        })
        .select()
        .single();

      if (agentError) {
        throw agentError;
      }

      
      if (selectedKnowledgeBase && insertedAgent) {
        const { error: bridgeError } = await supabase
          .from("agents_knowledge_bases")
          .insert({
            agent_id: insertedAgent.id,
            knowledge_base_id: selectedKnowledgeBase
          });

        if (bridgeError) {
          throw bridgeError;
        }
      }

      setSuccessMessage("Agent created successfully!");
      if (insertedAgent && onAgentCreated) {
        onAgentCreated(insertedAgent.id);
      }
    } catch (error) {
      console.error("Error creating agent:", error);
      setErrorMessage("Failed to create agent. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {successMessage && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          <div>
            <Label htmlFor="name" className="text-base font-medium">
              Agent Name
            </Label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Support Agent"
              className={`mt-2 w-full px-3 py-2 border rounded-md ${
                errors.name ? "border-red-500" : "border-gray-300"
              }`}
            />
            {errors.name && (
              <p className="text-red-500 text-sm mt-1">{errors.name}</p>
            )}
            <p className="text-sm text-muted-foreground mt-1">
              Give your agent a descriptive name to identify it easily.
            </p>
          </div>

          <div>
            <Label htmlFor="welcomeMessage" className="text-base font-medium">
              Welcome Message
            </Label>
            <Textarea
              id="welcomeMessage"
              value={welcomeMessage}
              onChange={(e) => setWelcomeMessage(e.target.value)}
              placeholder="Hello! I'm your AI assistant. How can I help you today?"
              className={`mt-2 ${errors.welcomeMessage ? "border-red-500" : ""}`}
              rows={3}
            />
            {errors.welcomeMessage && (
              <p className="text-red-500 text-sm mt-1">{errors.welcomeMessage}</p>
            )}
            <p className="text-sm text-muted-foreground mt-1">
              This is the first message users will see when they start a conversation.
            </p>
          </div>

          <div>
            <Label htmlFor="mainPrompt" className="text-base font-medium">
              Main Prompt
            </Label>
            <Textarea
              id="mainPrompt"
              value={mainPrompt}
              onChange={(e) => setMainPrompt(e.target.value)}
              placeholder="You are a helpful customer support agent for our e-commerce store..."
              className={`mt-2 ${errors.mainPrompt ? "border-red-500" : ""}`}
              rows={5}
            />
            {errors.mainPrompt && (
              <p className="text-red-500 text-sm mt-1">{errors.mainPrompt}</p>
            )}
            <p className="text-sm text-muted-foreground mt-1">
              This is the main system prompt that defines how your AI agent behaves.
            </p>
          </div>

          <div>
            <Label htmlFor="specialInstructions" className="text-base font-medium">
              Special Instructions
            </Label>
            <Textarea
              id="specialInstructions"
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="Always maintain a friendly tone. Refer users to human support for order issues..."
              className={`mt-2 ${errors.specialInstructions ? "border-red-500" : ""}`}
              rows={4}
            />
            {errors.specialInstructions && (
              <p className="text-red-500 text-sm mt-1">{errors.specialInstructions}</p>
            )}
            <p className="text-sm text-muted-foreground mt-1">
              Additional instructions to guide your agent's behavior in specific situations.
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating Agent..." : "Create Agent"}
          </Button>
        </div>
      </form>
    </div>
  );
}
