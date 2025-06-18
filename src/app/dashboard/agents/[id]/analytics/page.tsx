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

const Index = () => {

  const [conversationCount, setConversationCount] = useState(0);

  const getConversationCount = async () => {
    const agentId = window.location.pathname.split("/")[3];
    console.log(agentId)
    const analyticsRepository = new AnalyticsRepository();
    const Count = await analyticsRepository.getConversationCountByAgentId(agentId as string);
    setConversationCount(Count);
  }

  useEffect(() => {
    getConversationCount();
  }, []);

  useEffect(() => {
    
    console.log(conversationCount);
  }, [conversationCount]);

  return (
    // <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
    <div className="min-h-screen">
      <div className="container mx-auto px-6 py-8">
        <DashboardHeader />
        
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
              <div className="text-2xl font-bold text-slate-900">78.4%</div>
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
              <div className="text-2xl font-bold text-slate-900">1.2s</div>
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
              <div className="text-2xl font-bold text-slate-900">615</div>
              <p className="text-xs text-orange-600 font-medium">↓ 8.1% from last month</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Dashboard Tabs */}
        <Card className="bg-white border-none shadow-none">
          <CardContent className="p-6">
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid w-full grid-cols-3 bg-slate-100 rounded-lg p-1">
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
                <TabsTrigger 
                  value="human-metrics" 
                  className="data-[state=active]:bg-white data-[state=active]:shadow-sm transition-all"
                >
                  Human Metrics
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="overview" className="mt-6">
                <OverviewTab />
              </TabsContent>
              
              <TabsContent value="ai-metrics" className="mt-6">
                <AIMetricsTab />
              </TabsContent>
              
              <TabsContent value="human-metrics" className="mt-6">
                <HumanMetricsTab />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Index;



