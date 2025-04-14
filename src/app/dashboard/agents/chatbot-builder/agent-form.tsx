"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "../../../../../supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Tables } from "@/types/supabase";

interface FormErrors {
  welcomeMessage?: string;
  mainPrompt?: string;
  specialInstructions?: string;
}

type Agent = Tables<"agents">;

interface AgentFormProps {
  onAgentCreated?: (agentId: string) => void;
}

export default function AgentForm({ onAgentCreated }: AgentFormProps) {
  const [welcomeMessage, setWelcomeMessage] = useState("Hello! I'm your AI assistant. How can I help you today?");
  const [mainPrompt, setMainPrompt] = useState("You are a helpful customer support agent for our e-commerce store...");
  const [specialInstructions, setSpecialInstructions] = useState("Always maintain a friendly tone. Refer users to human support for order issues...");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [existingAgents, setExistingAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch existing agents when component mounts
  useEffect(() => {
    const fetchExistingAgents = async () => {
      try {
        const supabase = createClient();

        // Get current user
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          setIsLoading(false);
          return;
        }

        // Fetch agents created by the current user
        const { data, error } = await supabase
          .from("agents")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        setExistingAgents(data || []);
      } catch (error) {
        console.error("Error fetching existing agents:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchExistingAgents();
  }, []);

  // Function to pre-populate form with selected agent data
  const populateFormWithAgent = (agent: Agent) => {
    setWelcomeMessage(agent.welcome_message);
    setMainPrompt(agent.main_prompt);
    setSpecialInstructions(agent.special_instructions);
    // Clear any existing errors or messages
    setErrors({});
    setSuccessMessage("");
    setErrorMessage("");
  };

  const validateForm = () => {
    const newErrors: FormErrors = {};
    let isValid = true;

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

      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("User not authenticated");
      }

      const { data: insertedAgent, error } = await supabase
        .from("agents")
        .insert({
          user_id: user.id,
          welcome_message: welcomeMessage,
          main_prompt: mainPrompt,
          special_instructions: specialInstructions,
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      // Reset form
      setWelcomeMessage("");
      setMainPrompt("");
      setSpecialInstructions("");
      setSuccessMessage("Agent created successfully!");

      // Refresh the list of agents
      const { data: refreshedAgents } = await supabase
        .from("agents")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (refreshedAgents) {
        setExistingAgents(refreshedAgents);
      }

      // Notify parent component about the newly created agent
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
      {/* <div>
        <h2 className="text-2xl font-bold">Create New Agent</h2>
        <p className="text-muted-foreground">
          Configure your AI agent with custom instructions and prompts
        </p>
      </div> */}

      {/* Display existing agents
      {!isLoading && existingAgents.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Your Existing Agents</h3>
          <p className="text-sm text-muted-foreground">
            Select an existing agent to use as a template for your new agent
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            {existingAgents.map((agent) => (
              <Card
                key={agent.id}
                className="cursor-pointer hover:border-primary transition-colors"
                onClick={() => populateFormWithAgent(agent)}
              >
                <CardContent className="p-4">
                  <div className="truncate font-medium">
                    {agent.welcome_message}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Created:{" "}
                    {new Date(agent.created_at || "").toLocaleDateString()}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )} */}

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

      <form
        onSubmit={handleSubmit}
        className="space-y-5 bg-card p-6 rounded-lg shadow-sm"
      >
        <div className="space-y-4">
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
              <p className="text-red-500 text-sm mt-1">
                {errors.welcomeMessage}
              </p>
            )}
            <p className="text-sm text-muted-foreground mt-1">
              This is the first message users will see when they start a
              conversation.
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
              This is the main system prompt that defines how your AI agent
              behaves.
            </p>
          </div>

          <div>
            <Label
              htmlFor="specialInstructions"
              className="text-base font-medium"
            >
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
              <p className="text-red-500 text-sm mt-1">
                {errors.specialInstructions}
              </p>
            )}
            <p className="text-sm text-muted-foreground mt-1">
              Additional instructions to guide your agent's behavior in specific
              situations.
            </p>
          </div>
        </div>

        <div className="flex justify-end mt-6">
          <Button type="submit" disabled={isSubmitting} className="px-6">
            {isSubmitting ? "Creating Agent..." : "Create Agent"}
          </Button>
        </div>
      </form>
    </div>
  );
}
