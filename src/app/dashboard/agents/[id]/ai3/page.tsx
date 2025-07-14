'use client'
import { useState, useRef, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bot, Settings, MessageSquare, GitBranch, Eye, Loader2 } from 'lucide-react';
import { PersonalitySection } from '@/components/agent-config/PersonalitySection';
import { ScenarioHandlingSection } from '@/components/agent-config/ScenarioControlSection';
import { ResponseControlSection } from '@/components/agent-config/ResponseControlSection';
import { PromptPreview } from '@/components/agent-config/PromptPreview';
import { toast } from '@/hooks/use-toast';
import { createClient } from '../../../../../../supabase/client';
import { useParams } from 'next/navigation';

interface Scenario {
  id: string;
  name: string;
  trigger: string;
  steps: Array<{
    condition: string;
    action: string;
    instruction?: string;
  }>;
}

interface PersonalityData {
  botIdentity: string;
  toneStyle: string;
  understandsLanguages: string[];
  respondsLanguages: string[];
  emojiUsage: string;
  responseLength: string;
  closingMessage: string;
  closingBehavior: string;
  customTonePrompt?: string;
  customEmojiPrompt?: string;
  customLengthPrompt?: string;
  customClosingPrompt?: string;
  customLanguagePrompt?: string;
  responseGuidelines?: string[];
  complexIssues?: string[];
  resolutionSteps?: string[];
}

const Index = () => {
  const params = useParams();
  const agentId = params.id as string;
  
  const [isModified, setIsModified] = useState(false);
  const [activeTab, setActiveTab] = useState('personality');
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [lastAutoSaved, setLastAutoSaved] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [agent, setAgent] = useState<any>(null);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [personalityData, setPersonalityData] = useState<PersonalityData>({
    botIdentity: `You are Alex, a professional customer support assistant working for TechCorp Solutions. You have 5+ years of experience in technical support and customer service. You are knowledgeable about our products, services, and company policies. Your goal is to provide helpful, accurate, and timely assistance to customers while maintaining a professional and friendly demeanor.`,
    toneStyle: 'professional',
    understandsLanguages: ['english'],
    respondsLanguages: ['english'],
    emojiUsage: 'avoid',
    responseLength: 'medium',
    closingMessage: "I'm not sure about that specific question. Let me connect you with one of our team members who can better assist you.",
    closingBehavior: 'escalate'
  });
  const [responseControlData, setResponseControlData] = useState({
    responseLength: 'medium'
  });

  // Central JSON storage
  const [mainJson, setMainJson] = useState({});
  const [mainPrompt, setMainPrompt] = useState('');

  // Fetch agent data from database
  useEffect(() => {
    const fetchAgent = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const supabase = createClient();
        
        // Get current user
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          throw new Error('User not authenticated');
        }

        // Fetch agent data
        const { data: agentData, error: agentError } = await supabase
          .from('agents')
          .select('*')
          .eq('id', agentId)
          .eq('user_id', user.id)
          .single();

        if (agentError) throw agentError;
        setAgent(agentData);

        // Parse and populate data from database
        if (agentData.json_data) {
          try {
            const configData = JSON.parse(agentData.json_data);
            
            // Update personality data from database
            if (configData.personality) {
              setPersonalityData({
                botIdentity: configData.personality.bot_identity || personalityData.botIdentity,
                toneStyle: configData.personality.tone_style || 'professional',
                understandsLanguages: configData.personality.understands_languages || configData.personality.supported_languages || ['english'],
                respondsLanguages: configData.personality.responds_languages || configData.personality.supported_languages || ['english'],
                emojiUsage: configData.personality.emoji_usage_policy || 'avoid',
                responseLength: configData.personality.response_length_preference || 'medium',
                closingMessage: configData.personality.closing_message || "I'm not sure about that specific question. Let me connect you with one of our team members who can better assist you.",
                closingBehavior: configData.personality.closing_behavior || 'escalate',
                customTonePrompt: configData.personality.custom_instructions?.tone_prompt || '',
                customEmojiPrompt: configData.personality.custom_instructions?.emoji_prompt || '',
                customLengthPrompt: configData.personality.custom_instructions?.length_prompt || '',
                customClosingPrompt: configData.personality.custom_instructions?.closing_prompt || '',
                customLanguagePrompt: configData.personality.custom_instructions?.language_prompt || '',
                responseGuidelines: configData.guidelines?.response_guidelines || [],
                complexIssues: configData.guidelines?.complex_issues || [],
                resolutionSteps: configData.guidelines?.resolution_steps || []
              });
            }
            
            // Update scenarios from database
            if (configData.scenarios && configData.scenarios.length > 0) {
              const scenariosFromDb = configData.scenarios.map((scenario: any) => ({
                id: scenario.id,
                name: scenario.name,
                trigger: scenario.trigger_description || `Customer situation related to: ${scenario.name}`,
                steps: scenario.logic_flow ? scenario.logic_flow.map((step: any) => ({
                  condition: step.condition,
                  action: step.action_type,
                  instruction: step.instruction || undefined
                })) : []
              }));
              setScenarios(scenariosFromDb);
            }
          } catch (parseError) {
            console.error('Error parsing JSON data:', parseError);
            // Keep default values if parsing fails
          }
        }
      } catch (err) {
        console.error('Error fetching agent:', err);
        setError('Failed to load agent data');
        toast({
          title: "Error",
          description: "Failed to load agent data. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    if (agentId) {
      fetchAgent();
    }
  }, [agentId]);

  // Update main JSON whenever data changes
  useEffect(() => {
    // Ensure language arrays exist and have fallbacks
    const understandsLanguages = personalityData?.understandsLanguages || ['english'];
    const respondsLanguages = personalityData?.respondsLanguages || ['english'];
    
    const updatedJson = {
      personality: {
        bot_identity: personalityData?.botIdentity || '',
        tone_style: personalityData?.toneStyle || 'professional',
        understands_languages: understandsLanguages,
        responds_languages: respondsLanguages,
        emoji_usage_policy: personalityData?.emojiUsage || 'avoid',
        response_length_preference: personalityData?.responseLength || 'medium',
        closing_message: personalityData?.closingMessage || '',
        closing_behavior: personalityData?.closingBehavior || 'escalate',
        custom_instructions: {
          tone_prompt: personalityData?.customTonePrompt || null,
          emoji_prompt: personalityData?.customEmojiPrompt || null,
          length_prompt: personalityData?.customLengthPrompt || null,
          closing_prompt: personalityData?.customClosingPrompt || null,
          language_prompt: personalityData?.customLanguagePrompt || null
        }
      },
      guidelines: {
        response_guidelines: personalityData?.responseGuidelines || [],
        complex_issues: personalityData?.complexIssues || [],
        resolution_steps: personalityData?.resolutionSteps || []
      },
      scenarios: scenarios.map(scenario => ({
        id: scenario.id,
        name: scenario.name,
        trigger_description: scenario.trigger,
        logic_flow: scenario.steps.map(step => ({
          condition: step.condition,
          action_type: step.action,
          instruction: step.instruction || null
        }))
      })),
      metadata: {
        total_scenarios: scenarios.length,
        last_updated: new Date().toISOString(),
        configuration_version: "1.0"
      }
    };

    setMainJson(updatedJson);

    // Generate prompt by calling the API (with debounce to prevent spam)
    const generatePromptTimer = setTimeout(async () => {
      try {
        const response = await fetch('/api/misc/get-prompt', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updatedJson),
        });

        if (!response.ok) {
          throw new Error('Failed to generate prompt');
        }

        const result = await response.json();
        if (result.success && result.prompt) {
          setMainPrompt(result.prompt);
        } else {
          console.error('Error generating prompt:', result.error);
          // Fallback to a basic REDACTED if API fails
          setMainPrompt(`# AI Assistant Configuration\n\nConfiguration data: ${JSON.stringify(updatedJson, null, 2)}`);
        }
      } catch (error) {
        console.error('Error calling get-prompt API:', error);
        // Fallback to a basic REDACTED if API fails
        setMainPrompt(`# AI Assistant Configuration\n\nConfiguration data: ${JSON.stringify(updatedJson, null, 2)}`);
      }
    }, 2000); // Wait 2 seconds after user stops typing before calling expensive API

    // Clean up the timer if user makes more changes
    return () => clearTimeout(generatePromptTimer);

    // Log to console for debugging
    console.log('Main JSON:', updatedJson);
  }, [personalityData, scenarios]);

  const handleSave = useCallback(async (isAutoSave = false) => {
    if (!agent) return;
    
    try {
      if (isAutoSave) {
        setIsAutoSaving(true);
      } else {
        setIsSaving(true);
      }
      
      const supabase = createClient();
      console.log('mainJson', mainJson);

      // Update the agent with new data
      const { error: updateError } = await supabase
        .from('agents')
        .update({
          // json_data: mainJson,
          json_data: mainJson,
          main_prompt: mainPrompt
        })
        .eq('id', agentId);

      if (updateError) throw updateError;

      if (isAutoSave) {
        setLastAutoSaved(new Date());
        // Don't show toast for auto-save to avoid spam
      } else {
        toast({
          title: "Configuration Saved",
          description: "Your AI agent settings have been updated successfully.",
        });
      }
      setIsModified(false);
    } catch (err) {
      console.error('Error saving agent:', err);
      if (!isAutoSave) {
        toast({
          title: "Error",
          description: "Failed to save agent configuration. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      if (isAutoSave) {
        setIsAutoSaving(false);
      } else {
        setIsSaving(false);
      }
    }
  }, [agent, mainJson, mainPrompt, agentId]);

  // Auto-save functionality with debounce
  useEffect(() => {
    if (!isModified || !agent) return;

    const autoSaveTimer = setTimeout(() => {
      handleSave(true); // true indicates this is an auto-save
    }, 3000); // Auto-save after 3 seconds of no changes

    return () => clearTimeout(autoSaveTimer);
  }, [isModified, agent, handleSave]);

  const handleReset = () => {
    toast({
      title: "Settings Reset",
      description: "All configurations have been reset to default values.",
      variant: "destructive",
    });
    setIsModified(false);
  };

  const handlePersonalityDataChange = useCallback((data: PersonalityData) => {
    setPersonalityData(data);
  }, []);

  const handleModify = useCallback(() => {
    setIsModified(true);
  }, []);

  const tabData = [
    { id: 'personality', label: 'Personality & Identity', icon: Bot, color: 'text-blue-600' },
    // { id: 'response', label: 'Response Control', icon: MessageSquare, color: 'text-purple-600' },
    // { id: 'scenarios', label: 'Smart Scenarios', icon: GitBranch, color: 'text-green-600' },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="max-w-6xl mx-auto h-screen">
          <div className="flex items-center justify-center py-12">
            <div className="text-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-black mx-auto" />
              <p className="text-gray-600">Loading agent configuration...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-center py-12">
            <div className="text-center space-y-4">
              <p className="text-red-600">{error}</p>
              <Button onClick={() => window.location.reload()}>
                Retry
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              {/* <div className="bg-blue-100 p-3 rounded-lg">
                <Bot className="h-8 w-8 text-blue-600" />
              </div> */}
              <div>
                <h1 className="text-3xl font-bold text-gray-900">
                  {agent?.name ? `${agent.name} - AI Configuration` : 'AI Assistant Setup'}
                </h1>
                <p className="text-gray-600 mt-0">Configure how your AI assistant helps customers</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-3 min-w-0 flex-shrink-0">
              {/* Auto-save status with fixed width container */}
              <div className="w-32 flex justify-end">
                {isAutoSaving && (
                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 whitespace-nowrap">
                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    auto-saving...
                  </Badge>
                )}
                {lastAutoSaved && !isModified && !isAutoSaving && (
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 whitespace-nowrap">
                    Saved
                  </Badge>
                )}
                {isModified && !isAutoSaving && (
                  <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 whitespace-nowrap">
                    auto-saving...
                  </Badge>
                )}
              </div>
              
              <Button 
                variant="outline" 
                onClick={() => setShowPromptPreview(true)}
                className="flex items-center gap-2 h-10 px-4 whitespace-nowrap"
              >
                <Eye className="h-4 w-4" />
                Preview Prompt
              </Button>
              
              {/* <Button 
                onClick={() => handleSave(false)} 
                disabled={isSaving || isAutoSaving} 
                className="bg-blue-600 hover:bg-blue-700 h-10 px-4 whitespace-nowrap min-w-[100px]"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  'Save Now'
                )}
              </Button> */}
            </div>
          </div>
        </div>

        {/* Main Configuration Panel */}
        <Card className="shadow-sm border-sm">
          <CardContent className="p-0">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              {/* <div className="border-b bg-gray-50/50">
                <TabsList className="grid w-full grid-cols-1 gap-4 h-auto p-1 bg-transparent">
                  {tabData.map((tab) => (
                    <TabsTrigger
                      key={tab.id}
                      value={tab.id}
                      className="flex flex-col items-center space-y-2 py-4 px-4 bg-transparent data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border rounded-lg transition-all"
                    >
                      <tab.icon className={`h-6 w-6 ${tab.color}`} />
                      <span className="text-sm font-medium text-center">{tab.label}</span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div> */}

              <div className="p-8">
                <TabsContent value="personality" className="mt-0">
                  <PersonalitySection 
                    onModify={handleModify} 
                    onDataChange={handlePersonalityDataChange}
                    currentData={personalityData}
                  />
                </TabsContent>

                {/* <TabsContent value="response" className="mt-0">
                  <ResponseControlSection 
                    onModify={() => setIsModified(true)}
                  />
                </TabsContent> */}

                <TabsContent value="scenarios" className="mt-0">
                  <ScenarioHandlingSection 
                    onModify={() => setIsModified(true)}
                    onScenariosChange={setScenarios}
                    currentScenarios={scenarios}
                  />
                </TabsContent>
              </div>
            </Tabs>
          </CardContent>
        </Card>

        {/* Prompt Preview Modal */}
        <PromptPreview 
          isOpen={showPromptPreview} 
          onClose={() => setShowPromptPreview(false)}
          onModify={() => setIsModified(true)}
          scenarios={scenarios}
          personalityData={personalityData}
          mainJson={mainJson}
          mainPrompt={mainPrompt}
        />
      </div>
    </div>
  );
};

export default Index;