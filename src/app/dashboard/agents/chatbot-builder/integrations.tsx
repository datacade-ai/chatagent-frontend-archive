"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Calendar, CheckCircle2, AlertCircle, MessageSquare, ShoppingCart, Clock } from "lucide-react";
import { createClient } from "../../../../../supabase/client";
import { useToast } from "@/components/ui/use-toast";
import Image from "next/image";

interface IntegrationCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  logo: string;
  features: string[];
  isConnected: boolean;
  isLoading: boolean;
  onConnect?: () => void;
  onDisconnect?: () => void;
  isAvailable?: boolean;
}

function IntegrationCard({
  title,
  description,
  icon,
  logo,
  features,
  isConnected,
  isLoading,
  onConnect,
  onDisconnect,
  isAvailable = true,
}: IntegrationCardProps) {
  return (
    <Card className="relative h-full overflow-hidden border border-slate-200 bg-white transition-all hover:shadow-lg">
      {/* Gradient Border Effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 opacity-0 transition-opacity group-hover:opacity-100" />
      
      <div className="relative flex h-full flex-col p-6">
        {/* Header Section */}
        <div className="flex items-center justify-between mb-6">
          <div className="relative h-32 w-32">
            <Image
              src={logo}
              alt={`${title} logo`}
              fill
              className="object-contain"
            />
          </div>
          <div className="flex items-center">
            {isConnected ? (
              <div className="flex items-center gap-2 rounded-full bg-green-50 px-3 py-1">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm font-medium text-green-600">Connected</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <span className="text-sm font-medium text-amber-600">Not Connected</span>
              </div>
            )}
          </div>
        </div>

        {/* Description */}
        <p className="mb-6 text-sm text-slate-600">{description}</p>

        {/* Features Section */}
        <div className="flex-1">
          <div className="space-y-2.5">
            {features.map((feature, index) => (
              <div key={index} className="flex items-start gap-2">
                <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-300" />
                <span className="text-sm text-slate-600">{feature}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Action Button */}
        {isAvailable && (
          <div className="mt-6">
            {isConnected ? (
              <Button
                variant="destructive"
                onClick={onDisconnect}
                disabled={isLoading}
                className="w-full rounded-full transition-all hover:bg-red-600"
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>Disconnecting...</span>
                  </div>
                ) : (
                  "Disconnect"
                )}
              </Button>
            ) : (
              <Button
                onClick={onConnect}
                disabled={isLoading}
                className="w-full rounded-full bg-black text-white transition-all hover:bg-gray-800"
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>Connecting...</span>
                  </div>
                ) : (
                  "Connect"
                )}
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

interface GoogleCalendarIntegrationProps {
  agentId: string;
}

export default function GoogleCalendarIntegration({ agentId }: GoogleCalendarIntegrationProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleConnect = async () => {
    try {
      setIsLoading(true);
      const supabase = createClient();

      // Get the current user
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("User not authenticated");
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_FAST_URL}/composio/connect-app`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          app_name: "googlecalendar",
          agent_id: agentId,
          auth_schema: "OAUTH2"
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to connect Google Calendar");
      }

      const data = await response.json();

      if (data.success && data.redirect_url) {
        // Redirect to Google OAuth consent screen
        window.location.href = data.redirect_url;
      } else {
        throw new Error("Invalid response from server");
      }
    } catch (error) {
      console.error("Error connecting Google Calendar:", error);
      toast({
        title: "Connection Failed",
        description: "Failed to connect Google Calendar. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      setIsLoading(true);
      const supabase = createClient();

      // Get the current user
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("User not authenticated");
      }

      // Call Composio API to disconnect Google Calendar
      const response = await fetch("/api/composio/disconnect-google-calendar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          agentId,
          userId: user.id,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to disconnect Google Calendar");
      }

      setIsConnected(false);
      toast({
        title: "Disconnected",
        description: "Google Calendar has been disconnected successfully.",
      });
    } catch (error) {
      console.error("Error disconnecting Google Calendar:", error);
      toast({
        title: "Disconnection Failed",
        description: "Failed to disconnect Google Calendar. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const integrations = [
    {
      title: "Google Calendar",
      description: "Connect your Google Calendar for scheduling and management",
      icon: <Calendar className="h-10 w-10" />,
      logo: "/logos/google-calendar-2.png",
      features: [
        "Schedule meetings and events",
        "Check calendar availability",
        "Manage calendar invites",
        "Send meeting reminders"
      ],
      isConnected,
      isLoading,
      onConnect: handleConnect,
      onDisconnect: handleDisconnect,
      isAvailable: true
    },
    {
      title: "Calendly",
      description: "Integrate Calendly for automated scheduling",
      icon: <Clock className="h-4 w-4" />,
      logo: "/logos/calendly.png",
      features: [
        "Automated meeting scheduling",
        "Custom booking pages",
        "Calendar sync",
        "Meeting reminders"
      ],
      isConnected: false,
      isLoading: false,
      isAvailable: false
    },
    {
      title: "Cal.com",
      description: "Connect with Cal.com for advanced scheduling",
      icon: <Clock className="h-4 w-4" />,
      logo: "/logos/cal-com.png",
      features: [
        "Custom booking pages",
        "Multiple calendar support",
        "Team scheduling",
        "Payment integration"
      ],
      isConnected: false,
      isLoading: false,
      isAvailable: false
    },
    {
      title: "Slack",
      description: "Connect Slack for team communication",
      icon: <MessageSquare className="h-4 w-4" />,
      logo: "/logos/slack.png",
      features: [
        "Send messages to channels",
        "Create channels",
        "Manage user invites",
        "Post updates"
      ],
      isConnected: false,
      isLoading: false,
      isAvailable: false
    },
    {
      title: "Shopify",
      description: "Connect Shopify for e-commerce management",
      icon: <ShoppingCart className="h-4 w-4" />,
      logo: "/logos/shopify.png",
      features: [
        "View order details",
        "Track shipments",
        "Manage inventory",
        "Process refunds"
      ],
      isConnected: false,
      isLoading: false,
      isAvailable: false
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {integrations.map((integration, index) => (
        <IntegrationCard key={index} {...integration} />
      ))}
    </div>
  );
}