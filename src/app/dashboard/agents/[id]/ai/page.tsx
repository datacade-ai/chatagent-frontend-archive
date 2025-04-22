"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../../../supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Save, Edit, X, Check, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";

interface Agent {
  id: string;
  name: string;
  welcome_message: string;
  special_instructions: string;
  main_prompt: string;
}

export default function AISettingsPage() {
  const params = useParams();
  const agentId = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedSettings, setEditedSettings] = useState({
    welcome_message: "",
    special_instructions: "",
    main_prompt: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchAgent = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const supabase = createClient();
        const { data: agentData, error: agentError } = await supabase
          .from("agents")
          .select("*")
          .eq("id", agentId)
          .single();

        if (agentError) throw agentError;

        setAgent(agentData);
        setEditedSettings({
          welcome_message: agentData.welcome_message || "",
          special_instructions: agentData.special_instructions || "",
          main_prompt: agentData.main_prompt || ""
        });
      } catch (err) {
        console.error("Error fetching agent:", err);
        setError("Failed to load agent settings");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAgent();
  }, [agentId]);

  const handleSave = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("agents")
        .update({
          welcome_message: editedSettings.welcome_message,
          special_instructions: editedSettings.special_instructions,
          main_prompt: editedSettings.main_prompt
        })
        .eq("id", agentId);

      if (updateError) throw updateError;

      setAgent(prev => prev ? {
        ...prev,
        ...editedSettings
      } : null);
      
      setIsEditing(false);
    } catch (err) {
      console.error("Error updating agent settings:", err);
      setError("Failed to update agent settings");
    } finally {
      setIsSubmitting(false);
    }
  };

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
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Settings</h1>
          <p className="text-muted-foreground mt-2">Configure your agent's behavior and responses</p>
        </div>
        {isEditing ? (
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setIsEditing(false);
                setEditedSettings({
                  welcome_message: agent?.welcome_message || "",
                  special_instructions: agent?.special_instructions || "",
                  main_prompt: agent?.main_prompt || ""
                });
              }}
            >
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        ) : (
          <Button onClick={() => setIsEditing(true)} className="bg-primary hover:bg-primary/90">
            <Edit className="h-4 w-4 mr-2" />
            Edit Settings
          </Button>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={isEditing ? 'edit' : 'view'}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
        >
          {isEditing ? (
            <>
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Welcome Message</CardTitle>
                  <CardDescription>
                    The initial message shown to users when they start a conversation
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={editedSettings.welcome_message}
                    onChange={(e) => setEditedSettings(prev => ({
                      ...prev,
                      welcome_message: e.target.value
                    }))}
                    placeholder="Hello! I'm your AI assistant. How can I help you today?"
                    className="min-h-[100px] resize-none"
                  />
                </CardContent>
              </Card>

              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Special Instructions</CardTitle>
                  <CardDescription>
                    Specific guidelines for how the agent should behave
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={editedSettings.special_instructions}
                    onChange={(e) => setEditedSettings(prev => ({
                      ...prev,
                      special_instructions: e.target.value
                    }))}
                    placeholder="Always maintain a friendly tone. Refer users to human support for order issues..."
                    className="min-h-[150px] resize-none"
                  />
                </CardContent>
              </Card>

              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Main Prompt</CardTitle>
                  <CardDescription>
                    The primary prompt that defines the agent's behavior and capabilities
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={editedSettings.main_prompt}
                    onChange={(e) => setEditedSettings(prev => ({
                      ...prev,
                      main_prompt: e.target.value
                    }))}
                    placeholder="You are a helpful customer support agent for our e-commerce store..."
                    className="min-h-[200px] resize-none"
                  />
                </CardContent>
              </Card>
            </>
          ) : (
            <>
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Welcome Message</CardTitle>
                  <CardDescription>
                    The initial message shown to users when they start a conversation
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="bg-muted/10 p-4 rounded-lg">
                    <p className="text-sm whitespace-pre-wrap">
                      {agent?.welcome_message || "No welcome message set"}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Special Instructions</CardTitle>
                  <CardDescription>
                    Specific guidelines for how the agent should behave
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="bg-muted/10 p-4 rounded-lg">
                    <p className="text-sm whitespace-pre-wrap">
                      {agent?.special_instructions || "No special instructions set"}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>Main Prompt</CardTitle>
                  <CardDescription>
                    The primary prompt that defines the agent's behavior and capabilities
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="bg-muted/10 p-4 rounded-lg">
                    <p className="text-sm whitespace-pre-wrap">
                      {agent?.main_prompt || "No main prompt set"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
