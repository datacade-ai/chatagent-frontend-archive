import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface AgentPerformanceChartProps {
  data: {
    date: string;
    total: number;
    aiResolved: number;
    humanHandled: number;
  }[];
}

const AgentPerformanceChart = ({ data }: AgentPerformanceChartProps) => {
  return (
    <Card className="col-span-2">
      <CardHeader>
        <CardTitle>Resolution Performance</CardTitle>
      </CardHeader>
      <CardContent className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
            <XAxis dataKey="date" stroke="#888888" fontSize={12} />
            <YAxis stroke="#888888" fontSize={12} />
            <Tooltip
              contentStyle={{ backgroundColor: "white", borderRadius: "8px" }}
              labelStyle={{ fontWeight: "bold" }}
            />
            <Legend />
            <Area
              type="monotone"
              dataKey="total"
              name="Total Conversations"
              stroke="#222222"
              fill="#222222"
              fillOpacity={0.1}
              activeDot={{ r: 8 }}
            />
            <Area
              type="monotone"
              dataKey="aiResolved"
              name="AI Resolved"
              stroke="#00CC66"
              fill="#00CC66"
              fillOpacity={0.6}
              activeDot={{ r: 6 }}
            />
            <Area
              type="monotone"
              dataKey="humanHandled"
              name="Handed to Human"
              stroke="#FF3333"
              fill="#FF3333"
              fillOpacity={0.6}
              activeDot={{ r: 6 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};

export default AgentPerformanceChart;
