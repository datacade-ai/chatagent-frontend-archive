"use client";
import { useEffect, useState } from "react";
// import { agentData } from "@/data/mockData";
import Header from "@/components/dashboard-navbar";
import MetricCard from "@/components/analytics/MetricCard";
import AgentPerformanceChart from "@/components/analytics/AgentPerformanceChart";
// import ConversationStats from "@/components/analytics/ConversationStats";
import HandoffRatioChart from "@/components/analytics/HandoffRatioChart";
import MessageVolumeChart from "@/components/analytics/MessageVolumeChart";
// import DataTable from "@/components/analytics/DataTable";
import { createClient } from "../../../../../../supabase/client";

import { 
  ChartBar, 
  Clock, 
  MessageCircle,
  Users,
  CheckCircle,
  ArrowRightCircle,
  Star 
} from "lucide-react";
import { useParams } from "next/navigation";





// Add dummy data
const agentData = {
  summary: {
    totalConversations: 2467,
    aiResolutions: 1845,
    humanHandoffs: 622,
    resolutionRate: 74.8,
    responseTime: "1.8s",
    avgMessagesPerConversation: 8.3,
    handoffRate: 25.2,
    customerSatisfactionScore: 4.7
  },
  comparisons: {
    vsLastPeriod: {
      totalConversations: 12.5,
      resolutionRate: 3.2,
      avgResponseTime: -8.7,
      customerSatisfaction: 0.3
    }
  },
  trends: {
    conversationsByDay: [
      { date: "Mon", total: 342, aiResolved: 256, humanHandled: 86 },
      { date: "Tue", total: 385, aiResolved: 288, humanHandled: 97 },
      { date: "Wed", total: 402, aiResolved: 301, humanHandled: 101 },
      { date: "Thu", total: 375, aiResolved: 281, humanHandled: 94 },
      { date: "Fri", total: 410, aiResolved: 307, humanHandled: 103 },
      { date: "Sat", total: 312, aiResolved: 234, humanHandled: 78 },
      { date: "Sun", total: 241, aiResolved: 180, humanHandled: 61 }
    ],
    messageVolumeByDay: [
      { date: "Mon", total: 2856 },
      { date: "Tue", total: 3254 },
      { date: "Wed", total: 3468 },
      { date: "Thu", total: 3102 },
      { date: "Fri", total: 3471 },
      { date: "Sat", total: 2611 },
      { date: "Sun", total: 1980 }
    ]
  },
  detailedStats: {
    handoffReasons: [
      { reason: "Complex Issue", count: 215, percentage: 34.6 },
      { reason: "Customer Request", count: 146, percentage: 23.5 },
      { reason: "Technical Issue", count: 124, percentage: 19.9 },
      { reason: "Sensitive Information", count: 87, percentage: 14.0 },
      { reason: "Other", count: 50, percentage: 8.0 }
    ]
  }
};

export default function AgentAnalytics() {

  const [conversationcount, setConversationcount] = useState(0);
  const [totalAiMessages, setTotalAiMessages] = useState(0);
  const [totalHumanMessages, setTotalHumanMessages] = useState(0);
  // Simulate loading the data
  useEffect(() => {

    const fetchData = async () => {
      const agentId = document.location.pathname.split("/")[3];
      console.log("Agent ID:", agentId);
      console.log("Dashboard data loaded:", agentId);
      const supabase = createClient();

      // Get total conversation count
      const { data, error } = await supabase
        .from("conversations")
        .select("*")
        .eq("agent_id", agentId);
      setConversationcount(data?.length || 0);
      console.log("Agent conversations:", data);

      // Get total AI messages
      const { data: aiMessagesData, error: aiMessagesError } = await supabase
        .from('conversation_details')
        .select('*, conversations!inner(*)')
        .eq('sender_type', 'ai')
        .eq('conversations.agent_id', agentId);

      if (!aiMessagesError && aiMessagesData) {
        setTotalAiMessages(aiMessagesData.length);
      }

      // Get total Human messages
      const { data: humanMessagesData, error: humanMessagesError } = await supabase
        .from('conversation_details')
        .select('*, conversations!inner(*)')
        .eq('sender_type', 'human')
        .eq('conversations.agent_id', agentId);

      if (!humanMessagesError && humanMessagesData) {
        setTotalHumanMessages(humanMessagesData.length);
      }
    };
    
    fetchData();
  }, []);

  return (
    <div className="container py-8 mx-auto">
      {/* <Header /> */}
      
      {/* Top metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          title="Total Conversations"
          value={conversationcount.toLocaleString()}
          icon={<MessageCircle className="h-5 w-5 text-black" />}
          change={{
            value: agentData.comparisons.vsLastPeriod.totalConversations,
            improved: true
          }}
        />
        <MetricCard
          title="AI Resolution Rate"
          value={`${agentData.summary.resolutionRate}%`}
          icon={<CheckCircle className="h-5 w-5 text-dashboard-primary-green" />}
          change={{
            value: agentData.comparisons.vsLastPeriod.resolutionRate,
            improved: true
          }}
          valueClassName="text-dashboard-primary-green"
        />
        <MetricCard
          title="Avg. Response Time"
          value={agentData.summary.responseTime}
          icon={<Clock className="h-5 w-5 text-dashboard-primary-blue" />}
          change={{
            value: agentData.comparisons.vsLastPeriod.avgResponseTime,
            improved: true
          }}
        />
        <MetricCard
          title="Customer Satisfaction"
          value={agentData.summary.customerSatisfactionScore}
          icon={<Star className="h-5 w-5 text-dashboard-primary-yellow" />}
          description="Out of 5"
          change={{
            value: agentData.comparisons.vsLastPeriod.customerSatisfaction,
            improved: true
          }}
          valueClassName="text-dashboard-primary-yellow"
        />
      </div>
      
      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <AgentPerformanceChart data={agentData.trends.conversationsByDay} />
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
          <MetricCard
              title="Total Conversations"
              value={conversationcount.toLocaleString()}
              icon={<ArrowRightCircle className="h-4 w-4 text-dashboard-primary-red" />}
              className="h-auto"
            />
            <MetricCard
              title="AI Messages"
              value={totalAiMessages.toLocaleString()}
              icon={<CheckCircle className="h-4 w-4 text-dashboard-primary-green" />}
              className="h-auto"
            />
            
          </div>
          <MetricCard
            title="Avg. Messages Per Chat"
            value={totalAiMessages / conversationcount}
            icon={<MessageCircle className="h-4 w-4 text-dashboard-primary-blue" />}
            className="h-auto"
          />
        </div>
      </div>
      
      {/* Second row of charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 mb-6">
        <HandoffRatioChart 
          aiResolved={agentData.summary.aiResolutions} 
          humanHandoffs={agentData.summary.humanHandoffs} 
          handoffReasons={agentData.detailedStats.handoffReasons} 
        />
        <MessageVolumeChart data={agentData.trends.messageVolumeByDay} />
        
      </div>
    </div>
  );
};


