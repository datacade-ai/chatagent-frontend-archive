'use client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AIMetricsTab } from "@/components/analyticsV2/AIMetricsTabs";
import { HumanMetricsTab } from "@/components/analyticsV2/HumanMetricsTab";
import { OverviewTab } from "@/components/analyticsV2/OverviewTab";
import { DashboardHeader } from "@/components/analyticsV2/DashboardHeader";
import { Bot, Users, TrendingUp, MessageSquare } from "lucide-react";
import { useEffect, useState } from "react";
import { AnalyticsRepository } from "@/client-side-logic/models/analytics.repository";
import { useParams } from "next/navigation";
import DateRangePicker, { DateRangeValue } from "@/components/ui/date-range-picker";
import { addDays } from "date-fns";

// Utility function to convert seconds to human-readable format
const formatTimeToHumanReadable = (seconds: number): string => {
  if (seconds < 60) {
    return `${seconds.toFixed(2)}s`;
  } else if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = (seconds % 60).toFixed(2);
    return `${minutes}m ${remainingSeconds}s`;
  } else {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  }
};

const Index = () => {

  const [conversationCount, setConversationCount] = useState(0);
  const [aiResolutionRate, setAiResolutionRate] = useState(0);
  const [humanHandoffs, setHumanHandoffs] = useState(0);
  const [avgResponseTime, setAvgResponseTime] = useState('0s');
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    startDate: addDays(new Date(), -30),
    endDate: new Date(),
    key: "selection",
  });

  const getConversationCount = async () => {
    const agentId = window.location.pathname.split("/")[3];
    const analyticsRepository = new AnalyticsRepository();
    
    // Use the selected date range from the date picker
    const fromDate = dateRange.startDate.toISOString();
    const toDate = dateRange.endDate.toISOString();
    
    const agentSummary = await analyticsRepository.getAgentSummary(agentId as string, fromDate, toDate);
    const conversationSummary = await analyticsRepository.getConversationSummary(agentId as string, fromDate, toDate);
    if (agentSummary) {
      setConversationCount(agentSummary?.conversation_count_total ?? 0);
      setAiResolutionRate(agentSummary?.ai_resolved ?? 0);
      setHumanHandoffs(agentSummary?.conversation_human_handoff ?? 0);
    }

    const conversationSummaryArr = Array.isArray(conversationSummary)
      ? conversationSummary
      : (conversationSummary?.data ?? []);


    let totalSeconds = 0;
    let count = 0;
    conversationSummaryArr.forEach((c: any) => {
      console.log('avg_response_time_blended:', c.avg_response_time_blended);
      if (c.avg_response_time_blended) {
        const parts = c.avg_response_time_blended.split(':');
        if (parts.length === 3) {
          const hours = parseInt(parts[0], 10);
          const minutes = parseInt(parts[1], 10);
          const secondsWithMicro = parseFloat(parts[2]);
          const responseTimeSeconds = hours * 3600 + minutes * 60 + secondsWithMicro;
          console.log('Parsed seconds:', responseTimeSeconds);
          totalSeconds += responseTimeSeconds;
          count++;
        }
      }
    });
    console.log('Total response time seconds:', totalSeconds, 'Count:', count);
    const avgSeconds = count > 0 ? totalSeconds / count : 0;
    console.log('Average response time seconds:', avgSeconds);

    setAvgResponseTime(
      formatTimeToHumanReadable(avgSeconds) || '0s'
    );
  }

  useEffect(() => {
    getConversationCount();
  }, [dateRange]); // Re-fetch data when date range changes

  const handleDateRangeChange = (range: DateRangeValue) => {
    setDateRange(range);
  };

  const handlePresetRange = (days: number) => {
    const endDate = new Date();
    const startDate = addDays(endDate, -days);
    setDateRange({ startDate, endDate, key: "selection" });
  };

  return (
    // <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
    <div className="min-h-screen">
      <div className="container mx-auto px-6 py-8">
        <DashboardHeader dateRange={dateRange} onDateRangeChange={handleDateRangeChange} />
        
        {/* Date Range Picker */}
        {/* Removed: The date range picker is now in the header */}
        
        {/* Key Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"> */}
          <Card className="bg-white border shadow-none hover:shadow-md transition-all duration-300 hover:scale-105">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Total Conversations</CardTitle>
              <MessageSquare className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{conversationCount}</div>
              <p className="text-xs text-green-600 font-medium">↑ 12.3% from last month</p>
            </CardContent>
          </Card>
          
          {/* <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"> */}
          <Card className="bg-white border shadow-none hover:shadow-md transition-all duration-300 hover:scale-105">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">AI Resolution Rate</CardTitle>
              <Bot className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{aiResolutionRate}%</div>
              <p className="text-xs text-green-600 font-medium">↑ 5.2% from last month</p>
            </CardContent>
          </Card>
          
          {/* <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"> */}
          <Card className="bg-white border shadow-none hover:shadow-md transition-all duration-300 hover:scale-105">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Avg Response Time</CardTitle>
              <TrendingUp className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{avgResponseTime}</div>
              <p className="text-xs text-green-600 font-medium">↓ 0.3s from last month</p>
            </CardContent>
          </Card>
          
          {/* <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"> */}
          <Card className="bg-white border shadow-none hover:shadow-md transition-all duration-300 hover:scale-105">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Human Handoffs</CardTitle>
              <Users className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{humanHandoffs}</div>
              <p className="text-xs text-orange-600 font-medium">↓ 8.1% from last month</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Dashboard Tabs */}
        <Card className="bg-white border-none shadow-none">
          <CardContent className="p-6">
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-slate-100 rounded-lg p-1">
                <TabsTrigger 
                  value="overview" 
                  className="data-[state=active]:bg-white data-[state=active]:shadow-sm transition-all"
                >
                  Overview
                </TabsTrigger>
                <TabsTrigger 
                  value="ai-metrics" 
                  className="data-[state=active]:bg-white data-[state=active]:shadow-sm transition-all"
                >
                  AI Metrics
                </TabsTrigger>
                {/* <TabsTrigger 
                  value="human-metrics" 
                  className="data-[state=active]:bg-white data-[state=active]:shadow-sm transition-all"
                >
                  Human Metrics
                </TabsTrigger> */}
              </TabsList>
              
              <TabsContent value="overview" className="mt-6">
                <OverviewTab 
                  dateRange={dateRange} 
                  agentId={window.location.pathname.split("/")[3]} 
                />
              </TabsContent>
              
              <TabsContent value="ai-metrics" className="mt-6">
                <AIMetricsTab 
                  dateRange={dateRange} 
                  agentId={window.location.pathname.split("/")[3]} 
                />
              </TabsContent>
              
              {/* <TabsContent value="human-metrics" className="mt-6">
                <HumanMetricsTab />
              </TabsContent> */}
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Index;



