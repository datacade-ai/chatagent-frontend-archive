"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card
} from "@/components/ui/card";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { createClient } from "../../../../../../supabase/client";
import { useToast } from "@/components/ui/use-toast";
import Image from "next/image";
import DashboardLayout from "@/components/dashboard-layout";
import { useRouter } from "next/navigation";
import { WhatsAppConnectModal } from "@/components/WhatsAppConnectModal";
import { InstagramConnectModal } from "@/components/InstagramConnectModal";

interface ChannelCardProps {
  title: string;
  description: string;
  logo: string;
  features: string[];
  isConnected: boolean;
  isLoading: boolean;
  onConnect?: () => void;
  onDisconnect?: () => void;
  isAvailable?: boolean;
  whatsappData?: any;
  instagramData?: any;
}

function ChannelCard({
  title,
  description,
  logo,
  features,
  isConnected,
  isLoading,
  onConnect,
  onDisconnect,
  isAvailable = true,
  whatsappData,
  instagramData
}: ChannelCardProps) {
  const router = useRouter();
  if(title === "WhatsApp" && isConnected && whatsappData){
    console.log("whatsappData", whatsappData);
  }
  const [id, setId] = useState<string | null>(null);

  // storing whatsapp data if it exists

  useEffect(() => {
    const url = window.location.href.split("/");
    console.log(url, "url");
    const id = url[5];
    console.log(id, "id");
    setId(id);
    
  }, []);    
  

  return (
    <Card className="relative h-full overflow-hidden border border-slate-200 bg-white transition-all hover:shadow-lg">
      {/* Gradient Border Effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 opacity-0 transition-opacity group-hover:opacity-100" />
      
      <div className="relative flex h-full flex-col p-6">
        {/* Header Section */}
        <div className={`flex items-center mb-6 ${title === "Widget" ? "justify-center" : "justify-evenly"} flex-col`}>
          
          <div className="relative h-32 w-32 flex items-center justify-center">
            <Image
              src={logo}
              alt={`${title} logo`}
              width={title === "Widget" ? 75 : title === "WhatsApp" ? 200 : 45}
              height={title === "Widget" ? 75 : title === "WhatsApp" ? 400 : 45}
              className={`object-contain max-h-none max-w-none`}
            />
            {
              title === "Instagram" && (
                <div className="ml-1">
                  <Image src="/logos/instagram_wordmark.png" alt="Instagram" className={`object-contain max-h-none max-w-none`} width={125} height={125} />
                </div>
              )
            }
            {
              title === "Facebook Messenger" && (
                <div className="ml-1">
                  {/* <Image src="/logos/instagram_wordmark.png" alt="Instagram" className={`object-contain max-h-none max-w-none`} width={100} height={100} /> */}
                  <span className="text-2xl font-inter font-semibold text-black">Messenger</span>
                </div>
              )
            }
            {
              title === "Widget" && (
                <div className="ml-3">
                  {/* <Image src="/logos/instagram_wordmark.png" alt="Instagram" className={`object-contain max-h-none max-w-none`} width={100} height={100} /> */}
                  <span className="text-2xl font-inter font-semibold text-black">Widget</span>
                </div>
              )
            }
          </div>
         
          <div className="flex items-center">
            {title !== "Widget" && (
                isConnected ? (
              <div className="flex items-center gap-2 rounded-full bg-green-50 px-3 py-1">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-xs font-medium text-green-600">Connected</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <span className="text-xs font-medium text-amber-600">Not Connected</span>
              </div>
            )
            )}

            
          </div>
        </div>

        {/* Description */}
        <p className="mb-6 text-sm text-slate-600">{description}</p>

        {/* Features Section */}
        {/* <div className="flex-1">
          <div className="space-y-2.5">
          {title === "WhatsApp" && isConnected && whatsappData ? (
            <div className="flex items-start gap-2">
              <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-300" />
              <span className="text-sm text-slate-600">{whatsappData.phone_number}</span>
            </div>
          ):(
            features.map((feature, index) => (
            <div key={index} className="flex items-start gap-2">
              <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-300" />
              <span className="text-sm text-slate-600">{feature}</span>
            </div>
          ))
          )}
            

          </div>
        </div> */}

        {/* Features Section */}
        <div className="flex-1">
          <div className="space-y-2.5">
          {title === "WhatsApp" && isConnected && whatsappData ? (
            <div className="bg-gray-100 rounded-lg p-4">
              <div className="flex items-start gap-2 mb-5">
                <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-700" />
                <span className="text-sm font-medium text-slate-700">Business: <span className="text-slate-900 font-bold">{whatsappData.business_name}</span></span>
              </div>
              <div className="flex items-start gap-2">
                <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-700" />
                <span className="text-sm font-medium text-slate-700">Phone: <span className="text-slate-900 font-bold">{whatsappData.display_phone_number}</span></span>
              </div>
            </div>
          ): title === "Instagram" && isConnected && instagramData ? (
            <div className="bg-gray-100 rounded-lg p-4">
              <div className="flex items-start gap-2">
                {/* <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-700" /> */}
                <span className="text-sm font-medium text-slate-700">Account: <span className="text-slate-900 font-bold">{instagramData.instagram_user_id}</span></span>
              </div>
            </div>
          ):(
            features.map((feature, index) => (
            <div key={index} className="flex items-start gap-2">
              <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-300" />
              <span className="text-sm text-slate-600">{feature}</span>
            </div>
          ))
          )}
          </div>
        </div>

        {/* Action Button */}
        {isAvailable && (
          <div className="mt-6">
            { title !== 'Widget' && (
            <>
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
                disabled={isLoading || title === "Facebook Messenger"}
                className="w-full rounded-full bg-black text-white transition-all hover:bg-gray-800"
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>Connecting...</span>
                  </div>
                ) : (
                   title === "Facebook Messenger"  ? "Coming Soon" : "Connect"
                )}
              </Button>
            )}
            </>)}

            {title === "Widget" && (
              <Button
                variant="default"
                className="w-full rounded-full bg-black text-white transition-all hover:bg-gray-800"
                onClick={() => router.push(`/dashboard/agents/${id}/widget`)}
              >
                Settings
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

interface AgentChannelsProps {
  params: {
    id: string;
  };
}

export default function AgentChannels({ params }: AgentChannelsProps) {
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
  const { toast } = useToast();
  const agentId = params.id;
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [connectedWhatsAppAccount, setConnectedWhatsAppAccount] = useState<any>(null);
  const [isInstagramModalOpen, setIsInstagramModalOpen] = useState(false);
  const [connectedInstagramAccount, setConnectedInstagramAccount] = useState<any>(null);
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
    // checkWhatsAppConnection();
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
      fetch ('/api/whatsapp/protected/delete', {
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
      toast({
        title: "Channel Disconnected",
        description: `${channel.charAt(0).toUpperCase() + channel.slice(1)} has been disconnected successfully.`,
      });
      }
      if (channel === 'instagram') {
        // const instagramAccount = await supabase.from('instagram_accounts').select('*').eq('agent_id', agentId).eq('is_deleted', false).single();
        // await supabase.from('instagram_accounts').update({
        //   is_deleted: true
        // }).eq('user_id', instagramAccount.data.user_id)
        
        await supabase.from('instagram_accounts').delete().eq('agent_id', agentId)
        setConnectedChannels(prev => ({ ...prev, [channel]: false }));
        toast({
          title: "Channel Disconnected",
          description: `${channel.charAt(0).toUpperCase() + channel.slice(1)} has been disconnected successfully.`,
        });
      }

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

  const channels = [
    {
      title: "Widget",
      description: "Manage your widget functionality and settings",
      logo: "/logos/widget.png",
      features: [
        "Control how your widget looks and behaves",
        "Customize the widget to your style",
      ],
      isConnected: connectedChannels.whatsapp,
      isLoading: loadingStates.whatsapp,
      onConnect: handleWhatsAppConnect,
      onDisconnect: () => handleDisconnect('whatsapp'),
      isAvailable: true
    },
    {
      title: "WhatsApp",
      description: "Connect your WhatsApp Business account to enable chat functionality",
      logo: "/logos/whatsapp.png",
      features: [
        "24/7 automated customer support",
        "Rich message templates",
        "Quick replies and auto-responses",
        "Message history and analytics"
      ],
      isConnected: connectedChannels.whatsapp,
      isLoading: loadingStates.whatsapp,
      onConnect: handleWhatsAppConnect,
      onDisconnect: () => handleDisconnect('whatsapp'),
      isAvailable: true,
      whatsappData: connectedWhatsAppAccount
    },
    {
      title: "Instagram",
      description: "Integrate with Instagram DMs for seamless social media support",
      logo: "/logos/instagram.png",
      features: [
        "Automated DM responses",
        "Story mentions handling",
        "Comment management",
        "Media sharing capabilities"
      ],
      isConnected: connectedChannels.instagram,
      isLoading: loadingStates.instagram,
      // onConnect: () => handleConnect('instagram'),
      onConnect: handleInstagramConnect,
      onDisconnect: () => handleDisconnect('instagram'),
      instagramData: connectedInstagramAccount,
      isAvailable: true
    },
    {
      title: "Facebook Messenger",
      description: "Enable chat support through Facebook Messenger",
      logo: "/logos/facebook-messenger.png",
      features: [
        "Automated messenger responses",
        "Rich message templates",
        "Customer profile insights",
        "Multi-agent support"
      ],
      isConnected: connectedChannels.facebook,
      isLoading: loadingStates.facebook,
      onConnect: () => handleConnect('facebook'),
      onDisconnect: () => handleDisconnect('facebook'),
      isAvailable: true
    }
  ];

  return (
    <DashboardLayout>
      <div className="w-full">
        <div className="container mx-auto px-4 py-8 flex flex-col gap-8">
          {/* Header Section */}
          <header className="flex flex-col gap-4">
            <h1 className="text-3xl font-bold">Agent Channels</h1>
            <p className="text-muted-foreground">
              Connect your agent with messaging platforms to expand its reach
            </p>
          </header>

          {/* Channels Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {channels.map((channel, index) => (
              <ChannelCard key={index} {...channel} />
            ))}
          </div>
        </div>

        {/* WhatsApp Connect Modal */}
        <WhatsAppConnectModal isOpen={isWhatsAppModalOpen} onClose={() => setIsWhatsAppModalOpen(false)} currentAgentId={agentId} />

        {/* Instagram Connect Modal */}
        <InstagramConnectModal isOpen={isInstagramModalOpen} onClose={() => setIsInstagramModalOpen(false)} currentAgentId={agentId} />
      </div>
    </DashboardLayout>
  );
} 