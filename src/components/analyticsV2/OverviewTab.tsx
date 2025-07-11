import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import { useEffect, useState } from "react";
import { AnalyticsRepository } from "@/client-side-logic/models/analytics.repository";
import { DateRangeValue } from "@/components/ui/date-range-picker";
import { format, eachDayOfInterval, parseISO } from "date-fns";

interface OverviewTabProps {
  dateRange: DateRangeValue;
  agentId: string;
}

interface DayData {
  date: string;
  aiResolved: number;
  humanHandoff: number;
  humanTakeover: number;
}

interface ResolutionData {
  name: string;
  value: number;
  color: string;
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

export const OverviewTab = ({ dateRange, agentId }: OverviewTabProps) => {
  const [trendData, setTrendData] = useState<DayData[]>([]);
  const [resolutionData, setResolutionData] = useState<ResolutionData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalMetrics, setTotalMetrics] = useState({
    aiResolved: 0,
    humanHandoff: 0,
    humanTakeover: 0,
    totalConversations: 0,
    avgResponseTime: '0s'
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

  const fetchConversationData = async () => {
    if (!agentId || !dateRange.startDate || !dateRange.endDate) {
      return;
    }

    setIsLoading(true);
    const analyticsRepository = new AnalyticsRepository();
    
    try {
      
      const conversationSummaryRaw = await analyticsRepository.getConversationSummary(
        agentId,
        dateRange.startDate.toISOString(),
        dateRange.endDate.toISOString()
      );

      // Normalize the response to always be an array
      let summaryArray: ConversationSummary[] = [];
      if (Array.isArray(conversationSummaryRaw)) {
        summaryArray = conversationSummaryRaw;
      } else if (conversationSummaryRaw && typeof conversationSummaryRaw === 'object') {
        // If it's { data: [...] }
        if (Array.isArray(conversationSummaryRaw.data)) {
          summaryArray = conversationSummaryRaw.data;
        } else {
          // If it's a single object, wrap it in an array
          summaryArray = [conversationSummaryRaw];
        }
      }

      console.log('------ OVERVIEW TAB CONVERSATION SUMMARY ARRAY LENGTH:', summaryArray.length, '------');
      console.log('------ OVERVIEW TAB CONVERSATION SUMMARY ARRAY:', summaryArray, '------');

      if (!Array.isArray(summaryArray) || summaryArray.length === 0) {
        
        setTrendData([]);
        setResolutionData([
          { name: "AI Resolved", value: 0, color: "#f59e0b" },
          { name: "Human Handoff", value: 0, color: "#f59e0b" },
          { name: "Human Takeover", value: 0, color: "#ef4444" }
        ]);
        setTotalMetrics({
          aiResolved: 0,
          humanHandoff: 0,
          humanTakeover: 0,
          totalConversations: 0,
          avgResponseTime: '0s'
        });
        setIsLoading(false);
        return;
      }


      // Process conversation data
      let totalAiResolved = 0;
      let totalHumanHandoff = 0;
      let totalHumanTakeover = 0;
      let totalResponseTimeSeconds = 0;
      let conversationsWithResponseTime = 0;

      // Group conversations by day
      const dayMap = new Map<string, { aiResolved: number; humanHandoff: number; humanTakeover: number }>();

      summaryArray.forEach((conversation: ConversationSummary) => {
        // Determine conversation type based on handoff and is_closed
        let conversationType: 'aiResolved' | 'humanHandoff' | 'humanTakeover' = 'aiResolved';
        
        if (conversation.handoff === 'ai_handoff') {
          conversationType = 'humanHandoff';
        } else if (conversation.handoff === 'human_take_over') {
          conversationType = 'humanTakeover';
        } else if (conversation.is_closed && conversation.handoff === 'ai-in-progress') {
          conversationType = 'aiResolved';
        }

        // Get conversation date (use resolved_at if available, otherwise use current date for open conversations)
        let conversationDate: Date;
        if (conversation.resolved_at) {
          conversationDate = parseISO(conversation.resolved_at);
        } else {
          // For open conversations, we'll need to get the creation date from the conversation
          // For now, let's use the current date as a fallback
          conversationDate = new Date();
        }

        const dayKey = format(conversationDate, 'yyyy-MM-dd');
        const dayDisplay = format(conversationDate, 'MMM dd');

        // Initialize day data if not exists
        if (!dayMap.has(dayKey)) {
          dayMap.set(dayKey, { aiResolved: 0, humanHandoff: 0, humanTakeover: 0 });
        }

        const dayData = dayMap.get(dayKey)!;
        dayData[conversationType]++;

        // Update totals
        if (conversationType === 'aiResolved') {
          totalAiResolved++;
        } else if (conversationType === 'humanHandoff') {
          totalHumanHandoff++;
        } else if (conversationType === 'humanTakeover') {
          totalHumanTakeover++;
        }

        // Calculate average response time
        if (conversation.avg_response_time_blended) {
          const responseTimeSeconds = timeStringToSeconds(conversation.avg_response_time_blended);
          totalResponseTimeSeconds += responseTimeSeconds;
          conversationsWithResponseTime++;
        }
      });

             // Convert day map to array for chart and sort by date
       const dayData: DayData[] = Array.from(dayMap.entries())
         .map(([dayKey, data]) => ({
           date: format(parseISO(dayKey), 'MMM dd'),
           aiResolved: data.aiResolved,
           humanHandoff: data.humanHandoff,
           humanTakeover: data.humanTakeover,
           sortDate: parseISO(dayKey) // Keep original date for sorting
         }))
         .sort((a, b) => a.sortDate.getTime() - b.sortDate.getTime())
         .map(({ sortDate, ...rest }) => rest); // Remove sortDate from final result

      const totalConversations = totalAiResolved + totalHumanHandoff + totalHumanTakeover;
      const avgResponseTimeSeconds = conversationsWithResponseTime > 0 ? totalResponseTimeSeconds / conversationsWithResponseTime : 0;



      setTrendData(dayData);
      setTotalMetrics({
        aiResolved: totalAiResolved,
        humanHandoff: totalHumanHandoff,
        humanTakeover: totalHumanTakeover,
        totalConversations,
        avgResponseTime: secondsToHumanReadable(avgResponseTimeSeconds)
      });

      // Calculate resolution distribution percentages
      if (totalConversations > 0) {
        const aiPercentage = Math.round((totalAiResolved / totalConversations) * 100 * 10) / 10;
        const handoffPercentage = Math.round((totalHumanHandoff / totalConversations) * 100 * 10) / 10;
        const takeoverPercentage = Math.round((totalHumanTakeover / totalConversations) * 100 * 10) / 10;
        
        
        
        setResolutionData([
          { 
            name: "AI Resolved", 
            value: aiPercentage, 
            color: "#10b981" 
          },
          { 
            name: "Human Handoff", 
            value: handoffPercentage, 
            color: "#f59e0b" 
          },
          { 
            name: "Human Takeover", 
            value: takeoverPercentage, 
            color: "#ef4444" 
          }
        ]);
      } else {
        setResolutionData([
          { name: "AI Resolved", value: 0, color: "#10b981" },
          { name: "Human Handoff", value: 0, color: "#f59e0b" },
          { name: "Human Takeover", value: 0, color: "#ef4444" }
        ]);
      }

    } catch (error) {
      console.error('Error fetching conversation data:', error);
      setTrendData([]);
      setResolutionData([
        { name: "AI Resolved", value: 0, color: "#10b981" },
        { name: "Human Handoff", value: 0, color: "#f59e0b" },
        { name: "Human Takeover", value: 0, color: "#ef4444" }
      ]);
      setTotalMetrics({
        aiResolved: 0,
        humanHandoff: 0,
        humanTakeover: 0,
        totalConversations: 0,
        avgResponseTime: '0s'
      });
    }

    setIsLoading(false);
  };

  useEffect(() => {
    fetchConversationData();
  }, [dateRange, agentId]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lg:col-span-2">
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border shadow-none">
            <CardContent className="flex items-center justify-center h-64">
              <div className="text-slate-600">Loading conversation trends...</div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Conversation Trends */}
      <Card className="lg:col-span-2 bg-gradient-to-r from-blue-50 to-indigo-50 border shadow-none ">
        <CardHeader>
          <CardTitle className="text-slate-900">Conversation Resolution Trends</CardTitle>
          <CardDescription>Daily breakdown of how conversations are being resolved</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trendData}>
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
              <Line 
                type="monotone" 
                dataKey="aiResolved" 
                stroke="#10b981" 
                strokeWidth={3}
                dot={{ fill: '#10b981', strokeWidth: 2, r: 6 }}
                name="AI Resolved"
              />
              <Line 
                type="monotone" 
                dataKey="humanHandoff" 
                stroke="#f59e0b" 
                strokeWidth={3}
                dot={{ fill: '#f59e0b', strokeWidth: 2, r: 6 }}
                name="Human Handoff"
              />
              <Line 
                type="monotone" 
                dataKey="humanTakeover" 
                stroke="#ef4444" 
                strokeWidth={3}
                dot={{ fill: '#ef4444', strokeWidth: 2, r: 6 }}
                name="Human Takeover"
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Resolution Distribution */}
      <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 border shadow-none">
        <CardHeader>
          <CardTitle className="text-slate-900">Resolution Distribution</CardTitle>
          <CardDescription>How conversations are currently being resolved</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={resolutionData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={5}
                dataKey="value"
              >
                {resolutionData.map((entry, index) => (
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
            {resolutionData.map((item) => (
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
        </CardContent>
      </Card>

      {/* Key Performance Metrics */}
      <Card className="bg-gradient-to-r from-purple-50 to-pink-50 border shadow-none">
        <CardHeader>
          <CardTitle className="text-slate-900">Key Performance Metrics</CardTitle>
          <CardDescription>Critical indicators for support effectiveness</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-slate-600">AI Self-Resolution Rate</span>
              <span className="text-sm font-medium text-slate-900">
                {totalMetrics.totalConversations > 0 
                  ? Math.round((totalMetrics.aiResolved / totalMetrics.totalConversations) * 100 * 10) / 10 
                  : 0}%
              </span>
            </div>
            <Progress 
              value={totalMetrics.totalConversations > 0 
                ? (totalMetrics.aiResolved / totalMetrics.totalConversations) * 100 
                : 0} 
              className="h-2" 
            />
            <p className="text-xs text-slate-500 mt-1">Conversations solved without human intervention</p>
          </div>
          
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-slate-600">Total Conversations</span>
              <span className="text-sm font-medium text-slate-900">{totalMetrics.totalConversations}</span>
            </div>
            <Progress value={100} className="h-2 text-blue-600" />
            <p className="text-xs text-slate-500 mt-1">Total conversations in selected period</p>
          </div>
          
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-slate-600">Average Response Time</span>
              <span className="text-sm font-medium text-slate-900">{totalMetrics.avgResponseTime}</span>
            </div>
            <Progress value={100} className="h-2 text-green-600" />
            <p className="text-xs text-slate-500 mt-1">Average response time across all conversations</p>
          </div>
          
          {/* <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-slate-600">Human Escalation Rate</span>
              <span className="text-sm font-medium text-slate-900">
                {totalMetrics.totalConversations > 0 
                  ? Math.round(((totalMetrics.humanHandoff + totalMetrics.humanTakeover) / totalMetrics.totalConversations) * 100 * 10) / 10 
                  : 0}%
              </span>
            </div>
            <Progress 
              value={totalMetrics.totalConversations > 0 
                ? ((totalMetrics.humanHandoff + totalMetrics.humanTakeover) / totalMetrics.totalConversations) * 100 
                : 0} 
              className="h-2" 
            />
            <p className="text-xs text-slate-500 mt-1">Conversations requiring human assistance</p>
          </div> */}
        </CardContent>
      </Card>
    </div>
  );
};



