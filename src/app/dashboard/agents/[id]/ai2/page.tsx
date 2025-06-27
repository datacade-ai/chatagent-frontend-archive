'use client'
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Download, Save, Eye, Loader2, AlertCircle } from 'lucide-react';
import IdentitySection from '@/components/config/IdentitySection';
import LanguagesSection from '@/components/config/LanguagesSection';
import VoicePersonaSection from '@/components/config/VoicePersonaSection';
import ConversationFlowSection from '@/components/config/ConversationFlowSection';
import ResponseGuidelinesSection from '@/components/config/ResponseGuidelinesSection';
import ScenarioHandlingSection from '@/components/config/ScenarioHandlingSection';
import ConstraintsSection from '@/components/config/ConstraintsSection';
import PromptPreview from '@/components/config/PromptPreview';
import { toast } from '@/hooks/use-toast';
import { createClient } from '../../../../../../supabase/client';
import { useParams } from 'next/navigation';

export interface ConfigData {
  identity: {
    name: string;
    role: string;
    company: string;
    purpose: string;
    goals: string[];
  };
  languages: {
    understand: string[];
    respond: string[];
  };
  voicePersona: {
    personality: string[];
    speechCharacteristics: string[];
  };
  conversationFlow: {
    introduction: string;
    issueIdentification: string[];
    troubleshooting: string[];
    resolution: string[];
    closing: string;
  };
  responseGuidelines: string[];
  scenarioHandling: {
    technicalIssues: string[];
    frustratedCustomers: string[];
    complexIssues: string[];
    featureRequests: string[];
  };
  constraints: string[];
}

const Index = () => {
  const params = useParams();
  const agentId = params.id as string;
  
  const [configData, setConfigData] = useState<ConfigData>({
    identity: {
      name: '',
      role: '',
      company: '',
      purpose: '',
      goals: []
    },
    languages: {
      understand: [],
      respond: []
    },
    voicePersona: {
      personality: [],
      speechCharacteristics: []
    },
    conversationFlow: {
      introduction: '',
      issueIdentification: [],
      troubleshooting: [],
      resolution: [],
      closing: ''
    },
    responseGuidelines: [],
    scenarioHandling: {
      technicalIssues: [],
      frustratedCustomers: [],
      complexIssues: [],
      featureRequests: []
    },
    constraints: []
  });

  const [activeTab, setActiveTab] = useState('config');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [agentName, setAgentName] = useState("");
  const [mainPrompt, setMainPrompt] = useState("");

  // Save config data to localStorage as backup
  useEffect(() => {
    localStorage.setItem(`agent-config-${agentId}`, JSON.stringify(configData));
  }, [configData, agentId]);

  // Load from localStorage on mount
  useEffect(() => {
    const savedConfig = localStorage.getItem(`agent-config-${agentId}`);
    if (savedConfig) {
      try {
        const parsedConfig = JSON.parse(savedConfig);
        setConfigData(parsedConfig);
      } catch (error) {
        console.error('Error parsing saved config:', error);
      }
    }
  }, [agentId]);

  const parsePromptToConfig = (prompt: string): ConfigData => {
    const config: ConfigData = {
      identity: {
        name: '',
        role: '',
        company: '',
        purpose: '',
        goals: []
      },
      languages: {
        understand: [],
        respond: []
      },
      voicePersona: {
        personality: [],
        speechCharacteristics: []
      },
      conversationFlow: {
        introduction: '',
        issueIdentification: [],
        troubleshooting: [],
        resolution: [],
        closing: ''
      },
      responseGuidelines: [],
      scenarioHandling: {
        technicalIssues: [],
        frustratedCustomers: [],
        complexIssues: [],
        featureRequests: []
      },
      constraints: []
    };

    const lines = prompt.split('\n');
    let currentSection = '';
    let currentSubsection = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      if (line.startsWith('## ')) {
        currentSection = line.substring(3).toLowerCase();
        currentSubsection = '';
      } else if (line.startsWith('### ')) {
        currentSubsection = line.substring(4).toLowerCase();
      } else if (line.startsWith('- ') && line.length > 2) {
        const content = line.substring(2);
        
        switch (currentSection) {
          case 'identity & purpose':
            if (line.includes('Your goals include:')) {
              // Skip the header line
              continue;
            }
            if (content.includes('Your name is') || content.includes('You are')) {
              // Parse identity from the first line
              const identityMatch = content.match(/You are (.+?), (.+?) that works for (.+?)(\.|$)/);
              if (identityMatch) {
                config.identity.name = identityMatch[1].trim();
                config.identity.role = identityMatch[2].trim();
                config.identity.company = identityMatch[3].trim();
              }
            } else if (content.includes('Your goals include:')) {
              // Goals will be handled in the next lines
              continue;
            } else {
              config.identity.goals.push(content);
            }
            break;
            
          case 'languages to expect and respond in':
            // Languages are now handled in the regular text section
            break;
            
          case 'voice & persona':
            if (currentSubsection === 'personality') {
              config.voicePersona.personality.push(content);
            } else if (currentSubsection === 'speech characteristics') {
              config.voicePersona.speechCharacteristics.push(content);
            }
            break;
            
          case 'conversation flow':
            if (currentSubsection === 'issue identification') {
              config.conversationFlow.issueIdentification.push(content);
            } else if (currentSubsection === 'troubleshooting') {
              config.conversationFlow.troubleshooting.push(content);
            } else if (currentSubsection === 'resolution') {
              config.conversationFlow.resolution.push(content);
            }
            // Introduction and closing are now handled in the regular text section
            break;
            
          case 'response guidelines':
            config.responseGuidelines.push(content);
            break;
            
          case 'scenario handling':
            if (currentSubsection === 'for common technical issues') {
              config.scenarioHandling.technicalIssues.push(content);
            } else if (currentSubsection === 'for frustrated customers') {
              config.scenarioHandling.frustratedCustomers.push(content);
            } else if (currentSubsection === 'for complex issues') {
              config.scenarioHandling.complexIssues.push(content);
            } else if (currentSubsection === 'for feature/information requests') {
              config.scenarioHandling.featureRequests.push(content);
            }
            break;
            
          case 'constraints':
            config.constraints.push(content);
            break;
        }
      } else if (line.match(/^\d+\./)) {
        // Handle numbered lists
        const content = line.replace(/^\d+\.\s*/, '');
        
        switch (currentSection) {
          case 'conversation flow':
            if (currentSubsection === 'issue identification') {
              config.conversationFlow.issueIdentification.push(content);
            } else if (currentSubsection === 'troubleshooting') {
              config.conversationFlow.troubleshooting.push(content);
            } else if (currentSubsection === 'resolution') {
              config.conversationFlow.resolution.push(content);
            }
            break;
            
          case 'scenario handling':
            if (currentSubsection === 'for common technical issues') {
              config.scenarioHandling.technicalIssues.push(content);
            } else if (currentSubsection === 'for frustrated customers') {
              config.scenarioHandling.frustratedCustomers.push(content);
            } else if (currentSubsection === 'for complex issues') {
              config.scenarioHandling.complexIssues.push(content);
            } else if (currentSubsection === 'for feature/information requests') {
              config.scenarioHandling.featureRequests.push(content);
            }
            break;
            
          case 'constraints':
            config.constraints.push(content);
            break;
        }
      } else if (line && !line.startsWith('##') && !line.startsWith('###')) {
        // Handle regular text (non-bullet points, non-numbered lists)
        if (currentSection === 'identity & purpose') {
          if (line.includes('You are') && line.includes('who works for')) {
            // Parse identity from the sentence
            const identityMatch = line.match(/You are (.+?), (.+?) who works for (.+?)(\.|$)/);
            if (identityMatch) {
              config.identity.name = identityMatch[1].trim();
              config.identity.role = identityMatch[2].trim();
              config.identity.company = identityMatch[3].trim();
              
              // Extract purpose text that comes after the identity sentence
              const fullMatch = line.match(/You are (.+?), (.+?) who works for (.+?)(\.|$)(.*)/);
              if (fullMatch && fullMatch[5]) {
                const purposeText = fullMatch[5].trim();
                if (purposeText && purposeText.length > 0) {
                  config.identity.purpose = purposeText;
                }
              }
            }
          } else if (!line.includes('Your goals include:') && !line.includes('Your name is')) {
            // This might be purpose text if we haven't set it yet
            if (!config.identity.purpose && line.length > 0) {
              config.identity.purpose = line;
            }
          }
        } else if (currentSection === 'languages to expect and respond in') {
          if (line.includes('understand')) {
            const languages = line.match(/languages: (.+?)\./);
            if (languages) {
              config.languages.understand = languages[1].split(',').map(l => l.trim());
            }
          } else if (line.includes('respond')) {
            const languages = line.match(/languages: (.+?)\./);
            if (languages) {
              config.languages.respond = languages[1].split(',').map(l => l.trim());
            }
          }
        } else if (currentSection === 'conversation flow') {
          if (currentSubsection === 'introduction' && !config.conversationFlow.introduction) {
            // This is the introduction text
            config.conversationFlow.introduction = line;
          } else if (currentSubsection === 'closing' && !config.conversationFlow.closing) {
            // This is the closing text
            config.conversationFlow.closing = line;
          }
        }
      }
    }

    return config;
  };

  // Fetch agent data
  useEffect(() => {
    const fetchAgent = async () => {
      try {
        const supabase = createClient();
        const { data: agentData, error: agentError } = await supabase
          .from("agents")
          .select("*")
          .eq("id", agentId)
          .single();

        if (agentError) throw agentError;

        setAgentName(agentData.name || "");
        setMainPrompt(agentData.main_prompt || "");
        
        // Parse the main_prompt to pre-populate the configData only if configData is empty
        if (agentData.main_prompt) {
          setConfigData(currentConfig => {
            // Only update if the current config is empty (initial state)
            const isEmpty = !currentConfig.identity.name && 
                           currentConfig.voicePersona.personality.length === 0 &&
                           currentConfig.voicePersona.speechCharacteristics.length === 0;
            
            if (isEmpty) {
              const parsedConfig = parsePromptToConfig(agentData.main_prompt);
              return parsedConfig;
            } else {
              return currentConfig;
            }
          });
        }
      } catch (err) {
        console.error("Error fetching agent:", err);
        setErrorMessage("Failed to load agent settings");
      }
    };

    if (agentId) {
      fetchAgent();
    }
  }, [agentId]);

  const updateConfigData = (section: keyof ConfigData, data: any) => {
    setConfigData(prev => ({
      ...prev,
      [section]: data
    }));
  };

  const handleSave = async () => {
    setErrorMessage("");
    setIsSubmitting(true);
    
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("User not authenticated");
      }
      
      // Generate the prompt from the config data
      const generatedPrompt = generatePromptFromConfig(configData);
      
      // Update the agent in the database
      const { error: updateError } = await supabase
        .from("agents")
        .update({
          main_prompt: generatedPrompt
        })
        .eq("id", agentId);

      if (updateError) throw updateError;
      
      setMainPrompt(generatedPrompt);
      
      toast({
        title: "Configuration Saved",
        description: "Your AI agent configuration has been saved successfully.",
      });
    } catch (error) {
      console.error("Error updating agent:", error);
      setErrorMessage("Failed to update agent. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const generatePromptFromConfig = (config: ConfigData): string => {
    let prompt = '';

    // Identity & Purpose
    if (config.identity.name || config.identity.role || config.identity.company || config.identity.purpose) {
      prompt += '## Identity & Purpose\n';
      if (config.identity.name && config.identity.role && config.identity.company) {
        prompt += `You are ${config.identity.name}, ${config.identity.role} who works for ${config.identity.company}.`;
      }
      if (config.identity.purpose) {
        prompt += ` ${config.identity.purpose}`;
      }
      if (config.identity.goals.length > 0) {
        prompt += '\n\nYour goals include:\n';
        config.identity.goals.forEach(goal => {
          prompt += `- ${goal}\n`;
        });
      }
      prompt += '\n\n';
    }

    // Languages
    if (config.languages.understand.length > 0 || config.languages.respond.length > 0) {
      prompt += '## Languages to expect and respond in\n';
      if (config.languages.understand.length > 0) {
        prompt += `You should understand the following languages: ${config.languages.understand.join(', ')}.\n`;
      }
      if (config.languages.respond.length > 0) {
        prompt += `You should respond in the following languages: ${config.languages.respond.join(', ')}.\n`;
      }
      prompt += '\n';
    }

    // Voice & Persona
    if (config.voicePersona.personality.length > 0 || config.voicePersona.speechCharacteristics.length > 0) {
      prompt += '## Voice & Persona\n\n';
      
      if (config.voicePersona.personality.length > 0) {
        prompt += '### Personality\n';
        config.voicePersona.personality.forEach(trait => {
          prompt += `- ${trait}\n`;
        });
        prompt += '\n';
      }
      
      if (config.voicePersona.speechCharacteristics.length > 0) {
        prompt += '### Speech Characteristics\n';
        config.voicePersona.speechCharacteristics.forEach(characteristic => {
          prompt += `- ${characteristic}\n`;
        });
        prompt += '\n';
      }
    }

    // Conversation Flow
    const hasConversationFlow = config.conversationFlow.introduction || 
      config.conversationFlow.issueIdentification.length > 0 ||
      config.conversationFlow.troubleshooting.length > 0 ||
      config.conversationFlow.resolution.length > 0 ||
      config.conversationFlow.closing;

    if (hasConversationFlow) {
      prompt += '## Conversation Flow\n\n';
      
      if (config.conversationFlow.introduction) {
        prompt += '### Introduction\n';
        prompt += `${config.conversationFlow.introduction}\n\n`;
      }
      
      if (config.conversationFlow.issueIdentification.length > 0) {
        prompt += '### Issue Identification\n';
        config.conversationFlow.issueIdentification.forEach((step, index) => {
          if (step.trim()) {
            prompt += `${index + 1}. ${step}\n`;
          }
        });
        prompt += '\n';
      }
      
      if (config.conversationFlow.troubleshooting.length > 0) {
        prompt += '### Troubleshooting\n';
        config.conversationFlow.troubleshooting.forEach((step, index) => {
          if (step.trim()) {
            prompt += `${index + 1}. ${step}\n`;
          }
        });
        prompt += '\n';
      }
      
      if (config.conversationFlow.resolution.length > 0) {
        prompt += '### Resolution\n';
        config.conversationFlow.resolution.forEach((step, index) => {
          if (step.trim()) {
            prompt += `${index + 1}. ${step}\n`;
          }
        });
        prompt += '\n';
      }
      
      if (config.conversationFlow.closing) {
        prompt += '### Closing\n';
        prompt += `${config.conversationFlow.closing}\n\n`;
      }
    }

    // Response Guidelines
    if (config.responseGuidelines.length > 0) {
      prompt += '## Response Guidelines\n';
      config.responseGuidelines.forEach(guideline => {
        prompt += `- ${guideline}\n`;
      });
      prompt += '\n';
    }

    // Scenario Handling
    const hasScenarios = config.scenarioHandling.technicalIssues.length > 0 ||
      config.scenarioHandling.frustratedCustomers.length > 0 ||
      config.scenarioHandling.complexIssues.length > 0 ||
      config.scenarioHandling.featureRequests.length > 0;

    if (hasScenarios) {
      prompt += '## Scenario Handling\n\n';
      
      if (config.scenarioHandling.technicalIssues.length > 0) {
        prompt += '### For Common Technical Issues\n';
        config.scenarioHandling.technicalIssues.forEach((item, index) => {
          prompt += `${index + 1}. ${item}\n`;
        });
        prompt += '\n';
      }
      
      if (config.scenarioHandling.frustratedCustomers.length > 0) {
        prompt += '### For Frustrated Customers\n';
        config.scenarioHandling.frustratedCustomers.forEach((item, index) => {
          prompt += `${index + 1}. ${item}\n`;
        });
        prompt += '\n';
      }
      
      if (config.scenarioHandling.complexIssues.length > 0) {
        prompt += '### For Complex Issues\n';
        config.scenarioHandling.complexIssues.forEach((item, index) => {
          prompt += `${index + 1}. ${item}\n`;
        });
        prompt += '\n';
      }
      
      if (config.scenarioHandling.featureRequests.length > 0) {
        prompt += '### For Feature/Information Requests\n';
        config.scenarioHandling.featureRequests.forEach((item, index) => {
          prompt += `${index + 1}. ${item}\n`;
        });
        prompt += '\n';
      }
    }

    // Constraints
    if (config.constraints.length > 0) {
      prompt += '## Constraints\n';
      config.constraints.forEach((constraint, index) => {
        prompt += `${index + 1}. ${constraint}\n`;
      });
    }

    return prompt.trim();
  };

  const handleExport = () => {
    const prompt = generatePromptFromConfig(configData);
    const blob = new Blob([prompt], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ai-agent-prompt.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Prompt Downloaded",
      description: "Your AI agent prompt has been downloaded as a text file.",
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8 ">
          <h1 className="text-3xl font-bold mb-4">
          Agent Configuration
          </h1>
          <p className="text-muted-foreground">
            Design and customize your AI agent's behavior, personality, and capabilities with our intuitive configuration interface.
          </p>
        </div>

        {errorMessage && (
          <div className="flex items-center gap-2 bg-destructive/10 text-destructive px-4 py-3 rounded-lg mb-6 max-w-2xl mx-auto">
            <AlertCircle className="h-4 w-4" />
            {errorMessage}
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="flex justify-center mb-6">
            <TabsList className="grid w-full max-w-md grid-cols-2 bg-white shadow-sm border">
              <TabsTrigger 
                value="config" 
                className="data-[state=active]:bg-gray-900 data-[state=active]:text-white"
              >
                Configure
              </TabsTrigger>
              <TabsTrigger 
                value="preview"
                className="data-[state=active]:bg-gray-900 data-[state=active]:text-white"
              >
                <Eye className="w-4 h-4 mr-2" />
                Preview
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="config" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-1 gap-6 max-w-1xl mx-auto ">
              <div className="space-y-6">
                <IdentitySection 
                  data={configData.identity} 
                  onChange={(data) => updateConfigData('identity', data)} 
                />
                <LanguagesSection 
                  data={configData.languages} 
                  onChange={(data) => updateConfigData('languages', data)} 
                />
                <VoicePersonaSection 
                  data={configData.voicePersona} 
                  onChange={(data) => updateConfigData('voicePersona', data)} 
                />
                <ResponseGuidelinesSection 
                  data={configData.responseGuidelines} 
                  onChange={(data) => updateConfigData('responseGuidelines', data)} 
                />
              </div>

              <div className="space-y-6">
                <ConversationFlowSection 
                  data={configData.conversationFlow} 
                  onChange={(data) => updateConfigData('conversationFlow', data)} 
                />
                <ScenarioHandlingSection 
                  data={configData.scenarioHandling} 
                  onChange={(data) => updateConfigData('scenarioHandling', data)} 
                />
                <ConstraintsSection 
                  data={configData.constraints} 
                  onChange={(data) => updateConfigData('constraints', data)} 
                />
              </div>
            </div>

            <Separator className="my-8" />

            <div className="flex justify-center gap-4">
              <Button 
                onClick={handleSave} 
                className="bg-gray-900 hover:bg-gray-800 text-white"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Configuration
                  </>
                )}
              </Button>
              <Button 
                onClick={handleExport} 
                variant="outline" 
                className="border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white"
              >
                <Download className="w-4 h-4 mr-2" />
                Export Config
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="preview">
            <PromptPreview configData={configData} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Index;
