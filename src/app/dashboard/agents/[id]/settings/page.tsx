"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../../../../../supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Loader2, Save, Edit, X, ChevronDown, MessageSquare } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface Agent {
  id: string;
  name: string;
  is_active: boolean;
  auto_reply: boolean;
  language: string;
  widget_enabled: boolean;
  widget_title: string;
  widget_greeting: string;
  widget_primary_color: string;
  widget_position: string;
  widget_show_branding: boolean;
}

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "it", label: "Italian" },
  { value: "pt", label: "Portuguese" },
  { value: "nl", label: "Dutch" },
  { value: "pl", label: "Polish" },
  { value: "ru", label: "Russian" },
  { value: "ja", label: "Japanese" },
  { value: "ko", label: "Korean" },
  { value: "zh", label: "Chinese" }
];

const WIDGET_POSITIONS = [
  { value: "bottom-right", label: "Bottom Right" },
  { value: "bottom-left", label: "Bottom Left" },
];

export default function SettingsPage() {
  const params = useParams();
  const agentId = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedSettings, setEditedSettings] = useState<Partial<Agent>>({});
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
          is_active: agentData.is_active ?? true,
          auto_reply: agentData.auto_reply ?? false,
          language: agentData.language || "en",
          widget_enabled: agentData.widget_enabled ?? false,
          widget_title: agentData.widget_title || "Chat with us",
          widget_greeting: agentData.widget_greeting || "Hello! How can I help you today?",
          widget_primary_color: agentData.widget_primary_color || "#000000",
          widget_position: agentData.widget_position || "bottom-right",
          widget_show_branding: agentData.widget_show_branding ?? true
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
        .update(editedSettings)
        .eq("id", agentId);

      if (updateError) throw updateError;

      setAgent(prev => prev ? { ...prev, ...editedSettings } : null);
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
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-2">Configure your agent's behavior and appearance</p>
        </div>
        {isEditing ? (
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setIsEditing(false);
                setEditedSettings(agent || {});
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

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>General Settings</CardTitle>
            <CardDescription>
              Basic REDACTED for your agent
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Active Status</Label>
                <p className="text-sm text-muted-foreground">Enable or disable this agent</p>
              </div>
              {isEditing ? (
                <Switch
                  checked={editedSettings.is_active}
                  onCheckedChange={(checked) => setEditedSettings(prev => ({ ...prev, is_active: checked }))}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{agent?.is_active ? "Active" : "Inactive"}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Primary Language</Label>
              {isEditing ? (
                <Select
                  value={editedSettings.language}
                  onValueChange={(value) => setEditedSettings(prev => ({ ...prev, language: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a language" />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map((lang) => (
                      <SelectItem key={lang.value} value={lang.value}>
                        {lang.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {LANGUAGES.find(l => l.value === agent?.language)?.label || "English"}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Auto Reply</Label>
                <p className="text-sm text-muted-foreground">Automatically respond to user messages</p>
              </div>
              {isEditing ? (
                <Switch
                  checked={editedSettings.auto_reply}
                  onCheckedChange={(checked) => setEditedSettings(prev => ({ ...prev, auto_reply: checked }))}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{agent?.auto_reply ? "Enabled" : "Disabled"}</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Widget Settings
            </CardTitle>
            <CardDescription>
              Configure the chat widget appearance and behavior
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/5">
              <div className="space-y-1">
                <Label className="text-base">Enable Widget</Label>
                <p className="text-sm text-muted-foreground">Show the chat widget on your website</p>
              </div>
              {isEditing ? (
                <Switch
                  checked={editedSettings.widget_enabled}
                  onCheckedChange={(checked) => setEditedSettings(prev => ({ ...prev, widget_enabled: checked }))}
                  className="scale-125"
                />
              ) : (
                <div className={`px-3 py-1 rounded-full text-sm ${
                  agent?.widget_enabled 
                    ? 'bg-primary/10 text-primary'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {agent?.widget_enabled ? 'Enabled' : 'Disabled'}
                </div>
              )}
            </div>

            <AnimatePresence>
              {(isEditing ? editedSettings.widget_enabled : agent?.widget_enabled) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="border rounded-lg p-4 space-y-6">
                    <div className="flex items-center gap-2 text-sm font-medium text-primary">
                      <ChevronDown className="h-4 w-4" />
                      Widget Customization
                    </div>

                    <div className="grid gap-6">
                      <div className="space-y-2">
                        <Label>Widget Title</Label>
                        {isEditing ? (
                          <Input
                            value={editedSettings.widget_title}
                            onChange={(e) => setEditedSettings(prev => ({ ...prev, widget_title: e.target.value }))}
                            placeholder="Chat with us"
                          />
                        ) : (
                          <p className="text-sm text-muted-foreground">{agent?.widget_title}</p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label>Greeting Message</Label>
                        {isEditing ? (
                          <Input
                            value={editedSettings.widget_greeting}
                            onChange={(e) => setEditedSettings(prev => ({ ...prev, widget_greeting: e.target.value }))}
                            placeholder="Hello! How can I help you today?"
                          />
                        ) : (
                          <p className="text-sm text-muted-foreground">{agent?.widget_greeting}</p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label>Primary Color</Label>
                        {isEditing ? (
                          <div className="flex gap-2">
                            <Input
                              type="color"
                              value={editedSettings.widget_primary_color}
                              onChange={(e) => setEditedSettings(prev => ({ ...prev, widget_primary_color: e.target.value }))}
                              className="w-20 h-10 p-1"
                            />
                            <Input
                              type="text"
                              value={editedSettings.widget_primary_color}
                              onChange={(e) => setEditedSettings(prev => ({ ...prev, widget_primary_color: e.target.value }))}
                              placeholder="#000000"
                              className="flex-1"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-6 h-6 rounded border"
                              style={{ backgroundColor: agent?.widget_primary_color }}
                            />
                            <p className="text-sm text-muted-foreground">{agent?.widget_primary_color}</p>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label>Widget Position</Label>
                        {isEditing ? (
                          <Select
                            value={editedSettings.widget_position}
                            onValueChange={(value) => setEditedSettings(prev => ({ ...prev, widget_position: value }))}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select position" />
                            </SelectTrigger>
                            <SelectContent>
                              {WIDGET_POSITIONS.map((pos) => (
                                <SelectItem key={pos.value} value={pos.value}>
                                  {pos.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            {WIDGET_POSITIONS.find(p => p.value === agent?.widget_position)?.label || "Bottom Right"}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t pt-4">
                        <div className="space-y-0.5">
                          <Label>Show Branding</Label>
                          <p className="text-sm text-muted-foreground">Display "Powered by" branding in the widget</p>
                        </div>
                        {isEditing ? (
                          <Switch
                            checked={editedSettings.widget_show_branding}
                            onCheckedChange={(checked) => setEditedSettings(prev => ({ ...prev, widget_show_branding: checked }))}
                          />
                        ) : (
                          <p className="text-sm text-muted-foreground">{agent?.widget_show_branding ? "Shown" : "Hidden"}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
