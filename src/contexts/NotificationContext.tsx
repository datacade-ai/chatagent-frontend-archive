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

  // Get current user ID and organization ID from the user context
  const { user, supabase } = useUser();

  
  const [userId, setUserId] = useState<string | null>(user?.id || null);
  const [organizationId, setOrganizationId] = useState<string | null>(user?.user_metadata?.organization_id || null);
  const [isConnected, setIsConnected] = useState(false);
  
  const channelRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const processingConversations = useRef<Set<string>>(new Set());
  const notificationTimeouts = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const activeDesktopNotifications = useRef<Map<string, Notification>>(new Map());
  const clickedNotifications = useRef<Set<string>>(new Set());
  
  // Get notification permission state
  const { permission, isSupported, requestPermission } = useNotificationPermission();


  // Initialize audio element
  useEffect(() => {
    audioRef.current = new Audio('/Assets/audio/notification-sound.wav');

    // Preload audio but don't play it automatically
    audioRef.current.preload = 'none';
    
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Request notification permission when user logs in
  useEffect(() => {
    if (userId && isSupported && permission === 'default') {
      console.log('🔔 Requesting notification permission for user:', userId);
      requestPermission().then((result) => {
        console.log('🔔 Notification permission result:', result);
      });
    }
  }, [userId, isSupported, permission, requestPermission]);


  const playNotificationSound = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch((error) => {
        console.warn('Failed to play notification sound:', error);
      });
    }
  };


  const navigateToConversation = useCallback((conversationId: string, agentId: string) => {
    const url = `/dashboard/agents/${agentId}/activity?conversationId=${conversationId}`;
    router.push(url);
  }, [router]);

  const handleAcceptConversation = useCallback(async (conversationId: string) => {
    console.log('🚀 handleAcceptConversation called for conversation:', conversationId);
    
    // Prevent duplicate API calls
    if (processingConversations.current.has(conversationId)) {
      console.log('⚠️ Already processing this conversation, skipping duplicate call');
      return;
    }
    
    // Mark as processing
    processingConversations.current.add(conversationId);
    console.log('🔒 Marked conversation as processing:', conversationId);
    
    try {
      console.log('📡 Making API call to accept conversation...');
      const response = await fetch('/api/conversation/protected/accept-conversation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          conversationId: conversationId
        }),
      });

      console.log('📡 API response status:', response.status);
      
      if (response.ok) {
        const result = await response.json();
        console.log('✅ Conversation accepted successfully:', result);
        
        // Navigate to the conversation after successful acceptance
        if (userId) {
          console.log('🚀 Navigating to accepted conversation');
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
      // Remove from processing after a delay to prevent rapid re-triggering
      setTimeout(() => {
        processingConversations.current.delete(conversationId);
        console.log('🔓 Removed conversation from processing:', conversationId);
      }, 2000);
    }
  }, [userId, navigateToConversation]);

  const handleDeclineConversation = useCallback(async (conversationId: string) => {
    console.log('🚫 handleDeclineConversation called for conversation:', conversationId);
    
    // Prevent duplicate API calls
    if (processingConversations.current.has(conversationId)) {
      console.log('⚠️ Already processing this conversation, skipping duplicate call');
      return;
    }
    
    // Mark as processing
    processingConversations.current.add(conversationId);
    console.log('🔒 Marked conversation as processing (decline):', conversationId);
    
    try {
      console.log('📡 Making API call to decline conversation...');
      const response = await fetch('/api/conversation/protected/decline-conversation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: userId,
          conversationId: conversationId
        }),
      });

      console.log('📡 API response status:', response.status);
      if (response.ok) {
        const result = await response.json();
        console.log('✅ Conversation declined successfully:', result);
      } else {
        const error = await response.json();
        console.error('❌ Failed to decline conversation:', error);
      }
    } catch (error) {
      console.error('❌ Error declining conversation:', error);
    } finally {
      // Remove from processing after a delay to prevent rapid re-triggering
      setTimeout(() => {
        processingConversations.current.delete(conversationId);
        console.log('🔓 Removed conversation from processing (decline):', conversationId);
      }, 2000);
    }
  }, [userId]);



  const showToastNotification = async (notificationData: NotificationPayload, title: string, message: string) => {
    console.log('📱 showToastNotification called');
    console.log('📱 Toast notification settings:', { 
      notificationType: notificationData.notificationType,
      conversationId: notificationData.conversationId,
      timeInSeconds: notificationData.timeInSeconds
    });

    const notificationId = `toast-${notificationData.conversationId}-${Date.now()}`;
    const timeoutMs = notificationData.timeInSeconds * 1000;

    // Show interactive toast with action buttons
    toast(title, {
      description: message,
      duration: timeoutMs,
      action: {
        label: 'Accept',
        onClick: async () => {
          console.log('✅ User accepted via toast notification');
          // Clear timeout for this notification
          const timeout = notificationTimeouts.current.get(notificationId);
          if (timeout) {
            clearTimeout(timeout);
            notificationTimeouts.current.delete(notificationId);
          }
          await handleAcceptConversation(notificationData.conversationId);
        },
      },
      cancel: {
        label: 'Dismiss',
        onClick: async () => {
          console.log('🚫 User dismissed via toast notification');
          // Clear timeout for this notification
          const timeout = notificationTimeouts.current.get(notificationId);
          if (timeout) {
            clearTimeout(timeout);
            notificationTimeouts.current.delete(notificationId);
          }
          await handleDeclineConversation(notificationData.conversationId);
        },
      },
      onDismiss: () => {
        console.log('📱 Toast notification dismissed without action');
        notificationTimeouts.current.delete(notificationId);
      },
      onAutoClose: async () => {
        console.log('⏰ Toast notification auto-closed, declining conversation');
        await handleDeclineConversation(notificationData.conversationId);
        notificationTimeouts.current.delete(notificationId);
      },
    });

    // Set timeout to auto-decline if no user interaction
    console.log(`⏰ Setting auto-decline timeout for ${notificationData.timeInSeconds} seconds (${timeoutMs}ms)`);
    const timeoutId = setTimeout(async () => {
      console.log('⏰ Toast timeout reached, calling decline API');
      await handleDeclineConversation(notificationData.conversationId);
      notificationTimeouts.current.delete(notificationId);
      console.log('⏰ Auto-declined conversation due to timeout');
    }, timeoutMs);
    
    notificationTimeouts.current.set(notificationId, timeoutId);
    console.log('⏰ Timeout stored for toast notification:', notificationId);
  };

  const showDesktopNotification = async (notificationData: NotificationPayload, title: string, message: string) => {
    console.log('💻 showDesktopNotification called');
    console.log('💻 Desktop notification settings:', {
      notificationType: notificationData.notificationType,
      conversationId: notificationData.conversationId,
      timeInSeconds: notificationData.timeInSeconds
    });

    const notificationId = `desktop-${notificationData.conversationId}-${Date.now()}`;
    const timeoutMs = notificationData.timeInSeconds * 1000;

    try {
      // Create desktop notification
      const notification = new Notification(title, {
        body: message,
        icon: '/logo-new.png',
        badge: '/logo-new.png',
        tag: notificationData.conversationId,
        requireInteraction: true, // Keep notification visible until user interacts
        silent: true, // We play our own sound
      });

      console.log('💻 Desktop notification created:', notificationId);
      activeDesktopNotifications.current.set(notificationId, notification);

      // Handle notification click (Accept)
      notification.onclick = async (event) => {
        event.preventDefault();
        console.log('✅ Desktop notification clicked - accepting conversation');
        
        // Mark as clicked to prevent decline on close
        clickedNotifications.current.add(notificationId);
        
        // Clear timeout
        const timeout = notificationTimeouts.current.get(notificationId);
        if (timeout) {
          clearTimeout(timeout);
          notificationTimeouts.current.delete(notificationId);
          console.log('⏰ Cleared timeout for clicked notification');
        }
        
        // Close the notification
        notification.close();
        
        // Accept the conversation
        await handleAcceptConversation(notificationData.conversationId);
      };

      // Handle notification close (Decline if not clicked)
      notification.onclose = async () => {
        console.log('💻 Desktop notification closed');
        
        // Clean up
        activeDesktopNotifications.current.delete(notificationId);
        
        // Only decline if notification wasn't clicked
        if (!clickedNotifications.current.has(notificationId)) {
          console.log('🚫 Notification closed without click - declining conversation');
          await handleDeclineConversation(notificationData.conversationId);
        } else {
          console.log('ℹ️ Notification was clicked, skipping decline on close');
          clickedNotifications.current.delete(notificationId);
        }
      };

      // Handle notification error
      notification.onerror = (error) => {
        console.error('❌ Desktop notification error:', error);
        activeDesktopNotifications.current.delete(notificationId);
        
        // Fallback to toast on error
        console.log('📱 Falling back to toast notification due to error');
        showToastNotification(notificationData, title, message);
      };

      // Set timeout to auto-decline if no user interaction
      console.log(`⏰ Setting auto-decline timeout for ${notificationData.timeInSeconds} seconds (${timeoutMs}ms)`);
      const timeoutId = setTimeout(async () => {
        console.log('⏰ Desktop notification timeout reached');
        
        // Close the notification
        if (activeDesktopNotifications.current.has(notificationId)) {
          notification.close();
        }
        
        // Decline if not already clicked
        if (!clickedNotifications.current.has(notificationId)) {
          console.log('⏰ Auto-declining conversation due to timeout');
          await handleDeclineConversation(notificationData.conversationId);
        }
        
        // Clean up
        notificationTimeouts.current.delete(notificationId);
        clickedNotifications.current.delete(notificationId);
      }, timeoutMs);

      notificationTimeouts.current.set(notificationId, timeoutId);
      console.log('⏰ Timeout stored for desktop notification:', notificationId);
    } catch (error) {
      console.error('❌ Error creating desktop notification:', error);
      
      // Fallback to toast on error
      console.log('📱 Falling back to toast notification due to error');
      await showToastNotification(notificationData, title, message);
    }
  };

  const handleIncomingNotification = async (notificationData: NotificationPayload, title: string, message: string) => {
    console.log('🔔 handleIncomingNotification called');
    console.log('🔔 Notification received:', {
      conversationId: notificationData.conversationId,
      notificationType: notificationData.notificationType,
      timeInSeconds: notificationData.timeInSeconds,
      fullPayload: notificationData
    });
    console.log('🔔 Notification details:', { title, message });

    console.log('🔊 Playing notification sound...');
    playNotificationSound();

    // Check notification permission and show appropriate notification
    if (isSupported && permission === 'granted') {
      console.log('💻 Desktop notifications enabled - showing desktop notification');
      await showDesktopNotification(notificationData, title, message);
    } else {
      console.log('📱 Desktop notifications not available - showing toast notification');
      console.log('📱 Permission status:', permission, 'Is supported:', isSupported);
      await showToastNotification(notificationData, title, message);
    }
  };

  useEffect(() => {
    console.log('👤 User context updated:', { 
      userId: user?.id, 
      organizationId: user?.user_metadata?.organization_id 
    });
    setUserId(user?.id || null);
    setOrganizationId(user?.user_metadata?.organization_id || null);
  }, [user]);

  useEffect(() => {
    if (!supabase || !userId) {
      console.log('❌ Cannot setup notification channel:', { supabase: !!supabase, userId });
      setIsConnected(false);
      return;
    }

    console.log(`🔌 Setting up notification channel for user: ${userId}`);
    
    const channel = supabase.channel(`user-${userId}`);
    console.log('📡 Channel created:', channel);

    const subscription = channel
      .on('broadcast', { event: '*' }, async (payload: any) => {
        console.log('📡 Raw payload received:', payload);
        console.log('📡 Payload event:', payload?.event);
        console.log('📡 Payload data:', payload?.payload);
        
        if (payload?.event === 'notification' && payload?.payload) {
          console.log('✅ Valid notification payload detected');
          const notificationData = payload.payload as NotificationPayload;
          console.log('📋 Parsed notification data:', notificationData);
          
          let title = 'Notification';
          let message = 'You have a new notification';

          switch (notificationData.notificationType) {
            case 'human-handoff':
              title = 'Human Handoff Request';
              message = `A conversation requires human assistance. Conversation ID: ${notificationData.conversationId}`;
              console.log('🎯 Human handoff notification:', { title, message, timeInSeconds: notificationData.timeInSeconds });
              break;
              
            case 'closed-conversation':
              title = 'Conversation Closed';
              message = `A conversation has been closed. Conversation ID: ${notificationData.conversationId}`;
              console.log('🔒 Conversation closed notification:', { title, message });
              break;
              
            default:
              title = 'Notification';
              message = `New notification for conversation: ${notificationData.conversationId}`;
              console.log('📢 Default notification:', { title, message, notificationType: notificationData.notificationType });
              break;
          }

          console.log('🚀 Calling handleIncomingNotification with:', { notificationData, title, message });
          await handleIncomingNotification(notificationData, title, message);
        } else {
          console.log('📨 Non-notification payload received:', payload);
          console.log('📨 Event type:', payload?.event);
          console.log('📨 Has payload:', !!payload?.payload);
        }
      })
      .subscribe((status: any) => {
        console.log(`🔌 Channel subscription status: ${status}`);
        console.log(`🔌 Connection state changed:`, { 
          status, 
          isConnected: status === 'SUBSCRIBED',
          userId,
          channelName: `user-${userId}`
        });
        
        setIsConnected(status === 'SUBSCRIBED');
        
        if (status === 'SUBSCRIBED') {
          console.log('✅ Successfully connected to notification channel!');
        } else if (status === 'CHANNEL_ERROR') {
          console.error('❌ Channel connection error');
        } else if (status === 'TIMED_OUT') {
          console.warn('⏰ Channel connection timed out');
        } else if (status === 'CLOSED') {
          console.log('🔒 Channel connection closed');
        }
      });

    channelRef.current = subscription;

    return () => {
      console.log(`🧹 Cleaning up notification channel for user: ${userId}`);
      console.log('🧹 Unsubscribing from channel...');
      if (subscription) {
        subscription.unsubscribe();
        console.log('🧹 Channel unsubscribed successfully');
      }
      setIsConnected(false);
      console.log('🧹 Notification channel cleanup complete');
    };
  }, [supabase, userId]);

  useEffect(() => {
    return () => {
      console.log('🧹 Cleaning up all notifications and timeouts');
      
      // Clear all pending timeouts
      notificationTimeouts.current.forEach((timeout, key) => {
        clearTimeout(timeout);
        console.log('🧹 Cleared timeout:', key);
      });
      notificationTimeouts.current.clear();
      
      // Close all active desktop notifications
      activeDesktopNotifications.current.forEach((notification, key) => {
        notification.close();
        console.log('🧹 Closed desktop notification:', key);
      });
      activeDesktopNotifications.current.clear();
      
      // Clear clicked notifications tracking
      clickedNotifications.current.clear();
      
      console.log('🧹 Cleanup complete');
    };
  }, []);

  const contextValue: NotificationContextType = {
    isConnected,
  };

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}
