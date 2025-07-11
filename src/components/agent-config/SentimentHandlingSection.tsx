import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Heart, Frown, Smile } from 'lucide-react';

interface SentimentHandlingSectionProps {
  onModify: () => void;
}

export function SentimentHandlingSection({ onModify }: SentimentHandlingSectionProps) {
  const [frustratedResponse, setFrustratedResponse] = useState('apologize-escalate');
  const [positiveResponse, setPositiveResponse] = useState('stay-professional');
  const [safeMode, setSafeMode] = useState(false);

  const handleChange = (callback: (value: any) => void) => (value: any) => {
    callback(value);
    onModify();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Sentiment Handling</h2>
        <p className="text-gray-600">Adjust responses based on customer emotions and tone</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Frown className="h-5 w-5 text-red-500" />
              Frustrated Customers
            </CardTitle>
            <CardDescription>How to respond when customers express frustration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>When customer seems frustrated or angry</Label>
              <RadioGroup value={frustratedResponse} onValueChange={handleChange(setFrustratedResponse)} className="mt-2">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="apologize-escalate" id="apologize-escalate" />
                  <div>
                    <Label htmlFor="apologize-escalate">Apologize and escalate</Label>
                    <p className="text-sm text-gray-500">Express empathy and hand off to human</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="apologize-continue" id="apologize-continue" />
                  <div>
                    <Label htmlFor="apologize-continue">Apologize and continue helping</Label>
                    <p className="text-sm text-gray-500">Show empathy but try to resolve</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="formal-tone" id="formal-tone" />
                  <div>
                    <Label htmlFor="formal-tone">Switch to formal tone</Label>
                    <p className="text-sm text-gray-500">Become more professional and structured</p>
                  </div>
                </div>
              </RadioGroup>
            </div>

            <div className="p-4 bg-red-50 rounded-lg">
              <h4 className="font-medium text-red-800 mb-2">Frustrated Customer Keywords</h4>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="border-red-200 text-red-700">angry</Badge>
                <Badge variant="outline" className="border-red-200 text-red-700">frustrated</Badge>
                <Badge variant="outline" className="border-red-200 text-red-700">annoyed</Badge>
                <Badge variant="outline" className="border-red-200 text-red-700">upset</Badge>
                <Badge variant="outline" className="border-red-200 text-red-700">terrible</Badge>
              </div>
              <p className="text-sm text-red-600 mt-2">
                These words and similar expressions will trigger the selected response behavior
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Smile className="h-5 w-5 text-green-500" />
              Positive Customers
            </CardTitle>
            <CardDescription>How to respond when customers are happy and casual</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>When customer is positive or casual</Label>
              <RadioGroup value={positiveResponse} onValueChange={handleChange(setPositiveResponse)} className="mt-2">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="lighter-tone" id="lighter-tone" />
                  <div>
                    <Label htmlFor="lighter-tone">Use lighter tone and emojis</Label>
                    <p className="text-sm text-gray-500">Match their positive energy</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="stay-professional" id="stay-professional" />
                  <div>
                    <Label htmlFor="stay-professional">Stay professional</Label>
                    <p className="text-sm text-gray-500">Maintain consistent tone</p>
                  </div>
                </div>
              </RadioGroup>
            </div>

            <div className="p-4 bg-green-50 rounded-lg">
              <h4 className="font-medium text-green-800 mb-2">Positive Customer Keywords</h4>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="border-green-200 text-green-700">great</Badge>
                <Badge variant="outline" className="border-green-200 text-green-700">awesome</Badge>
                <Badge variant="outline" className="border-green-200 text-green-700">perfect</Badge>
                <Badge variant="outline" className="border-green-200 text-green-700">thanks</Badge>
                <Badge variant="outline" className="border-green-200 text-green-700">love</Badge>
              </div>
              <p className="text-sm text-green-600 mt-2">
                These expressions indicate a positive customer mood
              </p>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between p-4 bg-amber-50 rounded-lg border border-amber-200">
                <div className="flex items-center gap-3">
                  <Heart className="h-5 w-5 text-amber-600" />
                  <div>
                    <Label>Safe Mode</Label>
                    <p className="text-sm text-amber-700">Limits casual responses and humor</p>
                  </div>
                </div>
                <Switch checked={safeMode} onCheckedChange={handleChange(setSafeMode)} />
              </div>
              {safeMode && (
                <p className="text-sm text-amber-600 mt-2">
                  Safe mode prevents overly casual responses that might be inappropriate in formal business contexts
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

