import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, } from "recharts";
import { Bot, Clock, MessageCircle, ArrowRight, TrendingUp, Users } from "lucide-react";
// import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Pie, PieChart, Cell, LineChart, Line } from "recharts";

interface DayData {
  date: string;
  aiResolved: number;
  humanHandoff: number;
  humanTakeover: number;
  aiInProgress: number;
  aiTotal: number;
  conversations: number;
  avgMessages: number;
  avgTime: number;
}

interface ResponseTimeData {
  hour: string;
  firstResponse: number;
  avgResponse: number;
}

interface HandoffData {
  week: string;
  handoffs: number;
  takeovers: number;
  total: number;
}

interface ResolutionData {
  name: string;
  value: number;
  color: string;
}

interface ProcessedAnalytics {
  totalConversations: number;
  aiResolved: number;
  humanHandoff: number;
  humanTakeover: number;
  aiInProgress: number;
  totalAiConversations: number;
  aiResolutionRate: number;
  avgResponseTime: string;
  avgAiResponseTime: string;
  avgHumanResponseTime: string;
  avgAiResolutionTime: string;
  avgMessagesPerConversation: number;
  avgAiMessagesPerConversation: number;
  humanEscalationRate: number;
  dailyTrends: DayData[];
  responseTimeByHour: ResponseTimeData[];
  handoffData: HandoffData[];
  resolutionDistribution: ResolutionData[];
  sentimentData: SentimentData[];
  conversationTimeSeriesData: ConversationTimeSeriesData[];
  isLoading: boolean;
  error: string | null;
}

interface SentimentData {
  name: string;
  value: number;
  color: string;
}

interface ConversationTimeSeriesData {
  date: string;
  total: number;
  positive: number;
  negative: number;
  neutral: number;
}

interface AIMetricsTabProps {
  analytics: ProcessedAnalytics;
}

export const AIMetricsTab = ({ analytics }: AIMetricsTabProps) => {

  let dummy= [
    {
      "date": "Jul 01",
      "total": 2,
      "positive": 0,
      "negative": 0,
      "neutral": 7,
      "sortDate": "2025-06-30T19:00:00.000Z"
    },
    {
      "date": "Jul 02",
      "total": 2,
      "positive": 10,
      "negative": 0,
      "neutral": 2,
      "sortDate": "2025-07-01T19:00:00.000Z"
    },
    {
      "date": "Jul 03",
      "total": 15,
      "positive": 50,
      "negative": 31,
      "neutral": 14,
      "sortDate": "2025-07-02T19:00:00.000Z"
    },
    {
      "date": "Jul 04",
      "total": 12,
      "positive": 20,
      "negative": 10,
      "neutral": 12,
      "sortDate": "2025-07-03T19:00:00.000Z"
    },
    {
      "date": "Jul 07",
      "total": 2,
      "positive": 44,
      "negative": 10,
      "neutral": 2,
      "sortDate": "2025-07-06T19:00:00.000Z"
    },
    {
      "date": "Jul 09",
      "total": 16,
      "positive": 20,
      "negative": 0,
      "neutral": 16,
      "sortDate": "2025-07-08T19:00:00.000Z"
    },
    {
      "date": "Jul 10",
      "total": 1,
      "positive": 0,
      "negative": 20,
      "neutral": 1,
      "sortDate": "2025-07-09T19:00:00.000Z"
    },
    {
      "date": "Jul 11",
      "total": 14,
      "positive": 0,
      "negative": 40,
      "neutral": 14,
      "sortDate": "2025-07-10T19:00:00.000Z"
    },
    {
      "date": "Jul 12",
      "total": 4,
      "positive": 111,
      "negative": 1,
      "neutral": 3,
      "sortDate": "2025-07-11T19:00:00.000Z"
    },
    {
      "date": "Jul 14",
      "total": 45,
      "positive": 20,
      "negative": 1,
      "neutral": 44,
      "sortDate": "2025-07-13T19:00:00.000Z"
    },
    {
      "date": "Jul 15",
      "total": 8,
      "positive": 20,
      "negative": 0,
      "neutral": 8,
      "sortDate": "2025-07-14T19:00:00.000Z"
    },
    {
      "date": "Jul 16",
      "total": 6,
      "positive": 0,
      "negative": 30,
      "neutral": 6,
      "sortDate": "2025-07-15T19:00:00.000Z"
    },
    {
      "date": "Jul 17",
      "total": 31,
      "positive": 20,
      "negative": 30,
      "neutral": 31,
      "sortDate": "2025-07-16T19:00:00.000Z"
    },
    {
      "date": "Jul 18",
      "total": 19,
      "positive": 89,
      "negative": 20,
      "neutral": 19,
      "sortDate": "2025-07-17T19:00:00.000Z"
    },
    {
      "date": "Jul 22",
      "total": 1,
      "positive": 20,
      "negative": 0,
      "neutral": 1,
      "sortDate": "2025-07-21T19:00:00.000Z"
    },
    {
      "date": "Jul 23",
      "total": 5,
      "positive": 1,
      "negative": 2,
      "neutral": 2,
      "sortDate": "2025-07-22T19:00:00.000Z"
    },
    {
      "date": "Jul 24",
      "total": 1,
      "positive": 0,
      "negative": 1,
      "neutral": 0,
      "sortDate": "2025-07-23T19:00:00.000Z"
    },
    {
      "date": "Jul 29",
      "total": 2,
      "positive": 0,
      "negative": 0,
      "neutral": 2,
      "sortDate": "2025-07-28T19:00:00.000Z"
    },
    {
      "date": "Jul 30",
      "total": 191,
      "positive": 0,
      "negative": 3,
      "neutral": 188,
      "sortDate": "2025-07-29T19:00:00.000Z"
    }
  ]

  console.log('analytics', analytics);
  console.log('analytics.conversationTimeSeriesData', analytics.conversationTimeSeriesData);
  if (analytics.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-r from-blue-50 to-cyan-50 border shadow-none">
            <CardContent className="flex items-center justify-center h-32">
              <div className="text-slate-600">Loading AI metrics...</div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (analytics.error) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card className="bg-gradient-to-r from-red-50 to-pink-50 border shadow-none">
            <CardContent className="flex items-center justify-center h-32">
              <div className="text-red-600">Error loading AI metrics: {analytics.error}</div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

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
            <div className="text-2xl font-bold text-slate-900">{analytics.totalAiConversations}</div>
            <p className="text-xs text-slate-600">{analytics.aiResolved} resolved, {analytics.aiInProgress} ongoing</p>
            <div className="mt-2 text-sm text-green-600 font-medium">
              {analytics.aiResolutionRate}% completion rate
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 border shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Avg Messages per AI Chat</CardTitle>
            <MessageCircle className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{analytics.avgAiMessagesPerConversation}</div>
            <p className="text-xs text-slate-600">Messages per AI conversation</p>
            <div className="mt-2 text-sm text-green-600 font-medium">Ongoing + resolved AI chats</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-r from-purple-50 to-pink-50 border shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Avg AI Resolution Time</CardTitle>
            <Clock className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{analytics.avgAiResolutionTime}</div>
            <p className="text-xs text-slate-600">For AI-only conversations</p>
            <div className="mt-2 text-sm text-green-600 font-medium">Based on current data</div>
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
            <BarChart data={analytics.dailyTrends}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="date" stroke="#64748b" />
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
                dataKey="aiTotal" 
                fill="#3b82f6" 
                radius={[4, 4, 0, 0]}
                name="AI Conversations (Ongoing + Resolved)"
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Response Time Analysis */}
       
          <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 border shadow-none">
        <CardHeader>
          <CardTitle className="text-slate-900">Sentiment Analysis</CardTitle>
          <CardDescription>Customer sentiment distribution across conversations</CardDescription>
        </CardHeader>
        <CardContent>
          {analytics.sentimentData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={analytics.sentimentData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {analytics.sentimentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value) => [`${value}%`, 'Percentage']}
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                    }} 
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-4 space-y-2">
                {analytics.sentimentData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-sm text-slate-600">{item.name}</span>
                    </div>
                    <span className="text-sm font-medium text-slate-900">{item.value}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-64">
              <div className="text-center text-slate-500">
                <div className="text-lg font-medium mb-2">No sentiment data available</div>
                <div className="text-sm">Sentiment analysis data will appear here when available</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
          
        
        {/* Conversation Summary Time Series */}
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border shadow-none">
          <CardHeader>
            <CardTitle className="text-slate-900">User Sentiment Trend</CardTitle>
            <CardDescription>Daily conversation volume with sentiment breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.conversationTimeSeriesData.length > 0 ? (
              <ResponsiveContainer width="100%" height={350}>
                <LineChart data={analytics.conversationTimeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" stroke="#64748b" />
                  <YAxis stroke="#64748b" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                    }}
                    formatter={(value, name) => {
                      const displayName = name === 'positive' ? 'Positive' : 
                                        name === 'negative' ? 'Negative' : 
                                        name === 'neutral' ? 'Neutral' : name;
                      return [value, displayName];
                    }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="positive" 
                    stroke="#10b981" 
                    strokeWidth={2}
                    dot={{ fill: '#ffffff', stroke: '#10b981', strokeWidth: 2, r: 4 }}
                    activeDot={{ 
                      r: 6, 
                      fill: '#10b981', 
                      stroke: '#ffffff', 
                      strokeWidth: 3,
                      filter: 'drop-shadow(0 2px 4px rgba(16, 185, 129, 0.3))'
                    }}
                    name="positive"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="neutral" 
                    stroke="#f59e0b" 
                strokeWidth={2}
                dot={{ fill: '#ffffff', stroke: '#f59e0b', strokeWidth: 2, r: 4 }}
                activeDot={{ 
                  r: 6, 
                  fill: '#f59e0b', 
                  stroke: '#ffffff', 
                  strokeWidth: 3,
                  filter: 'drop-shadow(0 2px 4px rgba(245, 158, 11, 0.3))'
                }}
                    name="neutral"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="negative" 
                    stroke="#ef4444" 
                strokeWidth={2}
                dot={{ fill: '#ffffff', stroke: '#ef4444', strokeWidth: 2, r: 4 }}
                activeDot={{ 
                  r: 6, 
                  fill: '#ef4444', 
                  stroke: '#ffffff', 
                  strokeWidth: 3,
                  filter: 'drop-shadow(0 2px 4px rgba(239, 68, 68, 0.3))'
                }}
                    name="negative"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-80">
                <div className="text-center text-slate-500">
                  <div className="text-lg font-medium mb-2">No conversation data available</div>
                  <div className="text-sm">Conversation timeline will appear here when data is available</div>
                </div>
              </div>
            )}
          </CardContent>
          
        </Card>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Handoff & Takeover Trends */}
        <Card className="bg-gradient-to-r from-orange-50 to-red-50 border shadow-none">
          <CardHeader>
            <CardTitle className="text-slate-900">Handoffs & Takeovers</CardTitle>
            <CardDescription>Weekly trends of AI handoffs vs human takeovers</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analytics.handoffData}>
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
                <div className="text-lg font-bold text-orange-900">
                  {analytics.handoffData.reduce((sum, week) => sum + week.handoffs, 0)}
                </div>
                <div className="text-xs text-orange-700">This period</div>
              </div>
              
              <div className="text-center p-3 bg-red-100 rounded-lg">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Users className="h-4 w-4 text-red-600" />
                  <span className="text-sm font-medium text-red-800">Takeovers</span>
                </div>
                <div className="text-lg font-bold text-red-900">
                  {analytics.handoffData.reduce((sum, week) => sum + week.takeovers, 0)}
                </div>
                <div className="text-xs text-red-700">This period</div>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-r from-indigo-50 to-blue-50 border shadow-none">
          <CardHeader>
            <CardTitle className="text-slate-900">Response Time Analysis</CardTitle>
            <CardDescription>First message and average response times throughout the day</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={analytics.responseTimeByHour}>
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
      </div>
    </div>
  );
};


