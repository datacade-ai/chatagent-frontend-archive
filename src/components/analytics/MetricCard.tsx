import React from 'react';
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  description?: string;
  change?: {
    value: number;
    improved: boolean;
  };
  className?: string;
  valueClassName?: string;
}

const MetricCard = ({
  title,
  value,
  icon,
  description,
  change,
  className,
  valueClassName,
}: MetricCardProps) => {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="p-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-1">{title}</p>
            <h3 className={cn("text-2xl font-bold max-w-40 truncate", valueClassName)}>{value}</h3>
            {description && (
              <p className="text-sm text-muted-foreground mt-1">{description}</p>
            )}
          </div>
          <div className="bg-gray-100 p-2 rounded-md">
            {icon}
          </div>
        </div>
      </CardContent>
      {change && (
        <CardFooter className="p-4 pt-0 border-t flex justify-between items-center">
          <div className="flex items-center gap-1">
            {change.improved ? (
              <ArrowUp className="text-dashboard-primary-green h-4 w-4" />
            ) : (
              <ArrowDown className="text-dashboard-primary-red h-4 w-4" />
            )}
            <span
              className={cn(
                "text-sm font-medium ",
                change.improved ? "text-dashboard-primary-green" : "text-dashboard-primary-red"
              )}
            >
              {Math.abs(change.value)}%
            </span>
          </div>
          <span className="text-xs text-muted-foreground">vs. last period</span>
        </CardFooter>
      )}
    </Card>
  );
};

export default MetricCard;
