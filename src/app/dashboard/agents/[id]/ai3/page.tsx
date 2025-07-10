'use client';
import { useState, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bot, Settings, MessageSquare, GitBranch, Eye } from 'lucide-react';
import { PersonalitySection } from '@/components/agent-config/PersonalitySection';
import { ScenarioHandlingSection } from '@/components/agent-config/ScenarioControlSection';
import { PromptPreview } from '@/components/agent-config/PromptPreview';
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
  const [isModified, setIsModified] = useState(false);
  const [activeTab, setActiveTab] = useState('personality');
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [personalityData, setPersonalityData] = useState({
    botIdentity: `You are Alex, a professional customer support assistant working for TechCorp Solutions. You have 5+ years of experience in technical support and customer service. You are knowledgeable about our products, services, and company policies. Your goal is to provide helpful, accurate, and timely assistance to customers while maintaining a professional and friendly demeanor.`,
    toneStyle: 'professional',
    languages: ['english'],
    emojiUsage: 'avoid',
    responseLength: 'medium'
  });

  const handleSave = () => {
    toast({
      title: "Configuration Saved",
      description: "Your AI agent settings have been updated successfully.",
    });
    setIsModified(false);
  };

  const handleReset = () => {
    toast({
      title: "Settings Reset",
      description: "All configurations have been reset to default values.",
      variant: "destructive",
    });
    setIsModified(false);
  };

  const tabData = [
    { id: 'personality', label: 'Personality & Response', icon: Bot, color: 'text-blue-600' },
    { id: 'scenarios', label: 'Smart Scenarios', icon: GitBranch, color: 'text-green-600' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              {/* <div className="bg-blue-100 p-3 rounded-lg">
                <Bot className="h-8 w-8 text-blue-600" />
              </div> */}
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
              <Button onClick={handleSave} disabled={!isModified} className="bg-blue-600 hover:bg-blue-700">
                Save Changes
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
                  />
                </TabsContent>

                <TabsContent value="scenarios" className="mt-0">
                  <ScenarioHandlingSection
                    onModify={() => setIsModified(true)}
                    onScenariosChange={setScenarios}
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
        />
      </div>
    </div>
  );
};

export default Index;

	
