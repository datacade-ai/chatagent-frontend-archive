import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

interface ResponseControlSectionProps {
  onModify: () => void;
}

export function ResponseControlSection({ onModify }: ResponseControlSectionProps) {
  const [responseLength, setResponseLength] = useState('medium');

  const handleChange = (value: string) => {
    setResponseLength(value);
    onModify();
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Response Settings</h2>
        <p className="text-gray-600">Control how detailed your AI assistant's responses should be</p>
      </div>

      <div className="max-w-3xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Response Length</CardTitle>
            <CardDescription>How detailed should the assistant's answers be?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label>Maximum Response Length</Label>
              <RadioGroup value={responseLength} onValueChange={handleChange} className="mt-4 space-y-4">
                <div className="flex items-start space-x-3 p-4 rounded-lg border hover:bg-gray-50 transition-colors">
                  <RadioGroupItem value="short" id="short" className="mt-1" />
                  <div className="flex-1">
                    <Label htmlFor="short" className="font-medium cursor-pointer">Short (1-2 sentences)</Label>
                    <p className="text-sm text-gray-500 mt-1">Concise, quick answers that get straight to the point</p>
                    <div className="mt-2 p-2 bg-blue-50 rounded text-sm text-blue-700 italic">
                      "Hi! I can help with that. Here's what you need to know."
                    </div>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-4 rounded-lg border hover:bg-gray-50 transition-colors">
                  <RadioGroupItem value="medium" id="medium" className="mt-1" />
                  <div className="flex-1">
                    <Label htmlFor="medium" className="font-medium cursor-pointer">Medium (2-5 sentences)</Label>
                    <p className="text-sm text-gray-500 mt-1">Balanced detail and brevity, perfect for most situations</p>
                    <div className="mt-2 p-2 bg-blue-50 rounded text-sm text-blue-700 italic">
                      "Hello! I'd be happy to help you with that question. Let me provide you with the information you're looking for. This should cover what you need to know."
                    </div>
                  </div>
                </div>
                <div className="flex items-start space-x-3 p-4 rounded-lg border hover:bg-gray-50 transition-colors">
                  <RadioGroupItem value="long" id="long" className="mt-1" />
                  <div className="flex-1">
                    <Label htmlFor="long" className="font-medium cursor-pointer">Long (detailed explanations)</Label>
                    <p className="text-sm text-gray-500 mt-1">Comprehensive, thorough responses with full context</p>
                    <div className="mt-2 p-2 bg-blue-50 rounded text-sm text-blue-700 italic">
                      "Hello! I'd be delighted to assist you with your inquiry. Let me provide you with a comprehensive explanation that covers all aspects of your question. I'll make sure to include all the relevant details and context so you have everything you need."
                    </div>
                  </div>
                </div>
              </RadioGroup>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

