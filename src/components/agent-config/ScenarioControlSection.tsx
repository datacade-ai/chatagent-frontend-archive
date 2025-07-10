import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GitBranch, Plus, Trash2, ArrowRight, Lightbulb, Info, ShoppingCart, Ban } from 'lucide-react';

interface Step {
  action: string;
  instruction?: string;
}

interface Scenario {
  id: string;
  name: string;
  trigger: string;
  steps: Step[];
}

interface ScenarioHandlingSectionProps {
  onModify: () => void;
  onScenariosChange: (scenarios: Scenario[]) => void;
  initialScenarios?: Scenario[];
}

export function ScenarioHandlingSection({ onModify, onScenariosChange, initialScenarios }: ScenarioHandlingSectionProps) {
  const [scenarios, setScenarios] = useState<Scenario[]>(initialScenarios || [
    {
      id: '1',
      name: 'Order Status Question',
      trigger: 'Customer asks "where is my order" or mentions tracking, delivery, shipping status',
      steps: [
        { action: 'ask-details', instruction: 'Ask for their order number or email to help track their order' },
        { action: 'provide-info', instruction: 'Look up their order and provide current status with tracking info' }
      ]
    },
    {
      id: '2',
      name: 'Product Problem Report',
      trigger: 'Customer says product is "broken", "not working", "defective", or reports an issue',
      steps: [
        { action: 'ask-details', instruction: 'Ask them to describe the specific problem they are experiencing' },
        { action: 'offer-solution', instruction: 'Provide step-by-step troubleshooting or helpful solution' }
      ]
    },
    {
      id: '3',
      name: 'Angry Customer',
      trigger: 'Customer uses words like "angry", "frustrated", "terrible service", "awful experience"',
      steps: [
        { action: 'offer-solution', instruction: 'Acknowledge their frustration and offer a helpful solution' },
        { action: 'apologize-escalate' }
      ]
    }
  ]);

  const [newScenario, setNewScenario] = useState<Partial<Scenario & { currentStep: Step }>>({
    name: '',
    trigger: '',
    steps: [],
    currentStep: { action: '', instruction: '' }
  });
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const actionOptions = [
    { value: 'ask-details', label: 'Ask for More Details', needsInstruction: true },
    { value: 'offer-solution', label: 'Offer a Solution', needsInstruction: true },
    { value: 'provide-info', label: 'Give Information', needsInstruction: true },
    { value: 'apologize-escalate', label: 'Apologize & Hand to Human', needsInstruction: false },
    { value: 'schedule-callback', label: 'Schedule a Callback', needsInstruction: true }
  ];

  const selectedAction = actionOptions.find(opt => opt.value === newScenario.currentStep?.action);
  const needsInstruction = selectedAction?.needsInstruction ?? true;

  useEffect(() => {
    // Skip calling onScenariosChange during initial load to prevent infinite loops
    if (!isInitialLoad) {
      onScenariosChange(scenarios);
    }
  }, [scenarios, isInitialLoad]);

  // Update component state when initialScenarios prop changes (e.g., when data is loaded from database)
  useEffect(() => {
    if (initialScenarios !== undefined) {
      setScenarios(initialScenarios);
      // Set isInitialLoad to false after initial data is loaded
      setIsInitialLoad(false);
    }
  }, [initialScenarios]);
  
  // Set isInitialLoad to false after component mounts (for cases where there's no initialScenarios)
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoad(false);
    }, 100); // Small delay to ensure initial render is complete
    
    return () => clearTimeout(timer);
  }, []);

  const addStep = () => {
    if (newScenario.currentStep?.action && (needsInstruction ? newScenario.currentStep?.instruction : true)) {
      const step: Step = { action: newScenario.currentStep.action };
      if (needsInstruction && newScenario.currentStep.instruction) {
        step.instruction = newScenario.currentStep.instruction;
      }
     
      const updatedSteps = [...(newScenario.steps || []), step];
      setNewScenario({
        ...newScenario,
        steps: updatedSteps,
        currentStep: { action: '', instruction: '' }
      });
    }
  };

  const removeStep = (index: number) => {
    const updatedSteps = newScenario.steps?.filter((_, i) => i !== index) || [];
    setNewScenario({ ...newScenario, steps: updatedSteps });
  };

  const addScenario = () => {
    if (newScenario.name && newScenario.trigger && newScenario.steps && newScenario.steps.length > 0) {
      const scenario: Scenario = {
        id: Date.now().toString(),
        name: newScenario.name,
        trigger: newScenario.trigger,
        steps: newScenario.steps
      };
      setScenarios([...scenarios, scenario]);
      setNewScenario({ name: '', trigger: '', steps: [], currentStep: { action: '', instruction: '' } });
      onModify();
    }
  };

  const removeScenario = (id: string) => {
    setScenarios(scenarios.filter(s => s.id !== id));
    onModify();
  };

  const getActionLabel = (actionValue: string) => {
    return actionOptions.find(opt => opt.value === actionValue)?.label || actionValue;
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Smart Scenarios</h2>
        <p className="text-gray-600 max-w-3xl mx-auto">
          Create simple step-by-step responses for common customer situations. When customers say certain things, your AI will follow these steps in order.
        </p>
      </div>

      {/* Examples Section */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-green-200 bg-green-50/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-green-800">
              <ShoppingCart className="h-4 w-4" />
              Order Questions
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-sm text-green-700 space-y-2">
              <p><strong>When:</strong> "Where's my order?"</p>
              <div className="flex items-center gap-1 text-xs">
                <span className="bg-white px-2 py-1 rounded">Ask for details</span>
                <ArrowRight className="h-3 w-3" />
                <span className="bg-white px-2 py-1 rounded">Give info</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-orange-50/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-orange-800">
              <Ban className="h-4 w-4" />
              Cancellation Requests  
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-sm text-orange-700 space-y-2">
              <p><strong>When:</strong> "Cancel my order"</p>
              <div className="flex items-center gap-1 text-xs">
                <span className="bg-white px-2 py-1 rounded">Ask for details</span>
                <ArrowRight className="h-3 w-3" />
                <span className="bg-white px-2 py-1 rounded">Help cancel</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-red-800">
              <Lightbulb className="h-4 w-4" />
              Upset Customers
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-sm text-red-700 space-y-2">
              <p><strong>When:</strong> "I'm frustrated!"</p>
              <div className="flex items-center gap-1 text-xs">
                <span className="bg-white px-2 py-1 rounded">Offer solution</span>
                <ArrowRight className="h-3 w-3" />
                <span className="bg-white px-2 py-1 rounded">Get human help</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Trigger Words Explanation */}
      <Card className="border-blue-200 bg-blue-50/30">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2 text-blue-800">
            <Info className="h-5 w-5" />
            How to Write Trigger Descriptions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-blue-700 space-y-2">
            <p>Describe <strong>what the customer might say</strong> in natural, everyday language:</p>
            <div className="grid gap-2 md:grid-cols-2 mt-3">
              <div>
                <p className="font-medium text-green-700">✅ Good examples:</p>
                <ul className="list-disc list-inside space-y-1 ml-2 text-green-600">
                  <li>"Customer asks about their order status"</li>
                  <li>"Customer wants to return something"</li>
                  <li>"Customer says the product isn't working"</li>
                </ul>
              </div>
              <div>
                <p className="font-medium text-red-700">❌ Avoid:</p>
                <ul className="list-disc list-inside space-y-1 ml-2 text-red-600">
                  <li>Technical jargon</li>
                  <li>Too specific phrases</li>
                  <li>Internal company terms</li>
                </ul>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Current Scenarios */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-gray-900">Your Active Scenarios</h3>
        {scenarios.map((scenario) => (
          <Card key={scenario.id} className="border hover:border-blue-200 transition-colors">
            <CardContent className="p-4">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-2">
                  <GitBranch className="h-4 w-4 text-blue-500" />
                  <h4 className="font-medium text-gray-900">{scenario.name}</h4>
                  <Badge variant="outline" className="text-xs">
                    {scenario.steps.length} steps
                  </Badge>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeScenario(scenario.id)}
                  className="text-red-500 hover:text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
             
              <div className="mb-4">
                <div className="font-medium text-gray-700 mb-1">When this happens:</div>
                <div className="bg-gray-50 p-2 rounded text-gray-600 text-sm">"{scenario.trigger}"</div>
              </div>

              <div>
                <div className="font-medium text-gray-700 mb-2">AI will do these steps:</div>
                <div className="flex items-center gap-2 overflow-x-auto pb-2">
                  {scenario.steps.map((step, index) => (
                    <div key={index} className="flex items-center gap-2 flex-shrink-0">
                      <div className="bg-blue-50 p-3 rounded-lg border min-w-[200px]">
                        <div className="font-medium text-blue-900 text-sm mb-1">
                          Step {index + 1}: {getActionLabel(step.action)}
                        </div>
                        {step.instruction && (
                          <div className="text-blue-700 text-xs">"{step.instruction}"</div>
                        )}
                        {!step.instruction && (
                          <div className="text-blue-600 text-xs italic">Direct action - no message sent</div>
                        )}
                      </div>
                      {index < scenario.steps.length - 1 && (
                        <ArrowRight className="h-4 w-4 text-blue-600" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Add New Scenario */}
      <Card className="border-dashed border-2 border-gray-300 hover:border-blue-300 transition-colors">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Plus className="h-5 w-5 text-blue-500" />
            Create New Scenario
          </CardTitle>
          <CardDescription>Set up step-by-step responses for specific customer situations</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="scenario-name" className="text-base font-medium">Scenario Name</Label>
              <Input
                id="scenario-name"
                value={newScenario.name || ''}
                onChange={(e) => setNewScenario({...newScenario, name: e.target.value})}
                placeholder="e.g., Password Reset, Billing Question"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="scenario-trigger" className="text-base font-medium">When does this happen?</Label>
              <Textarea
                id="scenario-trigger"
                value={newScenario.trigger || ''}
                onChange={(e) => setNewScenario({...newScenario, trigger: e.target.value})}
                placeholder='e.g., Customer says their password is not working or they forgot it'
                className="mt-1"
                rows={2}
              />
            </div>
          </div>

          {/* Steps Display */}
          <div>
            <Label className="text-base font-medium">Steps AI Will Take</Label>
            {newScenario.steps && newScenario.steps.length > 0 && (
              <div className="mt-2 space-y-2">
                {newScenario.steps.map((step, index) => (
                  <div key={index} className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg">
                    <span className="font-medium text-blue-900 min-w-[60px]">Step {index + 1}:</span>
                    <span className="text-blue-700 flex-1">
                      {getActionLabel(step.action)}
                      {step.instruction && ` - "${step.instruction}"`}
                      {!step.instruction && <span className="italic text-blue-600"> (direct action)</span>}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeStep(index)}
                      className="text-red-500 hover:text-red-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Step Form */}
          <div className="p-4 bg-gray-50 rounded-lg space-y-4">
            <h4 className="font-medium">Add Step</h4>
            <div className="space-y-4">
              <div>
                <Label>What should AI do?</Label>
                <Select
                  value={newScenario.currentStep?.action || ''}
                  onValueChange={(value) => setNewScenario({
                    ...newScenario,
                    currentStep: { action: value, instruction: '' }
                  })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Choose an action" />
                  </SelectTrigger>
                  <SelectContent>
                    {actionOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
             
              {needsInstruction && (
                <div>
                  <Label>Instructions for AI</Label>
                  <Textarea
                    value={newScenario.currentStep?.instruction || ''}
                    onChange={(e) => setNewScenario({
                      ...newScenario,
                      currentStep: { ...newScenario.currentStep!, instruction: e.target.value }
                    })}
                    placeholder="Tell the AI what to do (not exact words to say)"
                    className="mt-1"
                    rows={2}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    💡 Give guidance, not exact words. E.g., "Ask for their order number" not "What's your order number?"
                  </p>
                </div>
              )}

              {!needsInstruction && selectedAction && (
                <div className="p-2 bg-blue-50 rounded border text-sm text-blue-700">
                  <strong>{selectedAction.label}</strong> - The AI will take this action directly without sending a message first.
                </div>
              )}
            </div>
           
            <Button
              onClick={addStep}
              disabled={!newScenario.currentStep?.action || (needsInstruction && !newScenario.currentStep?.instruction)}
              variant="outline"
              size="sm"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add This Step
            </Button>
          </div>
         
          <Button
            onClick={addScenario}
            className="w-full bg-blue-600 hover:bg-blue-700"
            disabled={!newScenario.name || !newScenario.trigger || !newScenario.steps?.length}
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Scenario
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

