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
import { Calendar, CheckCircle2, AlertCircle } from "lucide-react";
import { createClient } from "../../../../../supabase/client";
import { useToast } from "@/components/ui/use-toast";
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Google Calendar Integration
        </CardTitle>
        <CardDescription>
          Connect your Google Calendar to enable scheduling and calendar management features
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Connection Status */}
          <div className="flex items-center gap-2">
            {isConnected ? (
              <div className="flex items-center gap-2 text-green-600">
                <CheckCircle2 className="h-5 w-5" />
                <span>Connected</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-amber-600">
                <AlertCircle className="h-5 w-5" />
                <span>Not Connected</span>
              </div>
            )}
          </div>

          {/* Integration Description */}
          <div className="text-sm text-muted-foreground">
            <p>This integration allows your agent to:</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Schedule meetings and events</li>
              <li>Check calendar availability</li>
              <li>Manage calendar invites</li>
              <li>Send meeting reminders</li>
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4">
            {isConnected ? (
              <Button
                variant="destructive"
                onClick={handleDisconnect}
                disabled={isLoading}
              >
                {isLoading ? "Disconnecting..." : "Disconnect"}
              </Button>
            ) : (
              <Button
                onClick={handleConnect}
                disabled={isLoading}
                className="bg-[#4285F4] hover:bg-[#357ABD]"
              >
                {isLoading ? "Connecting..." : "Connect Google Calendar"}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}