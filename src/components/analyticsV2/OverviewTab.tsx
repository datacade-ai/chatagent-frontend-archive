import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";

const trendData = [
  { date: "Week 1", aiResolved: 720, humanHandoff: 180, humanTakeover: 45 },
  { date: "Week 2", aiResolved: 780, humanHandoff: 165, humanTakeover: 38 },
  { date: "Week 3", aiResolved: 845, humanHandoff: 142, humanTakeover: 32 },
  { date: "Week 4", aiResolved: 890, humanHandoff: 128, humanTakeover: 28 },
];

const resolutionData = [
  { name: "AI Resolved", value: 78.4, color: "#10b981" },
  { name: "Human Handoff", value: 15.2, color: "#f59e0b" },
  { name: "Human Takeover", value: 6.4, color: "#ef4444" },
];

export const OverviewTab = () => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Conversation Trends */}
      <Card className="lg:col-span-2 bg-gradient-to-r from-blue-50 to-indigo-50 border shadow-none ">
        <CardHeader>
          <CardTitle className="text-slate-900">Conversation Resolution Trends</CardTitle>
          <CardDescription>Weekly breakdown of how conversations are being resolved</CardDescription>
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
              <span className="text-sm font-medium text-slate-900">78.4%</span>
            </div>
            <Progress value={78.4} className="h-2" />
            <p className="text-xs text-slate-500 mt-1">Conversations solved without human intervention</p>
          </div>
          
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-slate-600">First Response Under 2s</span>
              <span className="text-sm font-medium text-slate-900">98%</span>
            </div>
            <Progress value={98} className="h-2 text-blue-600" />
            <p className="text-xs text-slate-500 mt-1">Messages responded to within 2 seconds</p>
          </div>
          
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-slate-600">Customer Satisfaction</span>
              <span className="text-sm font-medium text-slate-900">4.7/5.0</span>
            </div>
            <Progress value={94} className="h-2" />
            <p className="text-xs text-slate-500 mt-1">Average rating from resolved conversations</p>
          </div>
          
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-slate-600">Human Escalation Rate</span>
              <span className="text-sm font-medium text-slate-900">21.6%</span>
            </div>
            <Progress value={21.6} className="h-2" />
            <p className="text-xs text-slate-500 mt-1">Conversations requiring human assistance</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};



