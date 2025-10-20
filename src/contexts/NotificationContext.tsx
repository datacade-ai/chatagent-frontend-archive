'use client';

import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/app/context/UserContext';

interface NotificationPayload {
  notificationType: string;
  conversationId: string;
  timeInSeconds: number;
  [key: string]: any;
}

interface NotificationContextType {
  isConnected: boolean;
  desktopPermission: 'default' | 'granted' | 'denied';
  requestDesktopPermission: () => Promise<boolean>;
  enableDesktopNotifications: boolean;
  setEnableDesktopNotifications: (enabled: boolean) => void;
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
  const [desktopPermission, setDesktopPermission] = useState<'default' | 'granted' | 'denied'>('default');
  const [enableDesktopNotifications, setEnableDesktopNotifications] = useState(false);
  const [serviceWorkerReady, setServiceWorkerReady] = useState(false);
  
  const channelRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeNotifications = useRef<Map<string, Notification>>(new Map());
  const serviceWorkerRegistration = useRef<ServiceWorkerRegistration | null>(null);
  const processingConversations = useRef<Set<string>>(new Set());
  const messageHandlerRef = useRef<((event: MessageEvent) => void) | null>(null);
  const notificationTimeouts = useRef<Map<string, NodeJS.Timeout>>(new Map());

  // Register service worker ONCE on mount
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      console.warn('⚠️ Service Worker or Push notifications not supported');
      setServiceWorkerReady(false);
      return;
    }

    const listenerId = `listener-${Math.random().toString(36).substr(2, 9)}`;
    console.log(`🔧 [${listenerId}] Registering service worker for notifications (ONE TIME ONLY)...`);
    
    // Wrapper that calls the ref
    const messageHandlerWrapper = (event: MessageEvent) => {
      console.log(`📨 [${listenerId}] Message handler wrapper called`);
      if (messageHandlerRef.current) {
        messageHandlerRef.current(event);
      } else {
        console.warn(`⚠️ [${listenerId}] messageHandlerRef.current is null!`);
      }
    };

    // Check if already registered
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      const existing = registrations.find(reg => reg.active?.scriptURL.includes('sw-notification.js'));
      if (existing) {
        console.log('✅ Service Worker already registered, reusing:', existing);
        serviceWorkerRegistration.current = existing;
        setServiceWorkerReady(true);
      } else {
        // Register new service worker
        navigator.serviceWorker
          .register('/sw-notification.js')
          .then((registration) => {
            console.log('✅ Service Worker registered successfully:', registration);
            serviceWorkerRegistration.current = registration;
            
            // Wait for service worker to be ready
            return navigator.serviceWorker.ready;
          })
          .then((registration) => {
            console.log('✅ Service Worker is ready:', registration);
            serviceWorkerRegistration.current = registration;
            setServiceWorkerReady(true);
          })
          .catch((error) => {
            console.error('❌ Service Worker registration failed:', error);
            setServiceWorkerReady(false);
          });
      }
    });

    // Add message listener ONCE
    navigator.serviceWorker.addEventListener('message', messageHandlerWrapper);
    console.log(`🔧 [${listenerId}] Service worker message listener added (ONE TIME)`);

    // Cleanup on unmount only
    return () => {
      console.log(`🧹 [${listenerId}] Cleaning up service worker message listener`);
      navigator.serviceWorker.removeEventListener('message', messageHandlerWrapper);
      console.log(`🧹 [${listenerId}] Listener removed successfully`);
    };
  }, []); // Empty dependencies - only run once!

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

  useEffect(() => {
    console.log('🔔 Checking desktop notification permission...');
    if ('Notification' in window) {
      console.log('✅ Notification API available');
      console.log('🔔 Current permission:', Notification.permission);
      setDesktopPermission(Notification.permission);
      setEnableDesktopNotifications(Notification.permission === 'granted');
      console.log('🔔 Permission set to:', Notification.permission);
      console.log('🔔 Desktop notifications enabled:', Notification.permission === 'granted');
    } else {
      console.log('❌ Notification API not available in this browser');
    }
  }, []);

  const playNotificationSound = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch((error) => {
        console.warn('Failed to play notification sound:', error);
      });
    }
  };

  const requestDesktopPermission = async (): Promise<boolean> => {
    if (!('Notification' in window)) {
      console.warn('Desktop notifications not supported');
      return false;
    }

    if (Notification.permission === 'granted') {
      setDesktopPermission('granted');
      setEnableDesktopNotifications(true);
      return true;
    }

    if (Notification.permission === 'denied') {
      setDesktopPermission('denied');
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      setDesktopPermission(permission);
      
      if (permission === 'granted') {
        setEnableDesktopNotifications(true);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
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

  // Update message handler ref when handleAcceptConversation changes
  useEffect(() => {
    messageHandlerRef.current = async (event: MessageEvent) => {
      console.log('📨 Message from service worker:', event.data);
      
      if (event.data.type === 'ACCEPT_CONVERSATION') {
        const { conversationId } = event.data;
        console.log('✅ Accepting conversation from service worker:', conversationId);
        
        // Clear any pending timeouts for this conversation
        notificationTimeouts.current.forEach((timeout, key) => {
          if (key.startsWith(conversationId)) {
            clearTimeout(timeout);
            notificationTimeouts.current.delete(key);
            console.log('⏰ Cleared timeout for accepted conversation:', key);
          }
        });
        
        await handleAcceptConversation(conversationId);
      } else if (event.data.type === 'DECLINE_CONVERSATION') {
        const { conversationId } = event.data;
        console.log('🚫 Declining conversation from service worker:', conversationId);
        
        // Clear any pending timeouts for this conversation
        notificationTimeouts.current.forEach((timeout, key) => {
          if (key.startsWith(conversationId)) {
            clearTimeout(timeout);
            notificationTimeouts.current.delete(key);
            console.log('⏰ Cleared timeout for declined conversation:', key);
          }
        });
        
        await handleDeclineConversation(conversationId);
      } else if (event.data.type === 'NAVIGATE') {
        console.log('🚀 Navigating from service worker:', event.data.url);
        router.push(event.data.url);
      }
    };
  }, [handleAcceptConversation, handleDeclineConversation, router]);

  const createDesktopNotification = async (notificationData: NotificationPayload, title: string, message: string) => {
    console.log('🖥️ createDesktopNotification called');
    console.log('🖥️ Desktop notification settings:', { 
      enableDesktopNotifications, 
      desktopPermission,
      serviceWorkerReady,
      canCreate: enableDesktopNotifications && desktopPermission === 'granted'
    });
    
    if (!enableDesktopNotifications || desktopPermission !== 'granted') {
      console.log('❌ Cannot create desktop notification - permissions not granted');
      return null;
    }

    const notificationId = `${notificationData.conversationId}-${Date.now()}`;
    console.log('🖥️ Creating notification with ID:', notificationId);
    
    // Notification options with action buttons
    const notificationOptions = {
      body: message,
      icon: '/logo-new.png',
      badge: '/logo-new.png',
      tag: notificationId,
      requireInteraction: true,
      silent: false,
      data: {
        conversationId: notificationData.conversationId,
        agentId: userId,
        notificationType: notificationData.notificationType,
      },
      actions: [
        {
          action: 'accept',
          title: 'Accept',
          icon: '/logo-new.png'
        },
        {
          action: 'dismiss',
          title: 'Dismiss',
          icon: '/logo-new.png'
        }
      ]
    } as NotificationOptions & { actions?: Array<{ action: string; title: string; icon?: string }> };

    // Use service worker notification if available (supports action buttons)
    if (serviceWorkerReady && serviceWorkerRegistration.current) {
      console.log('🖥️ Using Service Worker notification (with action buttons)');
      try {
        await serviceWorkerRegistration.current.showNotification(title, notificationOptions);
        console.log('✅ Service Worker notification created successfully');
        
        // Set timeout to auto-decline if no user interaction
        const timeoutMs = notificationData.timeInSeconds * 1000;
        console.log(`⏰ Setting auto-decline timeout for ${notificationData.timeInSeconds} seconds (${timeoutMs}ms)`);
        
        const timeoutId = setTimeout(async () => {
          console.log('⏰ Notification timeout reached, calling decline API');
          await handleDeclineConversation(notificationData.conversationId);
          
          // Close all notifications with this tag
          const notifications = await serviceWorkerRegistration.current?.getNotifications({ tag: notificationId });
          notifications?.forEach(n => {
            console.log('⏰ Closing notification:', n.tag);
            n.close();
          });
          
          notificationTimeouts.current.delete(notificationId);
          console.log('⏰ Auto-declined conversation due to timeout');
        }, timeoutMs);
        
        notificationTimeouts.current.set(notificationId, timeoutId);
        console.log('⏰ Timeout stored for notification:', notificationId);
        
        // Note: Service Worker notifications don't return a notification object
        // They're managed by the service worker
        return null;
      } catch (error) {
        console.error('❌ Failed to create Service Worker notification:', error);
        // Fall back to regular notification
      }
    }

    // Fallback to regular notification (no action buttons, but still works)
    console.log('🖥️ Falling back to regular Notification API (no action buttons)');
    const { actions, ...regularNotificationOptions } = notificationOptions;
    const notification = new Notification(title, regularNotificationOptions as NotificationOptions);

    console.log('🖥️ Desktop notification created:', notification);
    
    activeNotifications.current.set(notificationId, notification);
    console.log('🖥️ Active notifications count:', activeNotifications.current.size);

    // Handle notification click - show accept/dismiss dialog
    notification.onclick = (event) => {
      console.log('🖥️ Notification clicked!');
      event.preventDefault();
      window.focus();
      
      // Clear timeout since user is interacting
      const timeout = notificationTimeouts.current.get(notificationId);
      if (timeout) {
        clearTimeout(timeout);
        notificationTimeouts.current.delete(notificationId);
        console.log('⏰ Cleared timeout due to user interaction');
      }
      
      // Show accept/dismiss dialog
      const userChoice = confirm(
        `${title}\n\n${message}\n\nClick OK to accept the conversation or Cancel to dismiss.`
      );
      
      console.log('🖥️ User choice from notification click:', userChoice);
      
      if (userChoice) {
        console.log('✅ User chose to accept via notification click');
        handleAcceptConversation(notificationData.conversationId);
      } else {
        console.log('🚫 User chose to dismiss via notification click');
        handleDeclineConversation(notificationData.conversationId);
      }
      
      notification.close();
      activeNotifications.current.delete(notificationId);
      console.log('🖥️ Notification closed, active count:', activeNotifications.current.size);
    };

    // Handle notification close
    notification.onclose = () => {
      console.log('🖥️ Notification closed event triggered');
      activeNotifications.current.delete(notificationId);
      console.log('🖥️ Active notifications count after close:', activeNotifications.current.size);
    };

    const timeoutMs = notificationData.timeInSeconds * 1000;
    console.log(`⏰ Setting auto-decline timeout for ${notificationData.timeInSeconds} seconds (${timeoutMs}ms)`);
    const timeoutId = setTimeout(async () => {
      if (activeNotifications.current.has(notificationId)) {
        console.log('⏰ Notification timeout reached, calling decline API');
        await handleDeclineConversation(notificationData.conversationId);
        notification.close();
        activeNotifications.current.delete(notificationId);
        notificationTimeouts.current.delete(notificationId);
        console.log('⏰ Auto-declined and closed notification, active count:', activeNotifications.current.size);
      }
    }, timeoutMs);
    
    notificationTimeouts.current.set(notificationId, timeoutId);
    console.log('⏰ Timeout stored for notification:', notificationId);

    return notification;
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

    // Function to persistently request permission
    const ensurePermission = async (): Promise<boolean> => {
      let currentPermission = Notification.permission;
      
      while (currentPermission === 'default' || currentPermission === 'denied') {
        console.log(`🔔 Current permission: ${currentPermission}, requesting...`);
        
        // Show alert explaining why we need permission
        const shouldRetry = confirm(
          `🔔 Notification Permission Required\n\n` +
          `You have a new ${title}!\n\n` +
          `To see this and future notifications with Accept/Dismiss buttons, ` +
          `please allow notifications when prompted.\n\n` +
          `Click OK to grant permission (you'll see a browser prompt).`
        );
        
        if (!shouldRetry) {
          console.log('⚠️ User cancelled permission request');
          return false;
        }
        
        // Request permission
        const granted = await requestDesktopPermission();
        currentPermission = Notification.permission;
        
        if (granted) {
          console.log('✅ Permission granted!');
          return true;
        }
        
        console.log('⚠️ Permission still not granted, will ask again...');
      }
      
      return currentPermission === 'granted';
    };

    // If permission not granted, request it persistently
    if (desktopPermission !== 'granted') {
      console.log('🔔 Permission not granted, requesting now...');
      const granted = await ensurePermission();
      
      if (!granted) {
        console.log('⚠️ User refused to grant permission after multiple attempts');
        return;
      }
      // Permission was granted, continue to create notification below
    }

    // Show the notification now that we have permission
    if (enableDesktopNotifications && desktopPermission === 'granted') {
      console.log('🖥️ Creating desktop notification...');
      await createDesktopNotification(notificationData, title, message);
    } else {
      // Permission was just granted, but enableDesktopNotifications might not be updated yet
      // Force enable and create notification
      console.log('🖥️ Creating desktop notification (permission just granted)...');
      setEnableDesktopNotifications(true);
      await createDesktopNotification(notificationData, title, message);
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
      
      // Clear all active notifications
      activeNotifications.current.forEach(notification => {
        notification.close();
      });
      activeNotifications.current.clear();
      
      // Clear all pending timeouts
      notificationTimeouts.current.forEach((timeout, key) => {
        clearTimeout(timeout);
        console.log('🧹 Cleared timeout:', key);
      });
      notificationTimeouts.current.clear();
      
      console.log('🧹 Cleanup complete');
    };
  }, []);

  const contextValue: NotificationContextType = {
    isConnected,
    desktopPermission,
    requestDesktopPermission,
    enableDesktopNotifications,
    setEnableDesktopNotifications,
  };

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}
