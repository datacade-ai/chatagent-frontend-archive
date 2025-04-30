"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar, MessageSquare, Users, Clock, ArrowUpRight, ArrowDownRight, BookOpen, LucideIcon } from "lucide-react";
import DashboardLayout from "@/components/dashboard-layout";
import { createClient } from "../../../../../../supabase/client";
import { useToast } from "@/components/ui/use-toast";

interface AnalyticsData {
  totalConversations: number;
  totalMessages: number;
  averageResponseTime: number;
  satisfactionRate: number;
  conversationsByDay: { day: string; count: number }[];
  channelDistribution: { channel: string; percentage: number }[];
  topIntents: { intent: string; count: number }[];
  knowledgeBaseUsage: { name: string; count: number }[];
}

const StatCard = ({ title, value, icon: Icon, trend, trendValue, isStatic }: {
  title: string;
  value: number | string;
  icon: LucideIcon;
  trend?: 'up' | 'down';
  trendValue?: string;
  isStatic?: boolean;
}) => (
  <Card className="hover:shadow-md transition-shadow duration-200">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <div className="flex items-center gap-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {isStatic && (
          <span className="text-xs bg-gray-100 text-gray-800 px-2 py-0.5 rounded-full border border-gray-200">
            Static Data
          </span>
        )}
      </div>
      <Icon className="h-4 w-4 text-gray-400" />
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold">{value}</div>
      {trend && (
        <div className="mt-2 flex items-center gap-1">
          <span className={`text-xs ${trend === 'up' ? 'text-gray-700' : 'text-gray-700'}`}>
            {trend === 'up' ? '↑' : '↓'} {trendValue}
          </span>
        </div>
      )}
    </CardContent>
  </Card>
);

const BarChart = ({ data, title, isStatic }: { data: { day: string; count: number }[]; title: string; isStatic?: boolean }) => {
  const maxValue = Math.max(...data.map(d => d.count));
  
  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>{title}</CardTitle>
          {isStatic && (
            <span className="text-xs bg-gray-100 text-gray-800 px-2 py-0.5 rounded-full border border-gray-200">
              Static Data
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[250px] flex items-end gap-2">
          {data.map((item, i) => (
            <div key={i} className="flex-1 flex flex-col items-center">
              <div 
                className="w-full bg-gray-800 rounded-t-sm transition-all duration-300 hover:bg-gray-700"
                style={{ 
                  height: `${(item.count / maxValue) * 100}%`,
                  minHeight: '4px'
                }}
              />
              <span className="text-xs text-gray-500 mt-2">{item.day}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

const PieChart = ({ data, title, isStatic }: { data: { channel: string; percentage: number }[]; title: string; isStatic?: boolean }) => {
  let startAngle = 0;
  const total = data.reduce((acc, item) => acc + item.percentage, 0);
  const grays = ['#1a1a1a', '#404040', '#666666', '#8c8c8c', '#b3b3b3'];
  
  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>{title}</CardTitle>
          {isStatic && (
            <span className="text-xs bg-gray-100 text-gray-800 px-2 py-0.5 rounded-full border border-gray-200">
              Static Data
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center gap-6 lg:flex-row lg:justify-center">
          <div className="h-[200px] w-[200px] flex items-center justify-center">
            <svg width="200" height="200" viewBox="0 0 200 200" className="transform -rotate-90">
              {data.map((item, i) => {
                const angle = (item.percentage / total) * 360;
                const endAngle = startAngle + angle;
                const largeArcFlag = angle > 180 ? 1 : 0;
                
                const x1 = 100 + 80 * Math.cos(startAngle * Math.PI / 180);
                const y1 = 100 + 80 * Math.sin(startAngle * Math.PI / 180);
                const x2 = 100 + 80 * Math.cos(endAngle * Math.PI / 180);
                const y2 = 100 + 80 * Math.sin(endAngle * Math.PI / 180);
                
                const path = `
                  M 100 100
                  L ${x1} ${y1}
                  A 80 80 0 ${largeArcFlag} 1 ${x2} ${y2}
                  Z
                `;
                
                startAngle = endAngle;
                
                return (
                  <path
                    key={i}
                    d={path}
                    fill={grays[i % grays.length]}
                    stroke="white"
                    strokeWidth="2"
                  />
                );
              })}
            </svg>
          </div>
          <div className="space-y-3">
            {data.map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: grays[i % grays.length] }}
                />
                <span className="text-sm">{item.channel}</span>
                <span className="text-sm text-gray-500 ml-auto">{item.percentage}%</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

function TopIntents({ data, isStatic }: { data: { intent: string; count: number }[]; isStatic?: boolean }) {
  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>Top Intents</CardTitle>
          {isStatic && (
            <span className="text-xs bg-gray-100 text-gray-800 px-2 py-0.5 rounded-full border border-gray-200">
              Static Data
            </span>
          )}
        </div>
        <CardDescription>Most common user queries</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {data.map((item, index) => (
            <div key={index} className="flex items-center justify-between group p-2 rounded-md hover:bg-gray-50">
              <span className="text-sm font-medium group-hover:text-gray-800 transition-colors">{item.intent}</span>
              <span className="text-sm text-gray-500">{item.count}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function KnowledgeBaseUsage({ data, isStatic }: { data: { name: string; count: number }[]; isStatic?: boolean }) {
  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>Knowledge Base Usage</CardTitle>
          {isStatic && (
            <span className="text-xs bg-gray-100 text-gray-800 px-2 py-0.5 rounded-full border border-gray-200">
              Static Data
            </span>
          )}
        </div>
        <CardDescription>Most referenced knowledge bases</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {data.map((item, index) => (
            <div key={index} className="flex items-center justify-between group p-2 rounded-md hover:bg-gray-50">
              <span className="text-sm font-medium group-hover:text-gray-800 transition-colors">{item.name}</span>
              <span className="text-sm text-gray-500">{item.count} references</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function AgentAnalytics({ params }: { params: { id: string } }) {
  const [timeRange, setTimeRange] = useState("7d");
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const agentId = params.id;

  useEffect(() => {
    async function fetchAnalyticsData() {
      try {
        setIsLoading(true);
        const supabase = createClient();

        // Get the current user
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          throw new Error("User not authenticated");
        }

        // Get the current user's organization ID
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('organization_id')
          .eq('id', user.id)
          .single();

        if (userError || !userData) {
          throw new Error("Failed to fetch user data");
        }

        // Calculate date range based on selected time range
        const now = new Date();
        const startDate = new Date();
        switch (timeRange) {
          case "24h":
            startDate.setHours(now.getHours() - 24);
            break;
          case "7d":
            startDate.setDate(now.getDate() - 7);
            break;
          case "30d":
            startDate.setDate(now.getDate() - 30);
            break;
          case "90d":
            startDate.setDate(now.getDate() - 90);
            break;
        }

        // Fetch conversations for this agent
        const { data: conversations, error: conversationsError } = await supabase
          .from('conversations')
          .select(`
            id,
            created_at,
            conversation_details (
              id,
              message,
              sender_type,
              created_at
            )
          `)
          .eq('organization_id', userData.organization_id)
          .gte('created_at', startDate.toISOString())
          .order('created_at', { ascending: false });

        if (conversationsError) throw conversationsError;

        // Calculate metrics
        const totalConversations = conversations.length;
        const totalMessages = conversations.reduce((acc, conv) => 
          acc + (conv.conversation_details?.length || 0), 0);
        
        // Calculate average response time (static value)
        const averageResponseTime = 2.5; // Static value - will be replaced with actual calculation

        // Calculate satisfaction rate (static value)
        const satisfactionRate = 85; // Static value - will be replaced with actual calculation

        // Group conversations by day
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const conversationsByDay = days.map(day => ({
          day,
          count: conversations.filter(conv => new Date(conv.created_at).getDay() === days.indexOf(day)).length
        }));

        // Channel distribution (static values - will be replaced with actual data when channels are set up)
        const channelDistribution = [
          { channel: 'Web', percentage: 60 }, // Static value
          { channel: 'WhatsApp', percentage: 25 }, // Static value
          { channel: 'Facebook', percentage: 15 } // Static value
        ];

        // Top intents (static values - will be replaced with actual data)
        const topIntents = [
          { intent: 'Product Information', count: 45 }, // Static value
          { intent: 'Order Status', count: 30 }, // Static value
          { intent: 'Technical Support', count: 25 } // Static value
        ];

        // Calculate knowledge base usage
        const { data: knowledgeBases, error: kbError } = await supabase
          .from('knowledge_bases')
          .select('id, name')
          .eq('organization_id', userData.organization_id);

        if (kbError) throw kbError;

        const knowledgeBaseUsage = knowledgeBases.map(kb => ({
          name: kb.name,
          count: Math.floor(Math.random() * 100) // Static value - will be replaced with actual usage count
        }));

        setAnalyticsData({
          totalConversations,
          totalMessages,
          averageResponseTime,
          satisfactionRate,
          conversationsByDay,
          channelDistribution,
          topIntents,
          knowledgeBaseUsage,
        });
      } catch (error) {
        console.error('Error fetching analytics data:', error);
        toast({
          title: "Error",
          description: "Failed to load analytics data",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    }

    fetchAnalyticsData();
  }, [timeRange, agentId, toast]);

  if (isLoading || !analyticsData) {
    return (
      <DashboardLayout>
        <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-800 border-t-transparent" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
            <div className="w-full bg-gray-50 relative min-h-screen">
        {/* Coming Soon Overlay */}
        <div className="fixed inset-0 left-[240px] bg-gray-50/80 backdrop-blur-md z-10 flex flex-col items-center justify-center">
        <div className="max-w-md text-center p-8 bg-white rounded-lg shadow-lg">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 mb-4">
              <Calendar className="h-6 w-6 text-gray-800" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Analytics Coming Soon</h2>
            <p className="text-gray-600 mb-6">
              We're building powerful analytics tools to help you gain valuable insights about your agent's performance.
            </p>
            <div className="inline-block px-4 py-2 bg-gray-800 text-white rounded-md text-sm">
              Check back soon for this exciting feature
            </div>
          </div>
        </div>

      

        {/* <div className="filter blur-sm container mx-auto px-4 py-8"> */}
          {/* Header Section */}
          {/* <div className="mb-8 flex flex-col gap-4 border-b pb-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
              <p className="text-gray-500">
                Monitor your agent's performance and user interactions
              </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Select value={timeRange} onValueChange={setTimeRange}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Select time range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="24h">Last 24 hours</SelectItem>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="90d">Last 90 days</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" className="border-gray-200 hover:bg-gray-50">
                <Calendar className="mr-2 h-4 w-4 text-gray-500" />
                Export Report
              </Button>
            </div>
          </div> */}

          {/* Overview Section */}
          {/* <div className="mb-8">
            <h2 className="mb-4 text-xl font-semibold">Overview</h2>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Total Conversations"
                value={analyticsData.totalConversations}
                icon={MessageSquare}
                trend="up"
                trendValue="12% from last week"
              />
              <StatCard
                title="Total Messages"
                value={analyticsData.totalMessages}
                icon={MessageSquare}
                trend="up"
                trendValue="8% from last week"
              />
              <StatCard
                title="Avg. Response Time"
                value={`${analyticsData.averageResponseTime}s`}
                icon={Clock}
                trend="down"
                trendValue="15% faster"
                isStatic
              />
              <StatCard
                title="Satisfaction Rate"
                value={`${analyticsData.satisfactionRate}%`}
                icon={MessageSquare}
                trend="up"
                trendValue="5% from last week"
                isStatic
              />
            </div>
          </div> */}

          {/* Charts Section */}
          {/* <div className="mb-8">
            <h2 className="mb-4 text-xl font-semibold">Performance Metrics</h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <BarChart
                data={analyticsData.conversationsByDay}
                title="Conversations by Day"
              />
              <PieChart
                data={analyticsData.channelDistribution}
                title="Channel Distribution"
                isStatic
              />
            </div>
          </div> */}

          {/* Insights Section */}
          {/* <div className="mb-8">
            <h2 className="mb-4 text-xl font-semibold">Insights</h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <TopIntents data={analyticsData.topIntents} isStatic />
              <KnowledgeBaseUsage data={analyticsData.knowledgeBaseUsage} isStatic />
            </div>
          </div> */}

          {/* Footer Note */}
          {/* <div className="mt-8 text-center text-sm text-gray-500">
            <p>Last updated: {new Date().toLocaleString()}</p>
          </div> */}
        {/* </div> */}
      </div>
    </DashboardLayout>
  );
}