"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "../../../../../supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Tables } from "@/types/supabase";
import { Database } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ChevronDown, ChevronUp, AlertCircle } from "lucide-react";

interface FormErrors {
  name?: string;
  welcomeMessage?: string;
  mainPrompt?: string;
  specialInstructions?: string;
  knowledgeBase?: string;
}

type Agent = Tables<"agents">;

interface AgentFormProps {
  onAgentCreated: (agentId: string) => void;
  initialKnowledgeBaseId?: string;
  savedState: {
    success: boolean;
    agent: {
      id: string;
      name: string;
      welcomeMessage: string;
      mainPrompt: string;
      specialInstructions: string;
      knowledgeBaseId: string;
    } | null;
  } | null;
  onStateChange: (state: AgentFormProps['savedState']) => void;
}

export default function AgentForm({ 
  onAgentCreated, 
  initialKnowledgeBaseId,
  savedState,
  onStateChange 
}: AgentFormProps) {
  const [name, setName] = useState(savedState?.agent?.name || "");
  const [welcomeMessage, setWelcomeMessage] = useState(savedState?.agent?.welcomeMessage || "Hello! I'm your AI assistant. How can I help you today?");
  const [mainPrompt, setMainPrompt] = useState(savedState?.agent?.mainPrompt || "You are a helpful customer support agent for our e-commerce store...");
  const [specialInstructions, setSpecialInstructions] = useState(savedState?.agent?.specialInstructions || "Always maintain a friendly tone. Refer users to human support for order issues...");
  const [selectedKnowledgeBase, setSelectedKnowledgeBase] = useState<string>(savedState?.agent?.knowledgeBaseId || initialKnowledgeBaseId || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [errorMessage, setErrorMessage] = useState("");
  const [existingAgents, setExistingAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [knowledgeBases, setKnowledgeBases] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(!savedState?.success);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(true);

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
            knowledge_base_id: selectedKnowledgeBase,
            user_id: user.id
          });

        if (bridgeError) {
          throw bridgeError;
        }
      }

      // Update state with created agent
      const newState = {
        success: true,
        agent: {
          id: insertedAgent.id,
          name,
          welcomeMessage,
          mainPrompt,
          specialInstructions,
          knowledgeBaseId: selectedKnowledgeBase
        }
      };
      onStateChange(newState);
      setShowForm(false);

      if (insertedAgent) {
        onAgentCreated(insertedAgent.id);
      }
    } catch (error) {
      console.error("Error creating agent:", error);
      setErrorMessage("Failed to create agent. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const clearForm = () => {
    setName("");
    setWelcomeMessage("Hello! I'm your AI assistant. How can I help you today?");
    setMainPrompt("You are a helpful customer support agent for our e-commerce store...");
    setSpecialInstructions("Always maintain a friendly tone. Refer users to human support for order issues...");
    setErrors({});
    setErrorMessage("");
    onStateChange(null);
    setShowForm(true);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <AnimatePresence mode="wait">
        {showForm ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            {errorMessage && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2 bg-destructive/10 text-destructive px-4 py-3 rounded-lg"
              >
                <AlertCircle className="h-4 w-4" />
                {errorMessage}
              </motion.div>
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
          </motion.div>
        ) : null}

        {savedState?.success && savedState.agent && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8"
          >
            <div className="bg-card border rounded-lg overflow-hidden shadow-sm">
              <div className="bg-primary/5 border-b px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Check className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-medium">Agent Created Successfully</h3>
                      <p className="text-sm text-muted-foreground">ID: {savedState.agent.id}</p>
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

              <AnimatePresence>
                {isSummaryExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                  >
                    <div className="px-6 py-4 border-b">
                      <h4 className="font-medium text-sm text-muted-foreground mb-3">Agent Details</h4>
                      <div className="space-y-3">
                        <div className="bg-muted/10 p-3 rounded">
                          <p className="text-sm font-medium">Name</p>
                          <p className="text-sm text-muted-foreground">{savedState.agent.name}</p>
                        </div>
                        <div className="bg-muted/10 p-3 rounded">
                          <p className="text-sm font-medium">Welcome Message</p>
                          <p className="text-sm text-muted-foreground">{savedState.agent.welcomeMessage}</p>
                        </div>
                        <div className="bg-muted/10 p-3 rounded">
                          <p className="text-sm font-medium">Main Prompt</p>
                          <p className="text-sm text-muted-foreground">{savedState.agent.mainPrompt}</p>
                        </div>
                        <div className="bg-muted/10 p-3 rounded">
                          <p className="text-sm font-medium">Special Instructions</p>
                          <p className="text-sm text-muted-foreground">{savedState.agent.specialInstructions}</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="bg-muted/5 px-6 py-4 flex items-center justify-between">
                <Button
                  variant="outline"
                  onClick={clearForm}
                  className="hover:bg-primary/5"
                >
                  Create Another Agent
                </Button>
                <Button
                  onClick={() => onAgentCreated(savedState.agent!.id)}
                  className="ml-auto bg-primary hover:bg-primary/90"
                >
                  Continue to Next Step
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
