"use client";

import React, { createContext, useContext } from "react";
import { DateRangeValue } from "@/components/ui/date-range-picker";

export interface HourlyCapacityPoint {
  bucket_hour: string;
  total_capacity: number | null;
  total_capacity_available: number | null;
  total_queued: number;
}

export interface AvgRejectionsPoint {
  bucket_hour: string;
  avg_rejections_per_conversation: number | null;
}

export interface AvgTimeInQueuePoint {
  bucket_hour: string;
  avg_time_in_queue_seconds: number;
}

export interface AgentConversationStat {
  user_id: string | null;
  name?: string | null;
  total_offered: number;
  total_expired: number;
  total_picked: number;
  total_closed: number;
}

export interface UserMetric {
  user_id: string;
  chats_resolved: number | null;
  avg_response_time_per_human: string | number | null; // Duration in PostgreSQL interval format or seconds
  resolution_time_human: string | number | null; // Duration in PostgreSQL interval format or seconds
  user_occupancy: number | null;
}

interface HumanAnalyticsContextValue {
  dateRange: DateRangeValue;
  setDateRange: (range: DateRangeValue) => void;
  isLoading: boolean;
  error: string | null;
  hourlyCapacity: HourlyCapacityPoint[];
  avgRejectionsPerHour: AvgRejectionsPoint[];
  avgTimeInQueuePerHour: AvgTimeInQueuePoint[];
  agentConversationStats: AgentConversationStat[];
  userMetrics: UserMetric[];
}

const HumanAnalyticsContext = createContext<HumanAnalyticsContextValue | undefined>(undefined);

export function useHumanAnalyticsContext(): HumanAnalyticsContextValue {
  const ctx = useContext(HumanAnalyticsContext);
  if (!ctx) {
    throw new Error("useHumanAnalyticsContext must be used within HumanAnalyticsProvider");
  }
  return ctx;
}

interface HumanAnalyticsProviderProps {
  value: HumanAnalyticsContextValue;
  children: React.ReactNode;
}

export function HumanAnalyticsProvider({ value, children }: HumanAnalyticsProviderProps) {
  return <HumanAnalyticsContext.Provider value={value}>{children}</HumanAnalyticsContext.Provider>;
}


