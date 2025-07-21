
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface WorkingHoursSectionProps {
  onModify: () => void;
}

export function WorkingHoursSection({ onModify }: WorkingHoursSectionProps) {
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [workingDays, setWorkingDays] = useState(['mon', 'tue', 'wed', 'thu', 'fri']);
  const [outsideHoursBehavior, setOutsideHoursBehavior] = useState('handle-all');
  const [escalateOnAgent, setEscalateOnAgent] = useState(true);
  const [escalateOnDissatisfaction, setEscalateOnDissatisfaction] = useState(true);
  const [escalateAfterAttempts, setEscalateAfterAttempts] = useState(true);
  const [maxAttempts, setMaxAttempts] = useState('2');
  const [escalationTeam, setEscalationTeam] = useState('support-team');
  const [escalationNote, setEscalationNote] = useState('Customer needs human assistance');

  const handleChange = (callback: (value: any) => void) => (value: any) => {
    callback(value);
    onModify();
  };

  const toggleWorkingDay = (day: string) => {
    const newDays = workingDays.includes(day)
      ? workingDays.filter(d => d !== day)
      : [...workingDays, day];
    setWorkingDays(newDays);
    onModify();
  };

  const days = [
    { id: 'mon', label: 'Mon' },
    { id: 'tue', label: 'Tue' },
    { id: 'wed', label: 'Wed' },
    { id: 'thu', label: 'Thu' },
    { id: 'fri', label: 'Fri' },
    { id: 'sat', label: 'Sat' },
    { id: 'sun', label: 'Sun' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Working Hours & Escalation</h2>
        <p className="text-gray-600">Define when the bot should respond and when to hand off to a human</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Business Hours</CardTitle>
            <CardDescription>Set your support availability schedule</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Working Days</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {days.map((day) => (
                  <button
                    key={day.id}
                    onClick={() => toggleWorkingDay(day.id)}
                    className={`px-3 py-1 text-sm rounded-md border transition-colors ${
                      workingDays.includes(day.id)
                        ? 'bg-blue-100 text-blue-700 border-blue-200'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="start-time">Start Time</Label>
                <Input
                  id="start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => handleChange(setStartTime)(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="end-time">End Time</Label>
                <Input
                  id="end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => handleChange(setEndTime)(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label>Outside Business Hours Behavior</Label>
              <RadioGroup value={outsideHoursBehavior} onValueChange={handleChange(setOutsideHoursBehavior)} className="mt-2">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="handle-all" id="handle-all" />
                  <Label htmlFor="handle-all">Let bot handle all queries</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="show-message" id="show-message" />
                  <Label htmlFor="show-message">Show a message and pause</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="escalate-urgent" id="escalate-urgent" />
                  <Label htmlFor="escalate-urgent">Escalate only urgent issues</Label>
                </div>
              </RadioGroup>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Escalation Triggers</CardTitle>
            <CardDescription>Configure when conversations should be handed to humans</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Request for human agent</Label>
                <p className="text-sm text-gray-500">When user types "speak to agent" or similar</p>
              </div>
              <Switch checked={escalateOnAgent} onCheckedChange={handleChange(setEscalateOnAgent)} />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label>Repeated dissatisfaction</Label>
                <p className="text-sm text-gray-500">When user expresses frustration multiple times</p>
              </div>
              <Switch checked={escalateOnDissatisfaction} onCheckedChange={handleChange(setEscalateOnDissatisfaction)} />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label>After failed attempts</Label>
                <p className="text-sm text-gray-500">Escalate after consecutive failed responses</p>
              </div>
              <Switch checked={escalateAfterAttempts} onCheckedChange={handleChange(setEscalateAfterAttempts)} />
            </div>

            {escalateAfterAttempts && (
              <div>
                <Label htmlFor="max-attempts">Max attempts before escalation</Label>
                <Select value={maxAttempts} onValueChange={handleChange(setMaxAttempts)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 attempt</SelectItem>
                    <SelectItem value="2">2 attempts</SelectItem>
                    <SelectItem value="3">3 attempts</SelectItem>
                    <SelectItem value="4">4 attempts</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label htmlFor="escalation-team">Assign to</Label>
              <Select value={escalationTeam} onValueChange={handleChange(setEscalationTeam)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="support-team">Support Team</SelectItem>
                  <SelectItem value="technical-team">Technical Team</SelectItem>
                  <SelectItem value="billing-team">Billing Team</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="escalation-note">Escalation note template</Label>
              <Textarea
                id="escalation-note"
                value={escalationNote}
                onChange={(e) => handleChange(setEscalationNote)(e.target.value)}
                placeholder="Message sent when escalating to human agent"
                className="mt-1"
                rows={3}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

	
