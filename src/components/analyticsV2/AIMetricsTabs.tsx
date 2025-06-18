import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, ScatterChart, Scatter } from "recharts";
import { Bot, Clock, MessageCircle, ArrowRight, TrendingUp, Users } from "lucide-react";

const conversationData = [
  { day: "Mon", conversations: 425, avgMessages: 8.2, avgTime: 245 },
  { day: "Tue", conversations: 380, avgMessages: 7.8, avgTime: 230 },
  { day: "Wed", conversations: 445, avgMessages: 8.5, avgTime: 255 },
  { day: "Thu", conversations: 520, avgMessages: 9.1, avgTime: 280 },
  { day: "Fri", conversations: 490, avgMessages: 8.7, avgTime: 265 },
  { day: "Sat", conversations: 320, avgMessages: 7.2, avgTime: 210 },
  { day: "Sun", conversations: 285, avgMessages: 6.9, avgTime: 195 },
];

const responseTimeData = [
  { hour: "00:00", firstResponse: 0.8, avgResponse: 1.1 },
  { hour: "04:00", firstResponse: 0.7, avgResponse: 1.0 },
  { hour: "08:00", firstResponse: 1.2, avgResponse: 1.4 },
  { hour: "12:00", firstResponse: 1.8, avgResponse: 2.1 },
  { hour: "16:00", firstResponse: 2.2, avgResponse: 2.5 },
  { hour: "20:00", firstResponse: 1.5, avgResponse: 1.7 },
];

const handoffData = [
  { week: "W1", handoffs: 145, takeovers: 38, total: 183 },
  { week: "W2", handoffs: 132, takeovers: 35, total: 167 },
  { week: "W3", handoffs: 128, takeovers: 32, total: 160 },
  { week: "W4", handoffs: 115, takeovers: 28, total: 143 },
];

export const AIMetricsTab = () => {
  return (
    <div className="space-y-6">
      {/* AI Performance Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-r from-blue-50 to-cyan-50 border shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">AI Conversations</CardTitle>
            <Bot className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">2,232</div>
            <p className="text-xs text-slate-600">Out of 2,847 total</p>
            <div className="mt-2 text-sm text-green-600 font-medium">78.4% success rate</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 border shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Avg Messages per AI Chat</CardTitle>
            <MessageCircle className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">6.8</div>
            <p className="text-xs text-slate-600">Messages per conversation</p>
            <div className="mt-2 text-sm text-green-600 font-medium">↓ 0.4 from last period</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-purple-50 to-pink-50 border shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Avg AI Resolution Time</CardTitle>
            <Clock className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">3.8m</div>
            <p className="text-xs text-slate-600">For AI-only conversations</p>
            <div className="mt-2 text-sm text-green-600 font-medium">↓ 12s from last period</div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Conversation Volume */}
      <Card className="bg-gradient-to-r from-slate-50 to-gray-50 border shadow-none">
        <CardHeader>
          <CardTitle className="text-slate-900">AI Conversation Volume & Performance</CardTitle>
          <CardDescription>Daily conversation volume with average messages and resolution time</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={conversationData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="day" stroke="#64748b" />
              <YAxis stroke="#64748b" />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'white', 
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                }} 
              />
              <Bar 
                dataKey="conversations" 
                fill="#3b82f6" 
                radius={[4, 4, 0, 0]}
                name="Conversations"
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Response Time Analysis */}
        <Card className="bg-gradient-to-r from-indigo-50 to-blue-50 border shadow-none">
          <CardHeader>
            <CardTitle className="text-slate-900">Response Time Analysis</CardTitle>
            <CardDescription>First message and average response times throughout the day</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={responseTimeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" stroke="#64748b" />
                <YAxis stroke="#64748b" />
                <Tooltip 
                  formatter={(value) => [`${value}s`, '']}
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }} 
                />
                <Area 
                  type="monotone" 
                  dataKey="firstResponse" 
                  stackId="1" 
                  stroke="#6366f1" 
                  fill="#6366f1" 
                  fillOpacity={0.6}
                  name="First Response Time"
                />
                <Area 
                  type="monotone" 
                  dataKey="avgResponse" 
                  stackId="2" 
                  stroke="#8b5cf6" 
                  fill="#8b5cf6" 
                  fillOpacity={0.4}
                  name="Avg Response Time"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Handoff & Takeover Trends */}
        <Card className="bg-gradient-to-r from-orange-50 to-red-50 border shadow-none">
          <CardHeader>
            <CardTitle className="text-slate-900">Handoffs & Takeovers</CardTitle>
            <CardDescription>Weekly trends of AI handoffs vs human takeovers</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={handoffData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="week" stroke="#64748b" />
                <YAxis stroke="#64748b" />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'white', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }} 
                />
                <Bar 
                  dataKey="handoffs" 
                  fill="#f59e0b" 
                  radius={[2, 2, 0, 0]}
                  name="AI Handoffs"
                />
                <Bar 
                  dataKey="takeovers" 
                  fill="#ef4444" 
                  radius={[2, 2, 0, 0]}
                  name="Human Takeovers"
                />
              </BarChart>
            </ResponsiveContainer>
            
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="text-center p-3 bg-orange-100 rounded-lg">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <ArrowRight className="h-4 w-4 text-orange-600" />
                  <span className="text-sm font-medium text-orange-800">Handoffs</span>
                </div>
                <div className="text-lg font-bold text-orange-900">520</div>
                <div className="text-xs text-orange-700">This month</div>
              </div>
              
              <div className="text-center p-3 bg-red-100 rounded-lg">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Users className="h-4 w-4 text-red-600" />
                  <span className="text-sm font-medium text-red-800">Takeovers</span>
                </div>
                <div className="text-lg font-bold text-red-900">133</div>
                <div className="text-xs text-red-700">This month</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};


