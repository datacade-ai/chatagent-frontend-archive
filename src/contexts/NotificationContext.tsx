'use client';

import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/app/context/UserContext';
import { toast } from 'sonner';
import { useNotificationPermission } from '@/hooks/use-notification-permission';

interface NotificationPayload {
  notificationType: string;
  conversationId: string;
  timeInSeconds: number;
  [key: string]: any;
}

interface NotificationContextType {
  isConnected: boolean;
  setOnHandoffNotification?: (callback: (() => void) | undefined) => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export function useNotificationContext() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotificationContext must be used within a NotificationProvider');
  }
  return context;
}

interface NotificationProviderProps {
  children: React.ReactNode;
}


export function NotificationProvider({ children }: NotificationProviderProps) {
  const router = useRouter();

  const { user, supabase } = useUser();

  
  const [userId, setUserId] = useState<string | null>(user?.id || null);
  const [organizationId, setOrganizationId] = useState<string | null>(user?.user_metadata?.organization_id || null);
  const [isConnected, setIsConnected] = useState(false);
  
  const channelRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const processingConversations = useRef<Set<string>>(new Set());
  const activeDesktopNotifications = useRef<Map<string, Notification>>(new Map());
  const onHandoffNotificationRef = useRef<(() => void) | undefined>(undefined);
  
  const { permission, isSupported, requestPermission } = useNotificationPermission();


  useEffect(() => {
    audioRef.current = new Audio('/Assets/audio/notification-sound.wav');

    audioRef.current.preload = 'auto';
    
    audioRef.current.addEventListener('error', (error) => {
      console.error('🔊 Audio loading error:', error);
    });
    
    audioRef.current.addEventListener('canplaythrough', () => {
    });
    
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeEventListener('error', () => {});
        audioRef.current.removeEventListener('canplaythrough', () => {});
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (userId && isSupported && permission === 'default') {
      requestPermission().then((result) => {
      });
    }
  }, [userId, isSupported, permission, requestPermission]);


  const playNotificationSound = async () => {
    if (!audioRef.current) {
      console.warn('🔊 Audio element not available');
      return;
    }
    
    try {
      if (audioRef.current.readyState < 2) {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Audio loading timeout'));
          }, 3000);
          
          audioRef.current!.addEventListener('canplaythrough', () => {
            clearTimeout(timeout);
            resolve();
          }, { once: true });
          
          audioRef.current!.addEventListener('error', (error) => {
            clearTimeout(timeout);
            reject(error);
          }, { once: true });
          
          audioRef.current!.load();
        });
      }
      
      audioRef.current.currentTime = 0;
      
      const playPromise = audioRef.current.play();
      
      if (playPromise !== undefined) {
        await playPromise;
      }
    } catch (error) {
      console.warn('🔊 Failed to play notification sound:', error);
      
      try {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {
          console.warn('🔊 Fallback audio play also failed');
        });
      } catch (fallbackError) {
        console.warn('🔊 Fallback audio play error:', fallbackError);
      }
    }
  };



  const navigateToConversation = useCallback((conversationId: string, agentId: string) => {
    const url = `/dashboard/agents/${agentId}/activity?conversationId=${conversationId}`;
    router.push(url);
  }, [router]);

  const handleAcceptConversation = useCallback(async (conversationId: string) => {
    
    if (processingConversations.current.has(conversationId)) {
      return;
    }
    
    processingConversations.current.add(conversationId);
    
    try {
      const response = await fetch('/api/conversation/protected/accept-conversation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          conversationId: conversationId
        }),
      });

      
      if (response.ok) {
        const result = await response.json();
        
        if (userId) {
          navigateToConversation(conversationId, userId);
        }
      } else {
        const error = await response.json();
        console.error('❌ Failed to accept conversation:', error);
        alert(`Failed to accept conversation: ${error.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('❌ Error accepting conversation:', error);
      alert(`Error accepting conversation: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setTimeout(() => {
        processingConversations.current.delete(conversationId);
      }, 2000);
    }
  }, [userId, navigateToConversation]);




  const showToastNotification = async (notificationData: NotificationPayload, title: string, message: string) => {
    const timeoutMs = notificationData.notificationType === 'conversation-transfer' 
      ? 5000 
      : notificationData.timeInSeconds * 1000;

    const actionButton = notificationData.notificationType === 'human-handoff' ? {
      label: 'Accept',
      onClick: async () => {
        await handleAcceptConversation(notificationData.conversationId);
      },
    } : notificationData.notificationType === 'conversation-transfer' ? {
      label: 'View',
      onClick: async () => {
        if (userId) {
          navigateToConversation(notificationData.conversationId, userId);
        }
      },
    } : undefined;

    toast(title, {
      description: message,
      duration: timeoutMs,
      ...(actionButton && { action: actionButton }),
      onDismiss: () => {
      },
      onAutoClose: () => {
      },
    });
  };

  const showDesktopNotification = async (notificationData: NotificationPayload, title: string, message: string) => {
    const notificationId = `desktop-${notificationData.conversationId}-${Date.now()}`;
    const timeoutMs = notificationData.notificationType === 'conversation-transfer'
      ? 5000
      : notificationData.timeInSeconds * 1000;


    try {
      const notification = new Notification(title, {
        body: message,
        icon: '/logo-new.png',
        badge: '/logo-new.png',
        tag: notificationData.conversationId,
        requireInteraction:true,
        silent: true,
      });

      activeDesktopNotifications.current.set(notificationId, notification);

      notification.onclick = async (event) => {
        event.preventDefault();
        
        notification.close();
        
        if (notificationData.notificationType === 'human-handoff') {
          await handleAcceptConversation(notificationData.conversationId);
        } else if (notificationData.notificationType === 'conversation-transfer') {
          if (userId) {
            navigateToConversation(notificationData.conversationId, userId);
          }
        }
      };

      notification.onclose = async () => {
        activeDesktopNotifications.current.delete(notificationId);
      };

      notification.onerror = (error) => {
        console.error('❌ Desktop notification error:', error);
        activeDesktopNotifications.current.delete(notificationId);
        
        showToastNotification(notificationData, title, message);
      };

      setTimeout(() => {
        if (activeDesktopNotifications.current.has(notificationId)) {
          notification.close();
        }
      }, timeoutMs);

    } catch (error) {
      console.error('❌ Error creating desktop notification:', error);
      
      await showToastNotification(notificationData, title, message);
    }
  };

  const handleIncomingNotification = async (notificationData: NotificationPayload, title: string, message: string) => {
  
    
    if (isSupported && permission === 'granted') {
      await showDesktopNotification(notificationData, title, message);
    } else {
      await showToastNotification(notificationData, title, message);
    }
    playNotificationSound();
  };

  useEffect(() => {
    setUserId(user?.id || null);
    setOrganizationId(user?.user_metadata?.organization_id || null);
  }, [user]);

  useEffect(() => {
    if (!supabase || !userId) {
      setIsConnected(false);
      return;
    }

    
    const channel = supabase.channel(`user-${userId}`);

    const subscription = channel
      .on('broadcast', { event: '*' }, async (payload: any) => {
        
        if (payload?.event === 'notification' && payload?.payload) {
          const notificationData = payload.payload as NotificationPayload;
          
          let title = 'Notification';
          let message = 'You have a new notification';

          switch (notificationData.notificationType) {
            case 'human-handoff':
              title = 'Human Handoff Request';
              message = `Click on the notification to accept the conversation. Conversation ID: ${notificationData.conversationId}`;
              if (onHandoffNotificationRef.current) {
                onHandoffNotificationRef.current();
              }
              break;
              
            case 'closed-conversation':
              title = 'Conversation Closed';
              message = `A conversation has been closed. Conversation ID: ${notificationData.conversationId}`;
              break;
            case 'conversation-transfer':
              title = 'Conversation Transfer';
              message = `You have been assigned a new conversation. Conversation ID: ${notificationData.conversationId}`;
              break;
            default:
              title = 'Notification';
              message = `New notification for conversation: ${notificationData.conversationId}`;
              break;
          }
console.log('----new-notification-was-recieved', notificationData);
          await handleIncomingNotification(notificationData, title, message);
        } else {
        }
      })
      .subscribe((status: any) => {
        
        setIsConnected(status === 'SUBSCRIBED');
        
      });

    channelRef.current = subscription;

    return () => {
      if (subscription) {
        subscription.unsubscribe();
      }
      setIsConnected(false);
    };
  }, [supabase, userId]);

  useEffect(() => {
    return () => {
      
      activeDesktopNotifications.current.forEach((notification, key) => {
        notification.close();
      });
      activeDesktopNotifications.current.clear();
      
    };
  }, []);

  const setOnHandoffNotification = useCallback((callback: (() => void) | undefined) => {
    onHandoffNotificationRef.current = callback;
  }, []);

  const contextValue: NotificationContextType = {
    isConnected,
    setOnHandoffNotification,
  };

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}
