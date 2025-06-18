import { Button } from "@/components/ui/button";
import { Calendar, Download, Filter } from "lucide-react";

export const DashboardHeader = () => {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8">
      <div className="mb-4 md:mb-0">
        <h1 className="text-4xl font-bold text-slate-900 mb-2">
          Support Analytics Dashboard
        </h1>
        <p className="text-slate-600 text-lg">
          Monitor AI agent performance and human support metrics
        </p>
      </div>
      
      <div className="flex gap-3">
        <Button variant="outline" className="bg-white/80 backdrop-blur-sm border-slate-200 hover:bg-white">
          <Calendar className="h-4 w-4 mr-2" />
          Last 30 days
        </Button>
        <Button variant="outline" className="bg-white/80 backdrop-blur-sm border-slate-200 hover:bg-white">
          <Filter className="h-4 w-4 mr-2" />
          Filter
        </Button>
        <Button className="bg-blue-600 hover:bg-blue-700">
          <Download className="h-4 w-4 mr-2" />
          Export
        </Button>
      </div>
    </div>
  );
};



