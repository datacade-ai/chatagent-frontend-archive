import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

interface HandoffRatioChartProps {
  aiResolved: number;
  humanHandoffs: number;
  handoffReasons: {
    reason: string;
    count: number;
    percentage: number;
  }[];
}

const HandoffRatioChart = ({ aiResolved, humanHandoffs, handoffReasons }: HandoffRatioChartProps) => {
  const [activeTab, setActiveTab] = useState("overview");

  const overviewData = [
    { name: "AI Resolved", value: aiResolved, color: "#00CC66" },
    { name: "Human Handoffs", value: humanHandoffs, color: "#FF3333" },
  ];

  const reasonsData = handoffReasons.map((reason, index) => {
    const colors = ["#FF3333", "#FFCC00", "#00CC66", "#0066FF", "#222222"];
    return {
      name: reason.reason,
      value: reason.count,
      color: colors[index % colors.length],
    };
  });

  const activeData = activeTab === "overview" ? overviewData : reasonsData;

  const RADIAN = Math.PI / 180;
  const renderCustomizedLabel = ({
    cx,
    cy,
    midAngle,
    innerRadius,
    outerRadius,
    percent,
  }: any) => {
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor={x > cx ? "start" : "end"}
        dominantBaseline="central"
        fontSize="12"
        fontWeight="bold"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Handoff Analysis</CardTitle>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="overview">Resolution Ratio</TabsTrigger>
            <TabsTrigger value="reasons">Handoff Reasons</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="h-[250px] flex flex-col">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={activeData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={renderCustomizedLabel}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
            >
              {activeData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name) => [`${value} conversations`, name]}
              contentStyle={{ backgroundColor: "white", borderRadius: "8px" }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="flex flex-wrap gap-2 justify-center pt-2">
          {activeData.map((entry, index) => (
            <div key={index} className="flex items-center gap-1">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-xs">{entry.name}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default HandoffRatioChart;
