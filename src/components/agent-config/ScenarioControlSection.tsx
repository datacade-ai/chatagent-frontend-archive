import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { GitBranch, Plus, Trash2, ArrowRight, Lightbulb, Info, ShoppingCart, Ban, HelpCircle, Edit } from 'lucide-react';

interface Step {
  condition: string;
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
  currentScenarios?: Scenario[];
}

export function ScenarioHandlingSection({ onModify, onScenariosChange, currentScenarios }: ScenarioHandlingSectionProps) {
  const defaultScenarios = [
    {
      id: '1',
      name: 'Order Status Inquiry',
      trigger: 'Customer asks about order status, tracking, delivery, or shipping',
      steps: [
        { 
          condition: 'asks for order status without providing details',
          action: 'ask-details', 
          instruction: 'Ask for their order number or email to help track their order' 
        },
        { 
          condition: 'provides order details',
          action: 'provide-info', 
          instruction: 'Look up their order and provide current status with tracking info' 
        }
      ]
    },
    {
      id: '2',
      name: 'Product Issue Report',
      trigger: 'Customer reports product problems, defects, or malfunctions',
      steps: [
        { 
          condition: 'reports a problem without details',
          action: 'ask-details', 
          instruction: 'Ask them to describe the specific problem they are experiencing' 
        },
        { 
          condition: 'provides problem details',
          action: 'offer-solution', 
          instruction: 'Provide step-by-step troubleshooting or helpful solution' 
        }
      ]
    },
    {
      id: '3',
      name: 'Frustrated Customer',
      trigger: 'Customer expresses anger, frustration, or dissatisfaction',
      steps: [
        { 
          condition: 'expresses frustration',
          action: 'offer-solution', 
          instruction: 'Acknowledge their frustration and offer a helpful solution' 
        },
        { 
          condition: 'issue cannot be resolved immediately',
          action: 'apologize-escalate' 
        }
      ]
    }
  ];

  const [scenarios, setScenarios] = useState<Scenario[]>(() => {
    // Initialize with current scenarios if available, otherwise empty array
    // Only use defaultScenarios if currentScenarios is explicitly null/undefined AND this is the first load
    if (currentScenarios && currentScenarios.length > 0) {
      return currentScenarios;
    }
    return currentScenarios === undefined ? defaultScenarios : [];
  });

  const [newScenario, setNewScenario] = useState<Partial<Scenario & { currentStep: Step }>>({
    name: '',
    trigger: '',
    steps: [],
    currentStep: { condition: '', action: '', instruction: '' }
  });

  const [editingScenario, setEditingScenario] = useState<Scenario | null>(null);
  const isInitialMount = useRef(true);
  const lastScenariosRef = useRef<Scenario[]>([]);

  const actionOptions = [
    { value: 'ask-details', label: 'Ask for More Details', needsInstruction: true },
    { value: 'offer-solution', label: 'Offer a Solution', needsInstruction: true },
    { value: 'provide-info', label: 'Give Information', needsInstruction: true },
    { value: 'apologize-escalate', label: 'Apologize & Hand to Human', needsInstruction: false },
    { value: 'schedule-callback', label: 'Schedule a Callback', needsInstruction: true }
  ];

  const selectedAction = actionOptions.find(opt => opt.value === newScenario.currentStep?.action);
  const needsInstruction = selectedAction?.needsInstruction ?? true;

  // Sync scenarios when currentScenarios changes from parent
  useEffect(() => {
    if (currentScenarios !== undefined && isInitialMount.current) {
      setScenarios(currentScenarios.length > 0 ? currentScenarios : []);
      lastScenariosRef.current = currentScenarios.length > 0 ? currentScenarios : [];
      isInitialMount.current = false;
    }
  }, [currentScenarios]);

  // Only call onScenariosChange when scenarios actually change and it's not from parent update
  useEffect(() => {
    if (!isInitialMount.current) {
      // Check if scenarios actually changed to prevent infinite loops
      const scenariosChanged = JSON.stringify(scenarios) !== JSON.stringify(lastScenariosRef.current);
      if (scenariosChanged) {
        lastScenariosRef.current = scenarios;
        onScenariosChange(scenarios);
      }
    }
  }, [scenarios, onScenariosChange]);

  const addStep = () => {
    if (newScenario.currentStep?.condition && newScenario.currentStep?.action && (needsInstruction ? newScenario.currentStep?.instruction : true)) {
      const step: Step = { 
        condition: newScenario.currentStep.condition,
        action: newScenario.currentStep.action 
      };
      if (needsInstruction && newScenario.currentStep.instruction) {
        step.instruction = newScenario.currentStep.instruction;
      }
      
      const updatedSteps = [...(newScenario.steps || []), step];
      setNewScenario({
        ...newScenario,
        steps: updatedSteps,
        currentStep: { condition: '', action: '', instruction: '' }
      });
    }
  };

  const removeStep = (index: number) => {
    const updatedSteps = newScenario.steps?.filter((_, i) => i !== index) || [];
    setNewScenario({ ...newScenario, steps: updatedSteps });
  };

  const addScenario = () => {
    if (newScenario.name && newScenario.steps && newScenario.steps.length > 0) {
      // Generate trigger from scenario name for AI understanding
      const generatedTrigger = `Customer situation related to: ${newScenario.name}`;
      
      const scenario: Scenario = {
        id: Date.now().toString(),
        name: newScenario.name,
        trigger: generatedTrigger,
        steps: newScenario.steps
      };
      setScenarios([...scenarios, scenario]);
      setNewScenario({ name: '', trigger: '', steps: [], currentStep: { condition: '', action: '', instruction: '' } });
      onModify();
    }
  };

  const removeScenario = (id: string) => {
    setScenarios(scenarios.filter(s => s.id !== id));
    onModify();
  };

  const startEditingScenario = (scenario: Scenario) => {
    setEditingScenario(scenario);
    setNewScenario({
      name: scenario.name,
      trigger: scenario.trigger,
      steps: scenario.steps,
      currentStep: { condition: '', action: '', instruction: '' }
    });
  };

  const saveEditedScenario = () => {
    if (editingScenario && newScenario.name && newScenario.steps && newScenario.steps.length > 0) {
      const updatedScenario: Scenario = {
        ...editingScenario,
        name: newScenario.name,
        trigger: `Customer situation related to: ${newScenario.name}`,
        steps: newScenario.steps
      };
      
      setScenarios(scenarios.map(s => s.id === editingScenario.id ? updatedScenario : s));
      setEditingScenario(null);
      setNewScenario({ name: '', trigger: '', steps: [], currentStep: { condition: '', action: '', instruction: '' } });
      onModify();
    }
  };

  const cancelEditing = () => {
    setEditingScenario(null);
    setNewScenario({ name: '', trigger: '', steps: [], currentStep: { condition: '', action: '', instruction: '' } });
  };

  const getActionLabel = (actionValue: string) => {
    return actionOptions.find(opt => opt.value === actionValue)?.label || actionValue;
  };

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">Smart Scenarios</h2>
          <p className="text-gray-600 max-w-3xl mx-auto">
            Create if-then logic flows for common customer situations. Define conditions and corresponding actions the AI should take.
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
                <p><strong>When:</strong> Order inquiries</p>
                <div className="space-y-1 text-xs">
                  <div className="bg-white px-2 py-1 rounded flex items-center gap-1">
                    <span className="font-medium text-blue-600">If</span> user lacks details 
                    <ArrowRight className="h-3 w-3 mx-1 text-gray-400" />
                    <span className="font-medium text-green-600">Then</span> ask for info
                  </div>
                  <div className="bg-white px-2 py-1 rounded flex items-center gap-1">
                    <span className="font-medium text-blue-600">If</span> user provides details 
                    <ArrowRight className="h-3 w-3 mx-1 text-gray-400" />
                    <span className="font-medium text-green-600">Then</span> give status
                  </div>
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
                <p><strong>When:</strong> Cancel requests</p>
                <div className="space-y-1 text-xs">
                  <div className="bg-white px-2 py-1 rounded flex items-center gap-1">
                    <span className="font-medium text-blue-600">If</span> no order details 
                    <ArrowRight className="h-3 w-3 mx-1 text-gray-400" />
                    <span className="font-medium text-green-600">Then</span> ask for info
                  </div>
                  <div className="bg-white px-2 py-1 rounded flex items-center gap-1">
                    <span className="font-medium text-blue-600">If</span> details provided 
                    <ArrowRight className="h-3 w-3 mx-1 text-gray-400" />
                    <span className="font-medium text-green-600">Then</span> process cancellation
                  </div>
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
                <p><strong>When:</strong> Customer frustration</p>
                <div className="space-y-1 text-xs">
                  <div className="bg-white px-2 py-1 rounded flex items-center gap-1">
                    <span className="font-medium text-blue-600">If</span> frustrated 
                    <ArrowRight className="h-3 w-3 mx-1 text-gray-400" />
                    <span className="font-medium text-green-600">Then</span> offer solution
                  </div>
                  <div className="bg-white px-2 py-1 rounded flex items-center gap-1">
                    <span className="font-medium text-blue-600">If</span> unresolved 
                    <ArrowRight className="h-3 w-3 mx-1 text-gray-400" />
                    <span className="font-medium text-green-600">Then</span> escalate to human
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* How to Guide */}
        <Card className="border-blue-200 bg-blue-50/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-blue-800">
              <Info className="h-5 w-5" />
              Building Natural If-Then Flows
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-blue-700 space-y-3">
              <p>Think of each step as a conversation: <strong>"If the customer does this, then AI should do that"</strong></p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="bg-white p-3 rounded-lg">
                  <p className="font-medium text-green-700 mb-2">✅ Good "If" conditions:</p>
                  <ul className="space-y-1 text-green-600 text-xs">
                    <li>• "asks without providing order number"</li>
                    <li>• "confirms they want to proceed"</li>
                    <li>• "provides their email address"</li>
                    <li>• "seems confused about the process"</li>
                  </ul>
                </div>
                <div className="bg-white p-3 rounded-lg">
                  <p className="font-medium text-blue-700 mb-2">✅ Good "Then" actions:</p>
                  <ul className="space-y-1 text-blue-600 text-xs">
                    <li>• "Ask for their order number politely"</li>
                    <li>• "Provide step-by-step instructions"</li>
                    <li>• "Connect them to billing team"</li>
                    <li>• "Explain the process clearly"</li>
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
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditingScenario(scenario)}
                      className="text-blue-500 hover:text-blue-600 hover:bg-blue-50"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeScenario(scenario.id)}
                      className="text-red-500 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div>
                  <div className="font-medium text-gray-700 mb-3">AI Logic Flow:</div>
                  <div className="space-y-3">
                    {scenario.steps.map((step, index) => (
                      <div key={index} className="bg-gradient-to-r from-blue-50 to-green-50 p-4 rounded-lg border border-blue-100">
                        <div className="flex items-start gap-3">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-medium text-sm">If</span>
                            <span className="text-blue-800 font-medium">{step.condition}</span>
                          </div>
                          <ArrowRight className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
                          <div className="flex items-center gap-2 text-sm">
                            <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full font-medium text-sm">Then</span>
                            <div className="text-green-800">
                              <span className="font-medium">{getActionLabel(step.action)}</span>
                              {step.instruction && (
                                <div className="text-green-700 text-xs mt-1 italic">"{step.instruction}"</div>
                              )}
                              {!step.instruction && (
                                <div className="text-green-600 text-xs mt-1 italic">(direct action - escalate immediately)</div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Add/Edit Scenario Form */}
        <Card className="border-dashed border-2 border-gray-300 hover:border-blue-300 transition-colors shadow-lg">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Plus className="h-5 w-5 text-blue-500" />
              {editingScenario ? 'Edit Scenario' : 'Create New Scenario'}
            </CardTitle>
            <CardDescription>
              {editingScenario ? 'Update your scenario configuration' : 'Build if-then logic flows for specific customer situations'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Label htmlFor="scenario-name" className="text-base font-medium">Scenario Name</Label>
                <Tooltip>
                  <TooltipTrigger>
                    <HelpCircle className="h-4 w-4 text-gray-400" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="max-w-sm">Give your scenario a descriptive name that helps the AI understand when to use it. This will be used to generate the trigger automatically.</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Input
                id="scenario-name"
                value={newScenario.name || ''}
                onChange={(e) => setNewScenario({...newScenario, name: e.target.value})}
                placeholder="e.g., Password Reset Request, Billing Question, Product Return"
                className="text-base"
              />
            </div>

            {/* Steps Display */}
            <div>
              <Label className="text-base font-medium">If-Then Logic Steps</Label>
              {newScenario.steps && newScenario.steps.length > 0 && (
                <div className="mt-3 space-y-3">
                  {newScenario.steps.map((step, index) => (
                    <div key={index} className="bg-gradient-to-r from-blue-50 to-green-50 p-4 rounded-lg border border-blue-100">
                      <div className="flex items-start gap-3">
                        <div className="flex items-center gap-3 text-sm">
                          <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-medium">If</span>
                          <span className="text-blue-800 font-medium">{step.condition}</span>
                        </div>
                        <ArrowRight className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
                        <div className="flex items-center gap-3 text-sm flex-1">
                          <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full font-medium">Then</span>
                          <div className="text-green-800 flex-1">
                            <span className="font-medium">{getActionLabel(step.action)}</span>
                            {step.instruction && (
                              <div className="text-green-700 text-xs mt-1 italic">"{step.instruction}"</div>
                            )}
                            {!step.instruction && (
                              <div className="text-green-600 text-xs mt-1 italic">(direct action)</div>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeStep(index)}
                          className="text-red-500 hover:text-red-600 ml-auto"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Step Form */}
            <div className="p-4 bg-gray-50 rounded-lg space-y-4">
              <h4 className="font-medium flex items-center gap-2">
                Add New If-Then Step
                <Badge variant="outline" className="text-xs">Natural Language</Badge>
              </h4>
              
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-lg border">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-medium">If</span>
                  </div>
                  <Textarea
                    value={newScenario.currentStep?.condition || ''}
                    onChange={(e) => setNewScenario({
                      ...newScenario,
                      currentStep: { ...newScenario.currentStep!, condition: e.target.value }
                    })}
                    placeholder="asks for help without providing account details"
                    className="mt-1 text-base"
                    rows={2}
                  />
                  <p className="text-xs text-gray-500 mt-1">💡 Describe what the customer does or says</p>
                </div>
                
                <div className="bg-white p-4 rounded-lg border">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full font-medium">Then</span>
                  </div>
                  <Select 
                    value={newScenario.currentStep?.action || ''} 
                    onValueChange={(value) => setNewScenario({
                      ...newScenario, 
                      currentStep: { ...newScenario.currentStep!, action: value, instruction: '' }
                    })}
                  >
                    <SelectTrigger className="mt-1 text-base">
                      <SelectValue placeholder="Choose what the AI should do" />
                    </SelectTrigger>
                    <SelectContent>
                      {actionOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  {needsInstruction && (
                    <div className="mt-3">
                      <Label className="text-sm text-gray-600">How should the AI do this?</Label>
                      <Textarea
                        value={newScenario.currentStep?.instruction || ''}
                        onChange={(e) => setNewScenario({
                          ...newScenario,
                          currentStep: { ...newScenario.currentStep!, instruction: e.target.value }
                        })}
                        placeholder="Ask for their account number or email address to help them"
                        className="mt-1 text-base"
                        rows={2}
                      />
                      <p className="text-xs text-gray-500 mt-1">💡 Give guidance on what to do, not exact words</p>
                    </div>
                  )}

                  {!needsInstruction && selectedAction && (
                    <div className="mt-3 p-3 bg-blue-50 rounded border text-sm text-blue-700">
                      <strong>{selectedAction.label}</strong> - The AI will take this action directly without sending a message first.
                    </div>
                  )}
                </div>
              </div>
              
              <Button 
                onClick={addStep}
                disabled={!newScenario.currentStep?.condition || !newScenario.currentStep?.action || (needsInstruction && !newScenario.currentStep?.instruction)}
                variant="outline"
                size="sm"
                className="w-full"
              >
                <Plus className="h-3 w-3 mr-2" />
                Add This If-Then Step
              </Button>
            </div>
            
            <div className="flex gap-3">
              {editingScenario && (
                <Button 
                  onClick={cancelEditing} 
                  variant="outline"
                  className="flex-1"
                >
                  Cancel
                </Button>
              )}
              <Button 
                onClick={editingScenario ? saveEditedScenario : addScenario} 
                className="bg-blue-600 hover:bg-blue-700 text-base py-6 flex-1"
                disabled={!newScenario.name || !newScenario.steps?.length}
              >
                <Plus className="h-4 w-4 mr-2" />
                {editingScenario ? 'Save Changes' : 'Create Scenario'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  );
}