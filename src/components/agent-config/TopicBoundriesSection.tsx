import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, Plus } from 'lucide-react';

interface TopicBoundariesSectionProps {
  onModify: () => void;
}

export function TopicBoundariesSection({ onModify }: TopicBoundariesSectionProps) {
  const [approvedTopics, setApprovedTopics] = useState([
    'product-inquiries',
    'order-status',
    'troubleshooting',
    'refund-policy'
  ]);
  const [forbiddenKeywords, setForbiddenKeywords] = useState(['legal issue', 'GDPR', 'lawsuit']);
  const [newKeyword, setNewKeyword] = useState('');

  const handleChange = (callback: (value: any) => void) => (value: any) => {
    callback(value);
    onModify();
  };

  const topicOptions = [
    { id: 'product-inquiries', label: 'Product Inquiries', description: 'Questions about products and features' },
    { id: 'order-status', label: 'Order Status', description: 'Tracking and order information' },
    { id: 'troubleshooting', label: 'Troubleshooting', description: 'Technical support and problem solving' },
    { id: 'refund-policy', label: 'Refund Policy', description: 'Return and refund procedures' },
    { id: 'billing-questions', label: 'Billing Questions', description: 'Payment and billing inquiries' },
    { id: 'account-management', label: 'Account Management', description: 'Profile and account settings' },
    { id: 'shipping-info', label: 'Shipping Information', description: 'Delivery and shipping details' },
    { id: 'warranty', label: 'Warranty', description: 'Product warranty and coverage' },
  ];

  const toggleTopic = (topicId: string) => {
    const newTopics = approvedTopics.includes(topicId)
      ? approvedTopics.filter(t => t !== topicId)
      : [...approvedTopics, topicId];
    setApprovedTopics(newTopics);
    onModify();
  };

  const addKeyword = () => {
    if (newKeyword.trim() && !forbiddenKeywords.includes(newKeyword.trim())) {
      setForbiddenKeywords([...forbiddenKeywords, newKeyword.trim()]);
      setNewKeyword('');
      onModify();
    }
  };

  const removeKeyword = (keyword: string) => {
    setForbiddenKeywords(forbiddenKeywords.filter(k => k !== keyword));
    onModify();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Topic / Intent Boundaries</h2>
        <p className="text-gray-600">Control what the bot is allowed to answer and discuss</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Approved Topics</CardTitle>
            <CardDescription>Select the topics your agent can help customers with</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {topicOptions.map((topic) => (
                <div key={topic.id} className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                  <Checkbox
                    id={topic.id}
                    checked={approvedTopics.includes(topic.id)}
                    onCheckedChange={() => toggleTopic(topic.id)}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <Label htmlFor={topic.id} className="font-medium cursor-pointer">
                      {topic.label}
                    </Label>
                    <p className="text-sm text-gray-500 mt-1">{topic.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Forbidden Topics</CardTitle>
            <CardDescription>Keywords and phrases that should trigger escalation</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Current forbidden keywords</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {forbiddenKeywords.map((keyword) => (
                  <Badge key={keyword} variant="destructive" className="flex items-center gap-1">
                    {keyword}
                    <X
                      className="h-3 w-3 cursor-pointer hover:bg-red-600 rounded-full"
                      onClick={() => removeKeyword(keyword)}
                    />
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="new-keyword">Add new forbidden keyword</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  id="new-keyword"
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  placeholder="e.g., legal matter, complaint"
                  onKeyPress={(e) => e.key === 'Enter' && addKeyword()}
                />
                <Button onClick={addKeyword} size="sm" variant="outline">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                When customers mention these terms, the conversation will be escalated immediately
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}