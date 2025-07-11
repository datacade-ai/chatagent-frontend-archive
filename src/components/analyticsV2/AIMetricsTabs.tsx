import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, ScatterChart, Scatter } from "recharts";
import { Bot, Clock, MessageCircle, ArrowRight, TrendingUp, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { AnalyticsRepository } from "@/client-side-logic/models/analytics.repository";
import { DateRangeValue } from "@/components/ui/date-range-picker";
import { format, parseISO } from "date-fns";

interface AIMetricsTabProps {
  dateRange: DateRangeValue;
  agentId: string;
}

interface ConversationSummary {
  conversation_id: string;
  resolved_at: string | null;
  is_closed: boolean;
  handoff: string;
  messages_per_conversation: number;
  avg_response_time_blended: string;
  avg_human_response_time: string | null;
  avg_ai_response_time: string;
  total_resolution_time: string;
}

interface DayData {
  date: string;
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

export const AIMetricsTab = ({ dateRange, agentId }: AIMetricsTabProps) => {
  const [conversationData, setConversationData] = useState<DayData[]>([]);
  const [responseTimeData, setResponseTimeData] = useState<ResponseTimeData[]>([]);
  const [handoffData, setHandoffData] = useState<HandoffData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [aiMetrics, setAiMetrics] = useState({
    aiConversations: 0,
    totalConversations: 0,
    avgMessagesPerChat: 0,
    avgAiResolutionTime: '0s'
  });

  // Utility function to convert PostgreSQL time format to seconds
  const timeStringToSeconds = (timeString: string): number => {
    if (!timeString) return 0;
    
    const parts = timeString.split(':');
    if (parts.length < 3) return 0;
    
    const hours = parseInt(parts[0], 10);
    const minutes = parseInt(parts[1], 10);
    const secondsWithMicro = parseFloat(parts[2]);
    
    return hours * 3600 + minutes * 60 + secondsWithMicro;
  };

  // Utility function to convert seconds to human-readable format
  const secondsToHumanReadable = (seconds: number): string => {
    if (seconds < 60) {
      return `${Math.round(seconds)}s`;
    } else if (seconds < 3600) {
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = Math.round(seconds % 60);
      return `${minutes}m ${remainingSeconds}s`;
    } else {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      return `${hours}h ${minutes}m`;
    }
  };

  const fetchAnalyticsData = async () => {
    if (!agentId || !dateRange.startDate || !dateRange.endDate) {
      return;
    }
    setIsLoading(true);
    const analyticsRepository = new AnalyticsRepository();
    try {
      // Fetch agent summary
      const agentSummary = await analyticsRepository.getAgentSummary(
        agentId,
        dateRange.startDate.toISOString(),
        dateRange.endDate.toISOString()
      );
      // Fetch conversation summary
      const conversationSummaryRaw = await analyticsRepository.getConversationSummary(
        agentId,
        dateRange.startDate.toISOString(),
        dateRange.endDate.toISOString()
      );
      // Normalize conversation summary
      let summaryArray: ConversationSummary[] = [];
      if (Array.isArray(conversationSummaryRaw)) {
        summaryArray = conversationSummaryRaw;
      } else if (conversationSummaryRaw && typeof conversationSummaryRaw === 'object') {
        if (Array.isArray(conversationSummaryRaw.data)) {
          summaryArray = conversationSummaryRaw.data;
        } else {
          summaryArray = [conversationSummaryRaw];
        }
      }
      // Calculate AI conversations using agent summary
      const totalConversations = agentSummary?.conversation_count_total ?? 0;
      const humanHandoffs = agentSummary?.conversation_human_handoff ?? 0;
      const humanTakeovers = agentSummary?.conversation_human_takeover ?? 0;
      const aiConversations = totalConversations - (humanHandoffs + humanTakeovers);
      // Process averages from conversation summary
      let totalMessages = 0;
      // --- NEW LOGIC FOR AVG AI RESOLUTION TIME ---
      const aiResolvedConversations = summaryArray.filter(
        c => c.resolved_at && c.avg_human_response_time == null && c.total_resolution_time
      );
      const totalAiResolutionSeconds = aiResolvedConversations.reduce((sum, c) => {
        return sum + timeStringToSeconds(c.total_resolution_time);
      }, 0);
      const avgAiResolutionSeconds = aiResolvedConversations.length > 0
        ? totalAiResolutionSeconds / aiResolvedConversations.length
        : 0;
      // --- END NEW LOGIC ---
      let totalResolutionTimeSeconds = 0;
      let conversationsWithResolutionTime = 0;
      // Group conversations by day
      const dayMap = new Map<string, { conversations: number; messages: number; resolutionTime: number }>();
      summaryArray.forEach((conversation: ConversationSummary) => {
        // Get conversation date
        let conversationDate: Date;
        if (conversation.resolved_at) {
          conversationDate = parseISO(conversation.resolved_at);
        } else {
          conversationDate = new Date();
        }
        const dayKey = format(conversationDate, 'yyyy-MM-dd');
        // Initialize day data if not exists
        if (!dayMap.has(dayKey)) {
          dayMap.set(dayKey, { conversations: 0, messages: 0, resolutionTime: 0 });
        }
        const dayData = dayMap.get(dayKey)!;
        dayData.conversations++;
        dayData.messages += conversation.messages_per_conversation;
        // Calculate resolution time
        if (conversation.total_resolution_time) {
          const resolutionTimeSeconds = timeStringToSeconds(conversation.total_resolution_time);
          dayData.resolutionTime += resolutionTimeSeconds;
          totalResolutionTimeSeconds += resolutionTimeSeconds;
          conversationsWithResolutionTime++;
        }
        totalMessages += conversation.messages_per_conversation;
      });
      // Convert day map to array for chart
      const dayData: DayData[] = Array.from(dayMap.entries())
        .map(([dayKey, data]) => ({
          date: format(parseISO(dayKey), 'MMM dd'),
          conversations: data.conversations,
          avgMessages: data.conversations > 0 ? Math.round((data.messages / data.conversations) * 10) / 10 : 0,
          avgTime: data.conversations > 0 ? Math.round(data.resolutionTime / data.conversations) : 0,
          sortDate: parseISO(dayKey)
        }))
        .sort((a, b) => a.sortDate.getTime() - b.sortDate.getTime())
        .map(({ sortDate, ...rest }) => rest);
      // Calculate averages
      const avgMessagesPerChat = totalConversations > 0 ? Math.round((totalMessages / totalConversations) * 10) / 10 : 0;
      // Use new avgAiResolutionSeconds for the card
      setConversationData(dayData);
      setAiMetrics({
        aiConversations,
        totalConversations,
        avgMessagesPerChat,
        avgAiResolutionTime: secondsToHumanReadable(avgAiResolutionSeconds)
      });
      // Process real response time data from conversation summary
      const responseTimeMap = new Map<string, { firstResponse: number; avgResponse: number; count: number }>();
      summaryArray.forEach((conversation: ConversationSummary) => {
        if (conversation.resolved_at) {
          const hour = format(parseISO(conversation.resolved_at), 'HH:00');
          if (!responseTimeMap.has(hour)) {
            responseTimeMap.set(hour, { firstResponse: 0, avgResponse: 0, count: 0 });
          }
          const hourData = responseTimeMap.get(hour)!;
          if (conversation.avg_ai_response_time) {
            const responseTimeSeconds = timeStringToSeconds(conversation.avg_ai_response_time);
            hourData.avgResponse += responseTimeSeconds;
            hourData.count++;
          }
        }
      });
      const realResponseTimeData: ResponseTimeData[] = Array.from(responseTimeMap.entries())
        .map(([hour, data]) => ({
          hour,
          firstResponse: data.count > 0 ? Math.round((data.avgResponse / data.count) * 10) / 10 : 0,
          avgResponse: data.count > 0 ? Math.round((data.avgResponse / data.count) * 10) / 10 : 0
        }))
        .sort((a, b) => a.hour.localeCompare(b.hour));
      setResponseTimeData(realResponseTimeData.length > 0 ? realResponseTimeData : []);
      // Process real handoff data from conversation summary
      const handoffMap = new Map<string, { handoffs: number; takeovers: number }>();
      summaryArray.forEach((conversation: ConversationSummary) => {
        if (conversation.resolved_at) {
          const week = `W${Math.ceil(parseISO(conversation.resolved_at).getDate() / 7)}`;
          if (!handoffMap.has(week)) {
            handoffMap.set(week, { handoffs: 0, takeovers: 0 });
          }
          const weekData = handoffMap.get(week)!;
          if (conversation.handoff === 'ai_handoff') {
            weekData.handoffs++;
          } else if (conversation.handoff === 'human_take_over') {
            weekData.takeovers++;
          }
        }
      });
      const realHandoffData: HandoffData[] = Array.from(handoffMap.entries())
        .map(([week, data]) => ({
          week,
          handoffs: data.handoffs,
          takeovers: data.takeovers,
          total: data.handoffs + data.takeovers
        }))
        .sort((a, b) => a.week.localeCompare(b.week));
      setHandoffData(realHandoffData.length > 0 ? realHandoffData : []);
    } catch (error) {
      console.error('Error fetching analytics data:', error);
      setAiMetrics({
        aiConversations: 0,
        totalConversations: 0,
        avgMessagesPerChat: 0,
        avgAiResolutionTime: '0s'
      });
      setConversationData([]);
      setResponseTimeData([]);
      setHandoffData([]);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchAnalyticsData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange, agentId]);

  if (isLoading) {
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
            <div className="text-2xl font-bold text-slate-900">{aiMetrics.aiConversations}</div>
            <p className="text-xs text-slate-600">Out of {aiMetrics.totalConversations} total</p>
            <div className="mt-2 text-sm text-green-600 font-medium">
              {aiMetrics.totalConversations > 0 
                ? Math.round((aiMetrics.aiConversations / aiMetrics.totalConversations) * 100 * 10) / 10 
                : 0}% success rate
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 border shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Avg Messages per AI Chat</CardTitle>
            <MessageCircle className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{aiMetrics.avgMessagesPerChat}</div>
            <p className="text-xs text-slate-600">Messages per conversation</p>
            <div className="mt-2 text-sm text-green-600 font-medium">Based on current data</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-r from-purple-50 to-pink-50 border shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Avg AI Resolution Time</CardTitle>
            <Clock className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{aiMetrics.avgAiResolutionTime}</div>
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
            <BarChart data={conversationData}>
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
                <div className="text-lg font-bold text-orange-900">
                  {handoffData.reduce((sum, week) => sum + week.handoffs, 0)}
                </div>
                <div className="text-xs text-orange-700">This period</div>
              </div>
              
              <div className="text-center p-3 bg-red-100 rounded-lg">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Users className="h-4 w-4 text-red-600" />
                  <span className="text-sm font-medium text-red-800">Takeovers</span>
                </div>
                <div className="text-lg font-bold text-red-900">
                  {handoffData.reduce((sum, week) => sum + week.takeovers, 0)}
                </div>
                <div className="text-xs text-red-700">This period</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};


