import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface MessageVolumeChartProps {
  data: {
    date: string;
    total: number;
  }[];
}

const MessageVolumeChart = ({ data }: MessageVolumeChartProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Message Volume</CardTitle>
      </CardHeader>
      <CardContent className="h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
            <XAxis dataKey="date" stroke="#888888" fontSize={12} />
            <YAxis stroke="#888888" fontSize={12} />
            <Tooltip
              contentStyle={{ backgroundColor: "white", borderRadius: "8px" }}
              formatter={(value: number) => [`${value} messages`]}
              labelStyle={{ fontWeight: "bold" }}
            />
            <Bar
              dataKey="total"
              fill="#00CC66"
              radius={[4, 4, 0, 0]}
              name="Message Count"
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};

export default MessageVolumeChart;
