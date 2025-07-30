"use client";
import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Image from "next/image"
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { createClient } from "../../../../../../supabase/client";
import { useRouter } from "next/navigation";
import { WhatsAppConnectModal } from "@/components/WhatsAppConnectModal";
import { InstagramConnectModal } from "@/components/InstagramConnectModal";

interface CommunicationChannel {
    id: string;
    name: string;
    description: string;
    icon: string;
    iconDark?: string;
    color: string;
    enabled: boolean;
    category: 'messaging' | 'social' | 'email' | 'voice' | 'custom';
    status: 'connected' | 'disconnected' | 'error';
    features: string[];
    isLoading?: boolean;
    onConnect?: () => void;
    onDisconnect?: () => void;
    isAvailable?: boolean;
    whatsappData?: any;
    instagramData?: any;
}

interface ChannelCardProps {
    channel: CommunicationChannel;
    onClick: (channel: CommunicationChannel) => void;
    agentId: string;
}

function ChannelCard({ channel, onClick, agentId }: ChannelCardProps) {
    const router = useRouter();

    return (
        <Card 
        className={cn(
          "group cursor-pointer transition-all duration-300",
          "h-40 relative overflow-hidden border border-slate-200 bg-white backdrop-blur-sm",
          "hover:shadow-lg hover:border-gray-300",
          "hover:scale-[1.02] hover:-translate-y-0.5",
          "rounded-lg"
        )}
        onClick={() => onClick(channel)}
      >
        <CardContent className="p-6 h-full flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div 
                className="w-10 h-10 rounded-lg flex items-center justify-center text-xl font-bold overflow-hidden"
                style={{ backgroundColor: channel.icon ? '#ffffff' : channel.color }}
              >
                {channel.icon ? (
                  <Image
                    src={channel.icon}
                    alt={`${channel.name} logo`}
                    width={32}
                    height={32}
                    className="object-contain"
                  />
                ) : (
                  channel.icon
                )}
              </div>
              <div className="flex flex-col gap-1 w-full">
                
              
              <div className="flex gap-1 w-full justify-between items-center">
                <h3 className="font-semibold text-gray-900 group-hover:text-black transition-colors duration-300 text-sm">
                  {channel.name}
                </h3>
                <Badge 
              variant={channel.enabled ? "default" : "secondary"}
              className={cn(
                "text-xs cursor-default",
                channel.enabled 
                  ? "bg-green-50 text-green-600 border-green-200 hover:bg-green-50 hover:text-green-600" 
                  : "bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-50 hover:text-amber-600"
              )}
            >
              {(channel.name === "Messenger" || channel.name === "Email") ? 'coming soon' : channel.enabled ? "Connected" : "Not connected"}
            </Badge>
              </div>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  {channel.description}
                </p>
                </div>
            </div>
            
            
          </div>
          
         
        </CardContent>
      </Card>
    );
}

interface ChannelInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  channel: CommunicationChannel | null;
  onDisconnect: (channelId: string) => void;
  isDisconnecting: boolean;
}

function ChannelInfoModal({ isOpen, onClose, channel, onDisconnect, isDisconnecting }: ChannelInfoModalProps) {
  if (!channel) return null;

  const getChannelInfo = () => {
    if (channel.id === "whatsapp" && channel.whatsappData) {
      return {
        title: "WhatsApp Business Account",
        details: [
          { label: "Business Name", value: channel.whatsappData.business_name },
          { label: "Phone Number", value: channel.whatsappData.display_phone_number },
          // { label: "Account ID", value: channel.whatsappData.wa_business_account_id }
        ]
      };
    } else if (channel.id === "instagram" && channel.instagramData) {
      return {
        title: "Instagram Account",
        details: [
          { label: "Account ID", value: channel.instagramData.instagram_user_id }
        ]
      };
    } else {
      return {
        title: `${channel.name} Connection`,
        details: [
          { label: "Status", value: "Connected" },
          { label: "Category", value: channel.category },
          { label: "Features", value: `${channel.features.length} available` }
        ]
      };
    }
  };

  const info = getChannelInfo();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div 
              className="w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden"
              style={{ backgroundColor: '#ffffff' }}
            >
              <Image
                src={channel.icon}
                alt={`${channel.name} logo`}
                width={32}
                height={32}
                className="object-contain"
              />
            </div>
            <div>
              <DialogTitle>{info.title}</DialogTitle>
              <DialogDescription>
                View and manage your {channel.name} connection
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        
        <div className="space-y-4">
          {info.details.map((detail, index) => (
            <div key={index} className="flex justify-between items-center py-2 border-b border-gray-100 last:border-b-0">
              <span className="text-sm font-medium text-gray-700">{detail.label}:</span>
              <span className="text-sm text-gray-900 font-semibold">{detail.value}</span>
            </div>
          ))}
          
          {/* <div className="bg-gray-50 rounded-lg p-3">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Available Features:</h4>
            <div className="flex flex-wrap gap-1">
              {channel.features.map((feature, index) => (
                <span key={index} className="text-xs bg-white px-2 py-1 rounded border text-gray-600">
                  {feature}
                </span>
              ))}
            </div>
          </div> */}
        </div>

        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button 
            variant="destructive" 
            onClick={() => onDisconnect(channel.id)}
            disabled={isDisconnecting}
          >
            {isDisconnecting ? (
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <span>Disconnecting...</span>
              </div>
            ) : (
              "Disconnect"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface AgentChannelsProps {
    params: {
        id: string;
    };
}

export default function CommunicationChannels({ params }: AgentChannelsProps) {
    const agentId = params.id;
    const router = useRouter();
    const { toast } = useToast();

    const [connectedChannels, setConnectedChannels] = useState<Record<string, boolean>>({
        whatsapp: false,
        instagram: false,
        facebook: false
    });

    const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({
        whatsapp: false,
        instagram: false,
        facebook: false
    });

    const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
    const [connectedWhatsAppAccount, setConnectedWhatsAppAccount] = useState<any>(null);
    const [isInstagramModalOpen, setIsInstagramModalOpen] = useState(false);
    const [connectedInstagramAccount, setConnectedInstagramAccount] = useState<any>(null);
    
    // New state for channel info modal
    const [isChannelInfoModalOpen, setIsChannelInfoModalOpen] = useState(false);
    const [selectedChannelForInfo, setSelectedChannelForInfo] = useState<CommunicationChannel | null>(null);

    async function checkWhatsAppInstagramConnection() {
        const supabase = createClient();
        const { data, error } = await supabase
            .from('whatsapp_business_accounts')
            .select('*')
            .eq('agent_id', agentId)
            .single();
        const { data: instagramData, error: instagramError } = await supabase
            .from('instagram_accounts')
            .select('*')
            .eq('agent_id', agentId)
            .single();

        if (!error && data) {
            setConnectedWhatsAppAccount(data);
            console.log(data);
            setConnectedChannels(prev => ({ ...prev, whatsapp: data.agent_id === agentId }));
        }
        if (!instagramError) {
            console.log("Instagram data found:", instagramData);
            console.log("Agent ID comparison:", {
                "instagramData.agent_id": instagramData?.agent_id,
                "agentId": agentId,
                "isEqual": instagramData?.agent_id === agentId
            });
            setConnectedInstagramAccount(instagramData);
            setConnectedChannels(prev => ({ ...prev, instagram: instagramData?.agent_id === agentId }));
        }
    }

    useEffect(() => {
        checkWhatsAppInstagramConnection();
    }, [agentId]);

    const handleConnect = async (channel: string) => {
        try {
            setLoadingStates(prev => ({ ...prev, [channel]: true }));
            const supabase = createClient();

            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (!user) {
                throw new Error("User not authenticated");
            }

            // Here you would implement the actual connection logic for each channel
            // This is a placeholder for demonstration
            await new Promise(resolve => setTimeout(resolve, 1500));

            setConnectedChannels(prev => ({ ...prev, [channel]: true }));
            toast({
                title: "Channel Connected",
                description: `${channel.charAt(0).toUpperCase() + channel.slice(1)} has been connected successfully.`,
            });
        } catch (error) {
            console.error(`Error connecting ${channel}:`, error);
            toast({
                title: "Connection Failed",
                description: `Failed to connect ${channel}. Please try again.`,
                variant: "destructive",
            });
        } finally {
            setLoadingStates(prev => ({ ...prev, [channel]: false }));
        }
    };

    const handleDisconnect = async (channel: string) => {
        try {
            setLoadingStates(prev => ({ ...prev, [channel]: true }));
            const supabase = createClient();

            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (!user) {
                throw new Error("User not authenticated");
            }
            if (channel === 'whatsapp') {
                const whatsappBusinessAccount = await supabase.from('whatsapp_business_accounts').select('*').eq('agent_id', agentId).eq('is_deleted', false).single();

                await Promise.all([
                    supabase.from('whatsapp_business_accounts').delete().eq('agent_id', agentId),
                    fetch('/api/whatsapp/protected/delete', {
                        method: 'DELETE',
                        body: JSON.stringify({
                            accessToken: whatsappBusinessAccount.data.access_token,
                            whatsappBusinessAccountId: whatsappBusinessAccount.data.wa_business_account_id
                        })
                    })

                ])
                // await WhatsAppService.disconnectWhatsapp(whatsappBusinessAccount.data.access_token)
                await supabase.from('whatsapp_business_accounts').update({
                    is_deleted: true
                }).eq('id', whatsappBusinessAccount.data.id)
                setConnectedChannels(prev => ({ ...prev, [channel]: false }));
                setConnectedWhatsAppAccount(null);
                toast({
                    title: "Channel Disconnected",
                    description: `${channel.charAt(0).toUpperCase() + channel.slice(1)} has been disconnected successfully.`,
                });
            }
            if (channel === 'instagram') {
                await supabase.from('instagram_accounts').delete().eq('agent_id', agentId)
                setConnectedChannels(prev => ({ ...prev, [channel]: false }));
                setConnectedInstagramAccount(null);
                toast({
                    title: "Channel Disconnected",
                    description: `${channel.charAt(0).toUpperCase() + channel.slice(1)} has been disconnected successfully.`,
                });
            }

            // Close the info modal after disconnection
            setIsChannelInfoModalOpen(false);
            setSelectedChannelForInfo(null);

        } catch (error) {
            console.error(`Error disconnecting ${channel}:`, error);
            toast({
                title: "Disconnection Failed",
                description: `Failed to disconnect ${channel}. Please try again.`,
                variant: "destructive",
            });
        } finally {
            setLoadingStates(prev => ({ ...prev, [channel]: false }));
        }
    };

    const handleWhatsAppConnect = () => {
        setIsWhatsAppModalOpen(true);
    };

    const handleInstagramConnect = () => {
        setIsInstagramModalOpen(true);
    };

    const handleCardClick = (channel: CommunicationChannel) => {
        if (channel.id === "chat-widget") {
            router.push(`/dashboard/agents/${agentId}/widget`);
        } else if (channel.status === 'connected') {
            // Show info modal for connected channels
            setSelectedChannelForInfo(channel);
            setIsChannelInfoModalOpen(true);
        } else {
            // Handle connection for disconnected channels
            if (channel.id === "whatsapp") {
                handleWhatsAppConnect();
            } else if (channel.id === "instagram") {
                handleInstagramConnect();
            } else if (channel.id === "facebook") {
                toast({
                    title: "Coming Soon",
                    description: "Facebook Messenger integration is coming soon!",
                });
            } else {
                toast({
                    title: "Channel Configuration",
                    description: `${channel.name} configuration coming soon!`,
                });
            }
        }
    };

    const communicationChannels: CommunicationChannel[] = [
        {
            id: "chat-widget",
            name: "Live Chat",
            description: "Embed chat widget on your website",
            icon: "/logos/live-chat.png",
            color: "#6366F1",
            enabled: true,
            category: "messaging",
            status: "connected",
            features: ["Live chat", "Proactive messages", "File sharing"],
            isAvailable: true
        },
        {
            id: "whatsapp",
            name: "WhatsApp",
            description: "Connect with customers via WhatsApp Business API",
            icon: "/logos/whatsapp.png",
            color: "#25D366",
            enabled: connectedChannels.whatsapp,
            category: "messaging",
            status: connectedChannels.whatsapp ? "connected" : "disconnected",
            features: ["Rich media", "Templates", "Quick replies", "Webhooks"],
            isLoading: loadingStates.whatsapp,
            onConnect: handleWhatsAppConnect,
            onDisconnect: () => handleDisconnect('whatsapp'),
            isAvailable: true,
            whatsappData: connectedWhatsAppAccount
        },
        {
            id: "instagram",
            name: "Instagram",
            description: "Respond to Instagram DMs and comments",
            icon: "/logos/instagram.png",
            color: "#E4405F",
            enabled: connectedChannels.instagram,
            category: "social",
            status: connectedChannels.instagram ? "connected" : "disconnected",
            features: ["Direct messages", "Story replies", "Comment responses"],
            isLoading: loadingStates.instagram,
            onConnect: handleInstagramConnect,
            onDisconnect: () => handleDisconnect('instagram'),
            isAvailable: true,
            instagramData: connectedInstagramAccount
        },
        {
            id: "facebook",
            name: "Messenger",
            description: "Connect Facebook Messenger for customer support",
            icon: "/logos/messenger.png",
            color: "#1877F2",
            enabled: connectedChannels.facebook,
            category: "social",
            status: connectedChannels.facebook ? "connected" : "disconnected",
            features: ["Instant responses", "Rich cards", "Persistent menu"],
            isLoading: loadingStates.facebook,
            onConnect: () => handleConnect('facebook'),
            onDisconnect: () => handleDisconnect('facebook'),
            isAvailable: false // Coming soon
        },
        
        {
            id: "email",
            name: "Email",
            description: "Handle customer emails with AI assistance",
            icon: "/logos/email.png",
            color: "#EA4335",
            enabled: false,
            category: "email",
            status: "disconnected",
            features: ["Auto-responses", "Email routing", "Sentiment analysis"]
        },
        // {
        //   id: "telegram",
        //   name: "Telegram",
        //   description: "Connect Telegram bot for customer support",
        //   icon: "✈️",
        //   color: "#0088CC",
        //   enabled: false,
        //   category: "messaging",
        //   status: "disconnected",
        //   features: ["Inline keyboards", "Bot commands", "Group support"]
        // },
        // {
        //   id: "slack",
        //   name: "Slack",
        //   description: "Internal team communication and alerts",
        //   icon: "💜",
        //   color: "#4A154B",
        //   enabled: false,
        //   category: "messaging",
        //   status: "disconnected",
        //   features: ["Notifications", "Team alerts", "Workflow integration"]
        // },
        // {
        //   id: "sms",
        //   name: "SMS",
        //   description: "Send and receive SMS messages",
        //   icon: "📱",
        //   color: "#22C55E",
        //   enabled: false,
        //   category: "messaging",
        //   status: "disconnected",
        //   features: ["Two-way SMS", "Bulk messaging", "Delivery reports"]
        // }
    ];

    const connectedChannelsData = communicationChannels.filter(c => c.status === 'connected');
    const totalActiveFeatures = communicationChannels
        .filter(c => c.status === 'connected')
        .reduce((sum, c) => sum + c.features.length, 0);

    return (
        <div className="w-full">
            {/* Header */}
            <div className="container mx-auto px-4 py-8 flex flex-col gap-4">
                <header className="flex flex-col gap-4">

                    <h1 className="text-3xl font-bold">
                        Communication Channels
                    </h1>
                    <p className="text-muted-foreground">
                        Connect your AI agent with messaging platforms and communication channels to provide seamless customer support.
                    </p>
                </header>

                {/* Connected Channels Summary */}
                <div>
                    {connectedChannelsData.length === 0 ? (
                        <div className="bg-card rounded-lg border p-3 text-center">
                            <div className="text-muted-foreground text-lg mb-2">
                                No connected channels
                            </div>
                            <p className="text-sm text-muted-foreground">
                                Connect your first communication channel to start engaging with customers
                            </p>
                        </div>
                    ) : (
                        <div className="bg-card rounded-lg border p-3">
                            <h2 className="text-xl font-semibold text-foreground mb-4">
                                Connected Channels ({connectedChannelsData.length})
                            </h2>

                            <div className="flex flex-wrap gap-2">
                                {connectedChannelsData.map((channel) => (

                                    <div
                                        key={channel.id}
                                        className="flex items-center gap-2 bg-background rounded-md px-3 py-2 border text-sm"
                                    >

                                        <div
                                           
                                        >
                                            <Image src={channel.icon} alt={channel.name} width={16} height={16} />

                                        </div>
                                        <span className="text-foreground font-medium">{channel.name}
                                        </span>


                                    </div>

                                ))}
                            </div>
                        </div>
                    )}
                </div>

                      {/* Channels Grid - Sorted with connected first */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {communicationChannels
          .map((channel, index) => ({ ...channel, originalIndex: index }))
          .sort((a, b) => {
            // First sort by connection status (connected first)
            if (a.status === 'connected' && b.status !== 'connected') return -1;
            if (a.status !== 'connected' && b.status === 'connected') return 1;
            // Then preserve original array order
            return a.originalIndex - b.originalIndex;
          })
          .map((channel) => (
                            <ChannelCard
                                key={channel.id}
                                channel={channel}
                                onClick={handleCardClick}
                                agentId={agentId}
                            />
                        ))}
                </div>
            </div>

            {/* WhatsApp Connect Modal */}
            <WhatsAppConnectModal
                isOpen={isWhatsAppModalOpen}
                onClose={() => setIsWhatsAppModalOpen(false)}
                currentAgentId={agentId}
            />

            {/* Instagram Connect Modal */}
            <InstagramConnectModal
                isOpen={isInstagramModalOpen}
                onClose={() => setIsInstagramModalOpen(false)}
                currentAgentId={agentId}
            />

            {/* Channel Info Modal */}
            <ChannelInfoModal
                isOpen={isChannelInfoModalOpen}
                onClose={() => {
                    setIsChannelInfoModalOpen(false);
                    setSelectedChannelForInfo(null);
                }}
                channel={selectedChannelForInfo}
                onDisconnect={handleDisconnect}
                isDisconnecting={selectedChannelForInfo ? loadingStates[selectedChannelForInfo.id] || false : false}
            />
        </div>
    );
}