"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Settings, LayoutDashboard, Plus } from "lucide-react";

export default function AnalyticsCustomizer() {
  const [open, setOpen] = useState(false);
  const [metrics, setMetrics] = useState({
    conversations: true,
    responseTime: true,
    resolutionRate: true,
    satisfaction: true,
    volumeChart: true,
    categoriesChart: true,
    timeChart: true,
    satisfactionChart: true,
    agents: true,
    issues: true,
    chatbot: true,
  });

  const toggleMetric = (metric: keyof typeof metrics) => {
    setMetrics((prev) => ({
      ...prev,
      [metric]: !prev[metric],
    }));
  };

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            <span>Customize Dashboard</span>
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Customize Analytics Dashboard</DialogTitle>
            <DialogDescription>
              Select which metrics and charts to display on your dashboard.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="metrics" className="mt-4">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="metrics">Key Metrics</TabsTrigger>
              <TabsTrigger value="charts">Charts</TabsTrigger>
              <TabsTrigger value="additional">Additional Metrics</TabsTrigger>
            </TabsList>

            <TabsContent value="metrics" className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="conversations" className="flex-1">
                    Total Conversations
                  </Label>
                  <Switch
                    id="conversations"
                    checked={metrics.conversations}
                    onCheckedChange={() => toggleMetric("conversations")}
                  />
                </div>
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="responseTime" className="flex-1">
                    Average Response Time
                  </Label>
                  <Switch
                    id="responseTime"
                    checked={metrics.responseTime}
                    onCheckedChange={() => toggleMetric("responseTime")}
                  />
                </div>
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="resolutionRate" className="flex-1">
                    Resolution Rate
                  </Label>
                  <Switch
                    id="resolutionRate"
                    checked={metrics.resolutionRate}
                    onCheckedChange={() => toggleMetric("resolutionRate")}
                  />
                </div>
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="satisfaction" className="flex-1">
                    Customer Satisfaction
                  </Label>
                  <Switch
                    id="satisfaction"
                    checked={metrics.satisfaction}
                    onCheckedChange={() => toggleMetric("satisfaction")}
                  />
                </div>
              </div>

              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium mb-3">
                  Additional Key Metrics
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    First Response Time
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Ticket Volume
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Backlog Count
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Agent Utilization
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    SLA Compliance
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Cost per Ticket
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="charts" className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="volumeChart" className="flex-1">
                    Conversation Volume Chart
                  </Label>
                  <Switch
                    id="volumeChart"
                    checked={metrics.volumeChart}
                    onCheckedChange={() => toggleMetric("volumeChart")}
                  />
                </div>
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="categoriesChart" className="flex-1">
                    Resolution Categories Chart
                  </Label>
                  <Switch
                    id="categoriesChart"
                    checked={metrics.categoriesChart}
                    onCheckedChange={() => toggleMetric("categoriesChart")}
                  />
                </div>
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="timeChart" className="flex-1">
                    Response Time Trends Chart
                  </Label>
                  <Switch
                    id="timeChart"
                    checked={metrics.timeChart}
                    onCheckedChange={() => toggleMetric("timeChart")}
                  />
                </div>
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="satisfactionChart" className="flex-1">
                    Customer Satisfaction Chart
                  </Label>
                  <Switch
                    id="satisfactionChart"
                    checked={metrics.satisfactionChart}
                    onCheckedChange={() => toggleMetric("satisfactionChart")}
                  />
                </div>
              </div>

              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium mb-3">Additional Charts</h3>
                <div className="grid grid-cols-2 gap-4">
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Ticket Source Distribution
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Ticket Priority Distribution
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Resolution Time by Category
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Agent Performance Comparison
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Ticket Aging Analysis
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Customer Effort Score
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="additional" className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="agents" className="flex-1">
                    Top Performing Agents
                  </Label>
                  <Switch
                    id="agents"
                    checked={metrics.agents}
                    onCheckedChange={() => toggleMetric("agents")}
                  />
                </div>
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="issues" className="flex-1">
                    Common Issues
                  </Label>
                  <Switch
                    id="issues"
                    checked={metrics.issues}
                    onCheckedChange={() => toggleMetric("issues")}
                  />
                </div>
                <div className="flex items-center justify-between space-x-2">
                  <Label htmlFor="chatbot" className="flex-1">
                    Chatbot Performance
                  </Label>
                  <Switch
                    id="chatbot"
                    checked={metrics.chatbot}
                    onCheckedChange={() => toggleMetric("chatbot")}
                  />
                </div>
              </div>

              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium mb-3">
                  Additional Sections
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Knowledge Base Usage
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Customer Feedback Analysis
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Support Channel Distribution
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Team Workload Distribution
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Customer Retention Impact
                  </Button>
                  <Button variant="outline" className="justify-start">
                    <Plus className="h-4 w-4 mr-2" />
                    Support Cost Analysis
                  </Button>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="flex justify-between items-center">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" className="flex items-center gap-2">
                <LayoutDashboard className="h-4 w-4" />
                <span>Save as Template</span>
              </Button>
              <Button onClick={() => setOpen(false)}>Apply Changes</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon">
            <Settings className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Quick Customize</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={metrics.conversations}
            onCheckedChange={() => toggleMetric("conversations")}
          >
            Total Conversations
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={metrics.responseTime}
            onCheckedChange={() => toggleMetric("responseTime")}
          >
            Response Time
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={metrics.resolutionRate}
            onCheckedChange={() => toggleMetric("resolutionRate")}
          >
            Resolution Rate
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={metrics.satisfaction}
            onCheckedChange={() => toggleMetric("satisfaction")}
          >
            Customer Satisfaction
          </DropdownMenuCheckboxItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs">Charts</DropdownMenuLabel>
          <DropdownMenuCheckboxItem
            checked={metrics.volumeChart}
            onCheckedChange={() => toggleMetric("volumeChart")}
          >
            Volume Chart
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={metrics.categoriesChart}
            onCheckedChange={() => toggleMetric("categoriesChart")}
          >
            Categories Chart
          </DropdownMenuCheckboxItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs flex items-center justify-between">
            <span>Advanced Options</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2"
              onClick={() => setOpen(true)}
            >
              Open
            </Button>
          </DropdownMenuLabel>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
