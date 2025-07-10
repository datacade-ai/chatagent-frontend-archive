'use client';
import { useState, useRef, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { createClient } from '../../../../../../supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bot, Settings, MessageSquare, GitBranch, Eye, Loader2 } from 'lucide-react';
import { PersonalitySection } from '@/components/agent-config/PersonalitySection';
import { ScenarioHandlingSection } from '@/components/agent-config/ScenarioControlSection';
import { PromptPreview, PromptPreviewRef } from '@/components/agent-config/PromptPreview';
import { toast } from '@/hooks/use-toast';

interface Scenario {
  id: string;
  name: string;
  trigger: string;
  steps: Array<{
    action: string;
    instruction?: string;
  }>;
}

const Index = () => {
  const params = useParams();
  const agentId = params.id as string;
  
  const [isModified, setIsModified] = useState(false);
  const [activeTab, setActiveTab] = useState('personality');
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [personalityData, setPersonalityData] = useState({
    botIdentity: `You are Alex, a professional customer support assistant working for TechCorp Solutions. You have 5+ years of experience in technical support and customer service. You are knowledgeable about our products, services, and company policies. Your goal is to provide helpful, accurate, and timely assistance to customers while maintaining a professional and friendly demeanor.`,
    toneStyle: 'professional',
    understandsLanguages: ['english'],
    respondsLanguages: ['english'],
    emojiUsage: 'avoid',
    responseLength: 'medium'
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualPrompt, setManualPrompt] = useState<string | null>(null);

  const promptPreviewRef = useRef<PromptPreviewRef | null>(null);

  // Fetch agent data on component mount
  useEffect(() => {
    const fetchAgentData = async () => {
      if (!agentId) return;
      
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

        // Parse existing json_data if it exists
        if (agentData.json_data) {
          const configData = agentData.json_data;
          
          // Update personality data if it exists in json_data
          if (configData.personalityData) {
            setPersonalityData(configData.personalityData);
          }
          
          // Update scenarios if they exist in json_data
          if (configData.scenarios && configData.scenarios.length > 0) {
            setScenarios(configData.scenarios);
          }
          
          // Restore manual prompt if it exists
          if (configData.hasManualPromptChanges && configData.manualPrompt) {
            setManualPrompt(configData.manualPrompt);
          }
        }
      } catch (err) {
        console.error("Error fetching agent data:", err);
        setError("Failed to load agent settings");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAgentData();
  }, [agentId]);

  const handleSave = async () => {
    if (!agentId) return;
    
    setIsSaving(true);
    setError(null);
    
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("User not authenticated");
      }

      // Get the final prompt (either edited or generated) using PromptPreview's getFinalPrompt method
      const finalPrompt = promptPreviewRef.current?.getFinalPrompt() || '';
      const hasManualChanges = promptPreviewRef.current?.hasManualChanges() || false;
      
      // Create the JSON data object with all configuration
      const configJsonData = {
        personalityData,
        scenarios,
        hasManualPromptChanges: hasManualChanges,
        manualPrompt: hasManualChanges ? finalPrompt : null,
        lastUpdated: new Date().toISOString(),
        updatedBy: user.id
      };

      // Update the agent in the database
      const { error: updateError } = await supabase
        .from("agents")
        .update({
          main_prompt: finalPrompt,
          json_data: configJsonData
        })
        .eq("id", agentId);

      if (updateError) throw updateError;

      toast({
        title: "Configuration Saved",
        description: "Your AI agent settings have been updated successfully.",
      });
      setIsModified(false);
      
      // Update manual prompt state based on whether there are manual changes
      if (hasManualChanges) {
        setManualPrompt(finalPrompt);
      } else {
        setManualPrompt(null);
      }
    } catch (error) {
      console.error("Error saving agent configuration:", error);
      setError("Failed to save agent configuration. Please try again.");
      toast({
        title: "Save Failed",
        description: "Failed to save your agent configuration. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setPersonalityData({
      botIdentity: `You are Alex, a professional customer support assistant working for TechCorp Solutions. You have 5+ years of experience in technical support and customer service. You are knowledgeable about our products, services, and company policies. Your goal is to provide helpful, accurate, and timely assistance to customers while maintaining a professional and friendly demeanor.`,
      toneStyle: 'professional',
      understandsLanguages: ['english'],
      respondsLanguages: ['english'],
      emojiUsage: 'avoid',
      responseLength: 'medium'
    });
    setScenarios([]);
    setManualPrompt(null);
    setIsModified(false);
    toast({
      title: "Settings Reset",
      description: "All configurations have been reset to default values.",
      variant: "destructive",
    });
  };

  const tabData = [
    { id: 'personality', label: 'Personality & Response', icon: Bot, color: 'text-blue-600' },
    { id: 'scenarios', label: 'Smart Scenarios', icon: GitBranch, color: 'text-green-600' },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <h3 className="text-red-800 font-medium">Error</h3>
            <p className="text-red-600 mt-1">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">AI Assistant Setup</h1>
                <p className="text-gray-600 mt-1">Configure how your AI assistant helps customers</p>
              </div>
            </div>
           
            <div className="flex items-center space-x-3">
              {isModified && (
                <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                  Unsaved Changes
                </Badge>
              )}
              <Button
                variant="outline"
                onClick={() => setShowPromptPreview(true)}
                className="flex items-center gap-2"
              >
                <Eye className="h-4 w-4" />
                Preview Prompt
              </Button>
              <Button variant="outline" onClick={handleReset} disabled={!isModified}>
                Reset
              </Button>
              <Button 
                onClick={handleSave} 
                disabled={!isModified || isSaving} 
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Main Configuration Panel */}
        <Card className="shadow-none bg-white">
          <CardContent className="p-0 border border-gray-100 shadow-none">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full shadow-none">
              <div className="border-b bg-gray-50">
                <TabsList className="grid w-full grid-cols-2 h-auto p-1 bg-transparent">
                  {tabData.map((tab) => (
                    <TabsTrigger
                      key={tab.id}
                      value={tab.id}
                      className="flex flex-col items-center space-y-2 py-4 px-4 bg-gray-100 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-lg transition-all"
                    >
                      <tab.icon className={`h-6 w-6 ${tab.color}`} />
                      <span className="text-sm font-medium text-center">{tab.label}</span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>

              <div className="p-8">
                <TabsContent value="personality" className="mt-0">
                  <PersonalitySection
                    onModify={() => setIsModified(true)}
                    onDataChange={setPersonalityData}
                    initialData={personalityData}
                  />
                </TabsContent>

                <TabsContent value="scenarios" className="mt-0">
                  <ScenarioHandlingSection
                    onModify={() => setIsModified(true)}
                    onScenariosChange={setScenarios}
                    initialScenarios={scenarios}
                  />
                </TabsContent>
              </div>
            </Tabs>
          </CardContent>
        </Card>

        {/* Prompt Preview Modal */}
        <PromptPreview
          ref={promptPreviewRef}
          isOpen={showPromptPreview}
          onClose={() => setShowPromptPreview(false)}
          onModify={() => setIsModified(true)}
          scenarios={scenarios}
          personalityData={personalityData}
          initialManualPrompt={manualPrompt}
        />
      </div>
    </div>
  );
};

export default Index;

	
