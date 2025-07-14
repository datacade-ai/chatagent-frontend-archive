import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bot, MessageCircle, Globe,  X, User, ChevronDown, HelpCircle, FileText, Info, Trash2, Pencil } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import ResponseGuidelinesSection from '@/components/config/ResponseGuidelinesSection';
import ComplexIssues from './ComplexIssues';
import ResolutionSection from './ResolutionSection';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { PersonalityData } from '@/types/agent-config';

interface PersonalitySectionProps {
  onModify: () => void;
  onDataChange: (data: PersonalityData) => void;
  currentData?: PersonalityData;
}

export function PersonalitySection({ onModify, onDataChange, currentData }: PersonalitySectionProps) {
  console.log('currentData --->', currentData);

  // Bot identity components - using metadata directly from backend
  const [agentName, setAgentName] = useState(currentData?.metadata?.agentName || 'Alex');
  const [organization, setOrganization] = useState(currentData?.metadata?.organization || 'TechCorp Solutions');
  const [gender, setGender] = useState(currentData?.metadata?.gender || 'male');
  const [additionalIdentity, setAdditionalIdentity] = useState(currentData?.metadata?.additionalIdentity || 'You have 5+ years of experience in technical support and customer service.');

  // Combined identity and objectives
  const [identity, setIdentity] = useState(currentData?.identity || `You are Alex, a professional customer support assistant working for TechCorp Solutions.`);
  const [objective, setObjective] = useState(currentData?.objective || `You have 5+ years of experience in technical support and customer service. You are knowledgeable about our products, services, and company policies. Your goal is to provide helpful, accurate, and timely assistance to customers while maintaining a professional and friendly demeanor.`);

    // Default tone
  const defaultTone = { 
    heading: "Professional and Polite", 
    definition: "You must be professional and formal. Use precise language and avoid slang or contractions." 
  };
  
  // Single tone object and editing state
  const [tone, setTone] = useState(currentData?.tone || defaultTone);
  const [isEditingTone, setIsEditingTone] = useState(false);
  const [hasCustomTone, setHasCustomTone] = useState(false);
  
  // Current tone being edited
  const [editToneHeading, setEditToneHeading] = useState('');
  const [editToneDefinition, setEditToneDefinition] = useState('');

  // Other states (keeping as they were)
  const [understandsLanguages, setUnderstandsLanguages] = useState(currentData?.language?.understand || ['English']);
  const [respondsLanguages, setRespondsLanguages] = useState(currentData?.language?.respond || ['English']);
  const [emojiUsage, setEmojiUsage] = useState(currentData?.emojiUsage || 'avoid');
  const [emojiInstructions, setEmojiInstructions] = useState(currentData?.emoji || 'Use emojis when appropriate to make conversations more engaging');

  // Custom prompts
  const [customEmojiPrompt, setCustomEmojiPrompt] = useState(currentData?.customEmojiPrompt || '');
  const [customLanguagePrompt, setCustomLanguagePrompt] = useState(currentData?.customLanguagePrompt || '');
  // Language dropdown states for understands
  const [understandsLanguageSearch, setUnderstandsLanguageSearch] = useState('');
  const [isUnderstandsLanguageDropdownOpen, setIsUnderstandsLanguageDropdownOpen] = useState(false);

  // Language dropdown states for responds
  const [respondsLanguageSearch, setRespondsLanguageSearch] = useState('');
  const [isRespondsLanguageDropdownOpen, setIsRespondsLanguageDropdownOpen] = useState(false);

  // Response guidelines state
  const [responseGuidelines, setResponseGuidelines] = useState(currentData?.response || []);
  const [complexIssues, setComplexIssues] = useState(currentData?.complex || []);
  const [resolutionSteps, setResolutionSteps] = useState(currentData?.resolution || []);

  const availableLanguages = [
    { value: 'english', label: 'English' },
    { value: 'spanish', label: 'Spanish' },
    { value: 'french', label: 'French' },
    { value: 'german', label: 'German' },
    { value: 'italian', label: 'Italian' },
    { value: 'portuguese', label: 'Portuguese' },
    { value: 'chinese', label: 'Chinese' },
    { value: 'japanese', label: 'Japanese' }
  ];

  const filteredUnderstandsLanguages = availableLanguages.filter(lang =>
    lang.label.toLowerCase().includes(understandsLanguageSearch.toLowerCase()) &&
    !understandsLanguages.includes(lang.value)
  );

  const filteredRespondsLanguages = availableLanguages.filter(lang =>
    lang.label.toLowerCase().includes(respondsLanguageSearch.toLowerCase()) &&
    !respondsLanguages.includes(lang.value)
  );

  const handleChange = useCallback((callback: (value: string) => void) => (value: string) => {
    callback(value);
    onModify();
  }, [onModify]);

  // Create individual memoized handlers
  const handleEmojiUsageChange = useCallback((value: string) => {
    setEmojiUsage(value);
    onModify();
  }, [onModify]);

  const handleIdentityChange = useCallback((value: string) => {
    setIdentity(value);
    onModify();
  }, [onModify]);

  const handleObjectiveChange = useCallback((value: string) => {
    setObjective(value);
    onModify();
  }, [onModify]);

  const handleEmojiInstructionsChange = useCallback((value: string) => {
    setEmojiInstructions(value);
    onModify();
  }, [onModify]);

  // Handlers for identity components
  const handleAgentNameChange = useCallback((value: string) => {
    setAgentName(value);
    updateIdentity(value, organization, gender, additionalIdentity);
  }, [organization, gender, additionalIdentity]);

  const handleOrganizationChange = useCallback((value: string) => {
    setOrganization(value);
    updateIdentity(agentName, value, gender, additionalIdentity);
  }, [agentName, gender, additionalIdentity]);

  const handleGenderChange = useCallback((value: string) => {
    setGender(value);
    updateIdentity(agentName, organization, value, additionalIdentity);
  }, [agentName, organization, additionalIdentity]);

  const handleAdditionalIdentityChange = useCallback((value: string) => {
    setAdditionalIdentity(value);
    updateIdentity(agentName, organization, gender, value);
  }, [agentName, organization, gender]);

  const updateIdentity = useCallback((name: string, org: string, gend: string, additional: string) => {
    const genderText = gend === 'male' ? 'His' : gend === 'female' ? 'Her' : 'Their';
    const structuredSentence = `You are ${name}, working for the organization ${org}. Your gender is ${gend}.`;
    const fullIdentity = additional ? `${structuredSentence} ${additional}` : structuredSentence;
    console.log('Generated identity:', fullIdentity); // Debug log
    setIdentity(fullIdentity);
    onModify();
  }, [onModify]);

  // Tone handlers
  const startEditingTone = useCallback(() => {
    setEditToneHeading(tone.heading);
    setEditToneDefinition(tone.definition);
    setIsEditingTone(true);
  }, [tone]);

  const saveTone = useCallback(() => {
    if (editToneHeading.trim() && editToneDefinition.trim()) {
      const newTone = { heading: editToneHeading.trim(), definition: editToneDefinition.trim() };
      setTone(newTone);
      setHasCustomTone(true);
      setIsEditingTone(false);
      onModify();
    }
  }, [editToneHeading, editToneDefinition, onModify]);

  const cancelEditingTone = useCallback(() => {
    setIsEditingTone(false);
    setEditToneHeading('');
    setEditToneDefinition('');
  }, []);

  const resetToDefaultTone = useCallback(() => {
    setTone(defaultTone);
    setHasCustomTone(false);
    setIsEditingTone(false);
    onModify();
  }, [defaultTone, onModify]);

  const handleResponseGuidelinesChange = (data: string[]) => {
    setResponseGuidelines(data);
    onModify();
  };

  const handleComplexIssuesChange = (data: string[]) => {
    setComplexIssues(data);
    onModify();
  };

  const handleResolutionStepsChange = (data: string[]) => {
    setResolutionSteps(data);
    onModify();
  };

  const addUnderstandsLanguage = (languageValue: string) => {
    if (!understandsLanguages.includes(languageValue)) {
      setUnderstandsLanguages((prev: string[]) => [...prev, languageValue]);
      onModify();
    }
    setUnderstandsLanguageSearch('');
    setIsUnderstandsLanguageDropdownOpen(false);
  };

  const removeUnderstandsLanguage = (languageValue: string) => {
    setUnderstandsLanguages((prev: string[]) => prev.filter((lang: string) => lang !== languageValue));
    onModify();
  };

  const addRespondsLanguage = (languageValue: string) => {
    if (!respondsLanguages.includes(languageValue)) {
      setRespondsLanguages((prev: string[]) => [...prev, languageValue]);
      onModify();
    }
    setRespondsLanguageSearch('');
    setIsRespondsLanguageDropdownOpen(false);
  };

  const removeRespondsLanguage = (languageValue: string) => {
    setRespondsLanguages((prev: string[]) => prev.filter((lang: string) => lang !== languageValue));
    onModify();
  };

  const handleUnderstandsLanguageKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredUnderstandsLanguages.length > 0) {
        // Add the first filtered language
        addUnderstandsLanguage(filteredUnderstandsLanguages[0].value);
      } else if (understandsLanguageSearch.trim()) {
        // Add custom language if no matches found but user typed something
        const customLang = understandsLanguageSearch.trim().toLowerCase().replace(/\s+/g, '-');
        addUnderstandsLanguage(customLang);
      }
    }
  };

  const handleRespondsLanguageKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredRespondsLanguages.length > 0) {
        // Add the first filtered language
        addRespondsLanguage(filteredRespondsLanguages[0].value);
      } else if (respondsLanguageSearch.trim()) {
        // Add custom language if no matches found but user typed something
        const customLang = respondsLanguageSearch.trim().toLowerCase().replace(/\s+/g, '-');
        addRespondsLanguage(customLang);
      }
    }
  };

  const handleCustomPromptChange = (type: 'emoji' | 'language', value: string) => {
    if (type === 'emoji') setCustomEmojiPrompt(value);
    else if (type === 'language') setCustomLanguagePrompt(value);
    onModify();
  };

  // Initialize component state from currentData only once
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    if (currentData && !isInitialized) {
      console.log('Initializing with currentData:', currentData); // Debug log
      console.log('Metadata from currentData:', currentData.metadata); // Debug log
      
      setIdentity(currentData.identity || `You are Alex, a professional customer support assistant working for TechCorp Solutions.`);
      setObjective(currentData.objective || `You have 5+ years of experience in technical support and customer service. You are knowledgeable about our products, services, and company policies. Your goal is to provide helpful, accurate, and timely assistance to customers while maintaining a professional and friendly demeanor.`);
      setTone(currentData.tone || defaultTone);
      setHasCustomTone(!!currentData.tone);
      setUnderstandsLanguages(currentData.language?.understand || ['English']);
      setRespondsLanguages(currentData.language?.respond || ['English']);
      setEmojiUsage(currentData.emojiUsage || 'avoid');
      setEmojiInstructions(currentData.emoji || 'Use emojis when appropriate to make conversations more engaging');
      setCustomEmojiPrompt(currentData.customEmojiPrompt || '');
      setCustomLanguagePrompt(currentData.customLanguagePrompt || '');
      setResponseGuidelines(currentData.response || []);
      setComplexIssues(currentData.complex || []);
      setResolutionSteps(currentData.resolution || []);
      
      // Use metadata directly - no parsing needed!
      if (currentData.metadata) {
        console.log('Using metadata values:', currentData.metadata); // Debug log
        setAgentName(currentData.metadata.agentName || 'Alex');
        setOrganization(currentData.metadata.organization || 'TechCorp Solutions');
        setGender(currentData.metadata.gender || 'male');
        setAdditionalIdentity(currentData.metadata.additionalIdentity || 'You have 5+ years of experience in technical support and customer service.');
      } else {
        console.log('No metadata found, using defaults'); // Debug log
        setAgentName('Alex');
        setOrganization('TechCorp Solutions');
        setGender('male');
        setAdditionalIdentity('You have 5+ years of experience in technical support and customer service.');
      }
      
      setIsInitialized(true);
    }
  }, [currentData, isInitialized]);

  // Send data to parent only when state actually changes (not during initialization)
  useEffect(() => {
    if (isInitialized) {
      onDataChange({
        identity,
        objective,
        tone: tone,
        emoji: emojiInstructions,
        language: {
          understand: understandsLanguages,
          respond: respondsLanguages
        },
        response: responseGuidelines,
        complex: complexIssues,
        resolution: resolutionSteps,
        // Metadata object with all identity components
        metadata: {
          agentName,
          organization,
          gender,
          additionalIdentity
        },
        // Keep some legacy fields for compatibility
        emojiUsage,
        customEmojiPrompt,
        customLanguagePrompt
      });
    }
  }, [isInitialized, identity, objective, tone, emojiInstructions, understandsLanguages, respondsLanguages, responseGuidelines, complexIssues, resolutionSteps, agentName, organization, gender, additionalIdentity, emojiUsage, customEmojiPrompt, customLanguagePrompt]);

  // Generate dynamic preview message based on all settings
  const generatePreviewMessage = () => {
    // Extract name from bot identity (first name after "You are")
    const nameMatch = identity.match(/You are (\w+)/i);
    const botName = nameMatch ? nameMatch[1] : 'Assistant';

    let baseMessage = '';
    let emoji = '';

    // Determine emoji based on usage setting and tone
    if (emojiUsage === 'allowed') {
      emoji = ' 😊';
    }

    // Base greeting based on tone
    baseMessage = `Hey there! I'm ${botName}, and I'd be happy to help you with that${emoji}`;

    // Add response length context
    let additionalContext = '';
    additionalContext = ' I can provide detailed explanations and walk you through step-by-step solutions to make sure everything is clear and comprehensive.';

    // Add language context based on understands and responds languages
    let languageNote = '';
    if (understandsLanguages.length > 1 || respondsLanguages.length > 1 || !understandsLanguages.includes('english') || !respondsLanguages.includes('english')) {
      const languageNames = {
        english: 'English',
        spanish: 'Spanish',
        french: 'French',
        german: 'German',
        italian: 'Italian',
        portuguese: 'Portuguese',
        chinese: 'Chinese',
        japanese: 'Japanese'
      };

      const getLanguageDisplayName = (lang: string) => {
        return languageNames[lang as keyof typeof languageNames] ||
          // Format custom language: "hindi-urdu" -> "Hindi Urdu"
          lang.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
      };

      const understandsLanguageNames = understandsLanguages.map(getLanguageDisplayName).join(', ');
      const respondsLanguageNames = respondsLanguages.map(getLanguageDisplayName).join(', ');

      if (understandsLanguages.length === respondsLanguages.length && understandsLanguages.every((lang: string) => respondsLanguages.includes(lang))) {
        languageNote = ` I can communicate in ${respondsLanguageNames}.`;
      } else {
        languageNote = ` I understand ${understandsLanguageNames} and can respond in ${respondsLanguageNames}.`;
      }
    }

    // Add custom language handling instructions if provided
    const languageHandlingInstructions = customLanguagePrompt ? ` ${customLanguagePrompt}` : '';

    return baseMessage + additionalContext + languageNote + languageHandlingInstructions;
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Personality & Response Style</h2>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Set up your AI assistant's identity and how it communicates with customers
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 max-w-5xl mx-auto">
        {/* Bot Identity */}
        <Card className="border-sm hover:border-blue-200 transition-colors md:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="h-5 w-5 text-blue-500" />
              Agent Identity & Background
            </CardTitle>
            <CardDescription>Define who your assistant is, their role, experience, and purpose</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center gap-2">

                <Label htmlFor="bot-identity" className="text-base font-medium">Agent Identity</Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent className="bg-white text-gray-900 max-w-44 text-center shadow-lg">
                      <p className="text-xxs text-gray-500 ">This detailed prompt will be used to establish your agent's identity, role, and purpose. Include name, company, experience, and responsibilities.
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm">
                  <span>You are</span>
                  <Input
                    type="text"
                    value={agentName}
                    onChange={(e) => handleAgentNameChange(e.target.value)}
                    placeholder="Agent name"
                    className="w-32 h-8 text-sm"
                  />
                  <span>, working for the organization</span>
                  <Input
                    type="text"
                    value={organization}
                    onChange={(e) => handleOrganizationChange(e.target.value)}
                    placeholder="Organization name"
                    className="w-40 h-8 text-sm"
                  />
                  <span>. Your gender is</span>
                  <Select value={gender} onValueChange={handleGenderChange}>
                    <SelectTrigger className="w-24 h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="neutral">Neutral</SelectItem>
                    </SelectContent>
                  </Select>
                  <span>.</span>
                </div>

                <div>
                
                  <Textarea
                    id="additional-identity"
                    value={additionalIdentity}
                    onChange={(e) => handleAdditionalIdentityChange(e.target.value)}
                    placeholder="Add any additional background, experience, role details, or goals..."
                    className="mt-2 min-h-[80px] text-sm"
                    rows={3}
                  />
                </div>
              </div>

            </div>
            <div>
              <div className="flex items-center gap-2">

                <Label htmlFor="agent-objective" className="text-base font-medium">Objective</Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent className="bg-white text-gray-900 max-w-44 text-center shadow-lg">
                      <p className="text-xxs text-gray-500">
                        This detailed prompt will be used to establish your agent's goals.
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <Textarea
                id="agent-objective"
                value={objective}
                onChange={(e) => handleObjectiveChange(e.target.value)}
                placeholder="Your goal is to provide helpful, accurate, and timely assistance to customers while maintaining a professional and friendly demeanor."
                className="mt-2 min-h-[120px] text-sm"
                rows={4}
              />

            </div>
          </CardContent>
        </Card>



        {/* Communication Tone */}
        <Card className="border-sm hover:border-purple-200 transition-colors">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-purple-500" />
              Communication Tone
              {/* <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCustomTone(!showCustomTone)}
                className="ml-auto h-6 w-6 p-0"
              >
                <Plus className="h-3 w-3" />
              </Button> */}
            </CardTitle>
            <CardDescription>How formal or casual should responses be?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* <RadioGroup value={toneStyle} onValueChange={handleToneStyleChange} className="space-y-3">
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                <RadioGroupItem value="professional" id="professional" className="mt-1" />
                <div>
                  <Label htmlFor="professional" className="font-medium cursor-pointer text-base">
                    Professional and Polite
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    "Good day! I'll be pleased to assist you with your inquiry."
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                <RadioGroupItem value="friendly" id="friendly" className="mt-1" />
                <div>
                  <Label htmlFor="friendly" className="font-medium cursor-pointer text-base">
                    Friendly and Casual
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    "Hey there! I'd be happy to help you with that 😊"
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                <RadioGroupItem value="casual" id="casual" className="mt-1" />
                <div>
                  <Label htmlFor="casual" className="font-medium cursor-pointer text-base">
                    Casual and Relaxed
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    "Hi! I'm here to help you out with whatever you need."
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                <RadioGroupItem value="empathetic" id="empathetic" className="mt-1" />
                <div>
                  <Label htmlFor="empathetic" className="font-medium cursor-pointer text-base">
                    Empathetic and Caring
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    "I understand this might be frustrating. Let me help you through this."
                  </p>
                </div>
              </div>
            </RadioGroup> */}
            {/* Tone Display and Editing */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-3">
                <Label className="text-base font-medium">Communication Tone</Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent className="bg-white text-gray-900 max-w-44 text-center shadow-lg">
                      <p className="text-xxs text-gray-500">Set the tone and style for your agent's communication.</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              {!isEditingTone ? (
                /* Display current tone */
                <Card className={`p-3 border-l-4 ${hasCustomTone ? 'border-l-blue-500' : 'border-l-gray-400'}`}>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-sm truncate max-w-[200px]">{tone.heading}</h4>
                        {!hasCustomTone && <Badge variant="secondary" className="text-xs">Default</Badge>}
                      </div>
                      <p className="text-xs text-gray-600 mt-1 truncate max-w-[350px]">{tone.definition}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={startEditingTone}
                        className="h-6 w-6 p-0 text-blue-500 hover:text-blue-700"
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                      {hasCustomTone && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={resetToDefaultTone}
                          className="h-6 w-6 p-0 text-gray-500 hover:text-gray-700"
                          title="Reset to default"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ) : (
                /* Edit tone inputs */
                <div className="space-y-3 border rounded-lg p-4 bg-gray-50">
                  <div>
                    <Label htmlFor="edit-tone-heading" className="text-sm font-medium">Tone Heading</Label>
                    <Input
                      id="edit-tone-heading"
                      value={editToneHeading}
                      onChange={(e) => setEditToneHeading(e.target.value)}
                      placeholder="Professional and Polite"
                      className="mt-2 text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="edit-tone-definition" className="text-sm font-medium">Tone Definition</Label>
                    <Textarea
                      id="edit-tone-definition"
                      value={editToneDefinition}
                      onChange={(e) => setEditToneDefinition(e.target.value)}
                      placeholder="You must be professional and formal. Use precise language and avoid slang or contractions."
                      className="mt-2 text-sm"
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={saveTone}
                      disabled={!editToneHeading.trim() || !editToneDefinition.trim()}
                      size="sm"
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      Save
                    </Button>
                    <Button
                      onClick={cancelEditingTone}
                      variant="outline"
                      size="sm"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 mb-3">
              <Label className="text-base font-medium">Emoji Usage</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="h-4 w-4" />
                  </TooltipTrigger>
                  <TooltipContent className="bg-white text-gray-900 max-w-44 text-center shadow-lg">
                    <p className="text-xxs text-gray-500 ">
                      Emojis can make your responses more engaging and human.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <RadioGroup value={emojiUsage} onValueChange={handleEmojiUsageChange} className="space-y-3">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="avoid" id="avoid" />
                <Label htmlFor="avoid">Avoid unless customer uses them first</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="allowed" id="allowed" />
                <Label htmlFor="allowed">Use emojis when appropriate</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="never" id="never" />
                <Label htmlFor="never">Never use emojis</Label>
              </div>
            </RadioGroup>
          </CardContent>
        </Card>

        {/* Languages - Combined Card */}
        <Card className="border-sm hover:border-green-200 transition-colors col-span-1">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Globe className="h-5 w-5 text-green-500" />
              Language Settings
            </CardTitle>
            <CardDescription>Configure what languages your AI can understand and respond in</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Languages the AI Understands */}
            <div>
              <div className="flex items-center gap-2 mb-3 ">

                <Label className="text-base font-medium block">Languages the AI Understands</Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent className="bg-white text-gray-900 max-w-44 text-center shadow-lg">
                      <p className="text-xxs text-gray-500 ">
                        Languages your AI can understand when customers write to it. You can select from predefined languages or add custom ones.
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              <div className="space-y-3">
                {/* Selected language chips */}
                <div className="flex flex-wrap gap-2 min-h-[2rem]">
                  {understandsLanguages.map((langValue: string) => {
                    const predefinedLang = availableLanguages.find(l => l.value === langValue);
                    const langLabel = predefinedLang?.label ||
                      // Format custom language: "hindi-urdu" -> "Hindi Urdu"
                      langValue.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
                    return (
                      <Badge key={langValue} variant="secondary" className="flex items-center gap-1">
                        {langLabel}
                        {!predefinedLang && <span className="text-xs opacity-70">(custom)</span>}
                        <X
                          className="h-3 w-3 cursor-pointer hover:text-red-500"
                          onClick={() => removeUnderstandsLanguage(langValue)}
                        />
                      </Badge>
                    );
                  })}
                </div>

                {/* Input and dropdown for adding languages */}
                <div className="relative">
                  <Input
                    placeholder="Search or type custom language (e.g., Hindi, Urdu)..."
                    value={understandsLanguageSearch}
                    onChange={(e) => {
                      setUnderstandsLanguageSearch(e.target.value);
                      // Only open dropdown when user starts typing, close when empty
                      if (e.target.value.trim()) {
                        setIsUnderstandsLanguageDropdownOpen(true);
                      } else {
                        setIsUnderstandsLanguageDropdownOpen(false);
                      }
                    }}
                    onKeyDown={handleUnderstandsLanguageKeyPress}
                    onFocus={() => {
                      // Only open dropdown if user has already typed something
                      if (understandsLanguageSearch.trim()) {
                        setIsUnderstandsLanguageDropdownOpen(true);
                      }
                    }}
                    onBlur={() => {
                      // Close dropdown when input loses focus, but with a delay to allow clicking on dropdown items
                      setTimeout(() => {
                        setIsUnderstandsLanguageDropdownOpen(false);
                      }, 150);
                    }}
                    className="pr-8"
                  />
                  <ChevronDown
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 cursor-pointer hover:text-gray-600"
                    onClick={() => setIsUnderstandsLanguageDropdownOpen(!isUnderstandsLanguageDropdownOpen)}
                  />

                  {/* Manual dropdown */}
                  {isUnderstandsLanguageDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border shadow-lg z-50 rounded-md">
                      {filteredUnderstandsLanguages.length > 0 ? (
                        <div className="max-h-48 overflow-y-auto">
                          {filteredUnderstandsLanguages.map((lang) => (
                            <div
                              key={lang.value}
                              className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 transition-colors"
                              onClick={() => addUnderstandsLanguage(lang.value)}
                            >
                              {lang.label}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div>
                          {understandsLanguageSearch.trim() ? (
                            <div
                              className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 transition-colors border-b"
                              onClick={() => {
                                const customLang = understandsLanguageSearch.trim().toLowerCase().replace(/\s+/g, '-');
                                addUnderstandsLanguage(customLang);
                              }}
                            >
                              <span className="text-blue-600">+ Add "{understandsLanguageSearch}" as custom language</span>
                            </div>
                          ) : null}
                          <div className="px-3 py-2 text-sm text-gray-500">
                            {understandsLanguageSearch ? 'Press Enter or click above to add custom language' : 'All languages selected'}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>


            </div>

            {/* Divider */}
            <div className="border-t pt-4">
              {/* Languages the AI Responds */}
              <div className="flex items-center gap-2 mb-3 ">

                <Label className="text-base font-medium block">Languages the AI Responds</Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent className="bg-white text-gray-900 max-w-44 text-center shadow-lg">
                      <p className="text-xxs text-gray-500 ">
                        Languages your AI can use when responding to customers. You can select from predefined languages or add custom ones.
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              <div className="space-y-3">
                {/* Selected language chips */}
                <div className="flex flex-wrap gap-2 min-h-[2rem]">
                  {respondsLanguages.map((langValue: string) => {
                    const predefinedLang = availableLanguages.find(l => l.value === langValue);
                    const langLabel = predefinedLang?.label ||
                      // Format custom language: "hindi-urdu" -> "Hindi Urdu"
                      langValue.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
                    return (
                      <Badge key={langValue} variant="secondary" className="flex items-center gap-1">
                        {langLabel}
                        {!predefinedLang && <span className="text-xs opacity-70">(custom)</span>}
                        <X
                          className="h-3 w-3 cursor-pointer hover:text-red-500"
                          onClick={() => removeRespondsLanguage(langValue)}
                        />
                      </Badge>
                    );
                  })}
                </div>

                {/* Input and dropdown for adding languages */}
                <div className="relative">
                  <Input
                    placeholder="Search or type custom language (e.g., Hindi, Prompt Urdu)..."
                    value={respondsLanguageSearch}
                    onChange={(e) => {
                      setRespondsLanguageSearch(e.target.value);
                      // Only open dropdown when user starts typing, close when empty
                      if (e.target.value.trim()) {
                        setIsRespondsLanguageDropdownOpen(true);
                      } else {
                        setIsRespondsLanguageDropdownOpen(false);
                      }
                    }}
                    onKeyDown={handleRespondsLanguageKeyPress}
                    onFocus={() => {
                      // Only open dropdown if user has already typed something
                      if (respondsLanguageSearch.trim()) {
                        setIsRespondsLanguageDropdownOpen(true);
                      }
                    }}
                    onBlur={() => {
                      // Close dropdown when input loses focus, but with a delay to allow clicking on dropdown items
                      setTimeout(() => {
                        setIsRespondsLanguageDropdownOpen(false);
                      }, 150);
                    }}
                    className="pr-8"
                  />
                  <ChevronDown
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 cursor-pointer hover:text-gray-600"
                    onClick={() => setIsRespondsLanguageDropdownOpen(!isRespondsLanguageDropdownOpen)}
                  />

                  {/* Manual dropdown */}
                  {isRespondsLanguageDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border shadow-lg z-50 rounded-md">
                      {filteredRespondsLanguages.length > 0 ? (
                        <div className="max-h-48 overflow-y-auto">
                          {filteredRespondsLanguages.map((lang) => (
                            <div
                              key={lang.value}
                              className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 transition-colors"
                              onClick={() => addRespondsLanguage(lang.value)}
                            >
                              {lang.label}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div>
                          {respondsLanguageSearch.trim() ? (
                            <div
                              className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100 transition-colors border-b"
                              onClick={() => {
                                const customLang = respondsLanguageSearch.trim().toLowerCase().replace(/\s+/g, '-');
                                addRespondsLanguage(customLang);
                              }}
                            >
                              <span className="text-blue-600">+ Add "{respondsLanguageSearch}" as custom language</span>
                            </div>
                          ) : null}
                          <div className="px-3 py-2 text-sm text-gray-500">
                            {respondsLanguageSearch ? 'Press Enter or click above to add custom language' : 'All languages selected'}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>


            </div>

            {/* Custom Language Prompt Section */}
            {/* <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-3">
                <Label className="text-base font-medium">Language Handling</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCustomLanguage(!showCustomLanguage)}
                  className="h-6 w-6 p-0"
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>

              {showCustomLanguage && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-sm font-medium">Custom Language Instructions</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowCustomLanguage(false)}
                      className="h-6 w-6 p-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                  <Textarea
                    value={customLanguagePrompt}
                    onChange={(e) => handleCustomPromptChange('language', e.target.value)}
                    placeholder="Enter custom instructions for language handling..."
                    className="text-sm"
                    rows={3}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    This will provide additional context for how the AI should handle different languages and cultural nuances
                  </p>
                </div>
              )}
            </div> */}
          </CardContent>
        </Card>



        {/* Response Guidelines */}
        <Card className="border-sm hover:border-blue-200 transition-colors col-span-1">
          <CardContent className="p-0 m-0">
            <ResponseGuidelinesSection
              data={responseGuidelines}
              onChange={handleResponseGuidelinesChange}
            />
          </CardContent>
        </Card>



        {/* Emoji Usage & Response Length */}
        {/* <Card className="border-sm hover:border-orange-200 transition-colors">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Smile className="h-5 w-5 text-orange-500" />
              Emoji & Response Length
            </CardTitle>
            <CardDescription>Emoji usage and response length preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-base font-medium">Emoji Usage</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCustomEmoji(!showCustomEmoji)}
                  className="h-6 w-6 p-0"
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              <RadioGroup value={emojiUsage} onValueChange={handleEmojiUsageChange} className="space-y-3">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="avoid" id="avoid" />
                  <Label htmlFor="avoid">Avoid unless customer uses them first</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="allowed" id="allowed" />
                  <Label htmlFor="allowed">Use emojis when appropriate</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="never" id="never" />
                  <Label htmlFor="never">Never use emojis</Label>
                </div>
              </RadioGroup>

              {showCustomEmoji && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-sm font-medium">Custom Emoji Prompt</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowCustomEmoji(false)}
                      className="h-6 w-6 p-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                  <Textarea
                    value={customEmojiPrompt}
                    onChange={(e) => handleCustomPromptChange('emoji', e.target.value)}
                    placeholder="Enter custom instructions for emoji usage..."
                    className="text-sm"
                    rows={3}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    This will override the selected emoji policy in the generated prompt
                  </p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t">
              <div className="flex items-center justify-between mb-2">
                <Label className="text-base font-medium">Response Length</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCustomLength(!showCustomLength)}
                  className="h-6 w-6 p-0"
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              <Select value={responseLength} onValueChange={handleResponseLengthChange}>
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="short">Short (1-2 sentences)</SelectItem>
                  <SelectItem value="medium">Medium (2-5 sentences)</SelectItem>
                  <SelectItem value="long">Long (detailed explanations)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-gray-500 mt-2">
                How detailed should the assistant's responses be?
              </p>

              {showCustomLength && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-sm font-medium">Custom Length Prompt</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowCustomLength(false)}
                      className="h-6 w-6 p-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                  <Textarea
                    value={customLengthPrompt}
                    onChange={(e) => handleCustomPromptChange('length', e.target.value)}
                    placeholder="Enter custom instructions for response length..."
                    className="text-sm"
                    rows={3}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    This will override the selected response length in the generated prompt
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card> */}



        {/* Complex Issues */}
        <Card className="border-sm hover:border-gray-200 transition-colors col-span-1">
          <CardContent className="p-0 m-0">
            <ComplexIssues
              data={complexIssues}
              onChange={handleComplexIssuesChange}
            />
          </CardContent>
        </Card>

        {/* Closing Behavior Guidelines */}
        <Card className="border-sm hover:border-red-200 transition-colors col-span-full">
          <CardContent className="p-0 m-0">
            <ResolutionSection
              data={resolutionSteps}
              onChange={handleResolutionStepsChange}
            />
          </CardContent>
        </Card>



        {/* Fallback Behavior */}
        {/* <Card className="border-sm hover:border-amber-200 transition-colors col-span-full">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-amber-500" />
              Closing Behavior
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCustomClosing(!showCustomClosing)}
                className="ml-auto h-6 w-6 p-0"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </CardTitle>
            <CardDescription>What should your AI do when it can't answer a question?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-base font-medium mb-3 block">Behavior Type</Label>
              <RadioGroup value={closingBehavior} onValueChange={handleClosingBehaviorChange} className="space-y-3">
                <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                  <RadioGroupItem value="ask-rephrase" id="ask-rephrase" className="mt-1" />
                  <div>
                    <Label htmlFor="ask-rephrase" className="font-medium cursor-pointer text-base">
                      Ask customer to rephrase
                    </Label>
                    <p className="text-sm text-gray-600 mt-1">
                      "I didn't quite understand that. Could you try asking in a different way?"
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                  <RadioGroupItem value="escalate" id="escalate" className="mt-1" />
                  <div>
                    <Label htmlFor="escalate" className="font-medium cursor-pointer text-base">
                      Connect to human support
                    </Label>
                    <p className="text-sm text-gray-600 mt-1">
                      "Let me connect you with someone who can help you better!"
                    </p>
                  </div>
                </div>
              </RadioGroup>

              {showCustomClosing && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-sm font-medium">Custom Fallback Prompt</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowCustomClosing(false)}
                      className="h-6 w-6 p-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                  <Textarea
                    value={customClosingPrompt}
                    onChange={(e) => handleCustomPromptChange('fallback', e.target.value)}
                    placeholder="Enter custom instructions for fallback behavior..."
                    className="text-sm"
                    rows={3}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    This will override the selected fallback behavior in the generated prompt
                  </p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t">
              <Label htmlFor="fallback-message" className="text-base font-medium">Custom Message</Label>
              <Textarea
                id="fallback-message"
                value={closingMessage}
                onChange={(e) => handleClosingMessageChange(e.target.value)}
                placeholder="Enter the message to show when AI can't help"
                className="mt-2"
                rows={3}
              />
              <p className="text-sm text-gray-500 mt-2">
                Keep it friendly and reassuring for the best customer experience
              </p>
            </div>
          </CardContent>
        </Card> */}
      </div>



    </div>
  );
}