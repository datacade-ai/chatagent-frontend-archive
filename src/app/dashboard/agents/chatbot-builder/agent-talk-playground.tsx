"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare, Send, RefreshCw, Trash2, Loader2, Code, Copy, MessageCircle } from "lucide-react";
import { createClient } from "../../../../../supabase/client";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

interface Message {
  content: string;
  role: "user" | "ai" | "notification";
  id?: string;
}

enum ConversationChannel {
  PLAYGROUND = "playground",
  WIDGET = "widget",
  WHATSAPP = "whatsapp"
}

interface ConversationResponse {
  id: string;
  status: string;
  message: string;
}

interface AgentTalkPlaygroundProps {
  agentId?: string;
  knowledgeBaseId?: string;
  organizationId?: string;
}

// Define type for code component props
interface CodeComponentProps {
  node?: any;
  inline?: boolean;
  className?: string;
  children?: React.ReactNode;
}


// Define types for markdown components
type MarkdownComponentProps = {
  node?: any;
  children?: React.ReactNode;
  [key: string]: any;
};

const FETCH_TIMEOUT_MS = 5 * 60 * 1000;

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = FETCH_TIMEOUT_MS
) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

export default function AgentTalkPlayground({
  agentId: initialAgentId = "",
  knowledgeBaseId = "",
  organizationId: initialOrganizationId = "",
}: AgentTalkPlaygroundProps) {
  // State for input fields
  const [userMessage, setUserMessage] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [agentId, setAgentId] = useState(initialAgentId);
  const [organizationId, setOrganizationId] = useState(initialOrganizationId);
  const [knowledgeBases, setKnowledgeBases] = useState(knowledgeBaseId);

  // State for conversation
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  // const [isFetchingOrgId, setIsFetchingOrgId] = useState(false);
  const messagesEndRef = useRef(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [typingDots, setTypingDots] = useState("");
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);


  // Function to talk to the agent
  const talkToAgent = async () => {
    if (!userMessage) {
      setError("Please enter a message");
      return;
    }

    if (!organizationId) {
      setError("Organization ID is required");
      return;
    }

    const currentMessage = userMessage;
    // Clear input field immediately
    setUserMessage("");
    // Add user message to chat immediately
    setMessages(prev => [...prev, { content: currentMessage, role: "user" }]);
    
    setIsLoading(true);
    setError("");

    try {
      let response;
      let data: ConversationResponse;

      if (!conversationId) {
        // Initiate new conversation
        response = await fetch('/api/conversation/public/initiate-conversation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            agentId,
            organizationId,
            message: currentMessage,
            conversationChannel: ConversationChannel.PLAYGROUND
          }),
        });

        if (!response.ok) {
          throw new Error(`Failed to initiate conversation: ${response.statusText}`);
        }

        data = await response.json();
        setConversationId(data.id);
        
        // Add AI response to messages
        if (data.message) {
          setMessages(prev => [...prev, { content: data.message, role: "ai" }]);
        }
      } else {
        // Send message to existing conversation
        response = await fetchWithTimeout('/api/conversation/public/send-message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            conversationId,
            message: currentMessage
          }),
        }, FETCH_TIMEOUT_MS);

        if (!response.ok) {
          throw new Error(`Failed to send message: ${response.statusText}`);
        }

        data = await response.json();
        
        // Add AI response to messages
        if (data.message) {
          setMessages(prev => [...prev, { content: data.message, role: "ai" }]);
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setError("Request timed out after 5 minutes");
      } else {
        setError(err?.message || "Failed to communicate with agent");
      }
      // Remove the user message if there was an error
      setMessages(prev => prev.slice(0, -1));
      // Restore the user message to the input field
      setUserMessage(currentMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Reset the conversation
  const resetConversation = () => {
    setMessages([]);
    setConversationId("");
    setError("");
  };

  // Update fields when props change
  useEffect(() => {
    if (initialAgentId) {
      setAgentId(initialAgentId);
    }
    if (knowledgeBaseId) {
      setKnowledgeBases(knowledgeBaseId);
    }
    if (initialOrganizationId) {
      setOrganizationId(initialOrganizationId);
    }
  }, [initialAgentId, knowledgeBaseId, initialOrganizationId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messagesEndRef.current) {
      (messagesEndRef.current as HTMLElement).scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Modify typing dots animation
  useEffect(() => {
    if (isLoading) {
      const dotsInterval = setInterval(() => {
        setTypingDots(prev => (prev.length >= 3 ? "" : prev + "."));
      }, 500);

      return () => {
        clearInterval(dotsInterval);
      };
    }
  }, [isLoading]);

  // Simulate initial loading
  useEffect(() => {
    const timer = setTimeout(() => setIsInitialLoading(false), 1000);
    return () => clearTimeout(timer);
  }, []);

  // Modify clipboard usage to be client-side only
  const handleCopyToClipboard = async (text: string) => {
    if (isClient && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
      } catch (err) {
        console.error('Failed to copy text: ', err);
      }
    }
  };

  // Modify window.location usage
  const getOrigin = () => {
    if (isClient) {
      return window.location.origin;
    }
    return ''; // Return empty string during SSR
  };

  // Set up real-time subscription to conversation status changes and messages
  useEffect(() => {
    if (!organizationId) return;

    const supabase = createClient();
    let messagesSubscription: any = null;
    let notificationSubscription: any = null;

    const setupSubscriptions = async () => {
      // Subscribe to new messages and notifications
      if (conversationId) {
        console.log("Setting up message subscription for conversation:", conversationId);
        messagesSubscription = supabase
          .channel(`conversation-messages-${conversationId}`, {
            config: { broadcast: { self: false } },
          })
          .on("broadcast", { event: "notification" }, (payload) => {
            const notificationData = payload.payload || payload;
            if (notificationData && notificationData.message) {
              console.log("New notification received:", notificationData);
              
              setMessages((prev) => [
                ...prev,
                {
                  content: notificationData.message,
                  role: "notification",
                  id: notificationData.id,
                },
              ]);
            }
          })
          .subscribe();
      }
    };
    setupSubscriptions();

    return () => {
      if (messagesSubscription) supabase.removeChannel(messagesSubscription);
      if (notificationSubscription) supabase.removeChannel(notificationSubscription);
    };
  }, [ organizationId, conversationId]);

  return (
    <div className="flex flex-col h-[600px] shadow-none border rounded-lg overflow-hidden mx-auto bg-background max-w-3xl">
      {/* Header */}
      <div className="p-4 flex items-center justify-between bg-zinc-900 text-white">
        <div className="flex flex-col">
          <h2 className="text-base font-semibold">Agent Chat</h2>
          <p className="text-xs text-zinc-400">AI Assistant</p>
        </div>
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="text-zinc-400 hover:text-white transition-all duration-100 hover:bg-transparent flex items-center gap-2"
              >
                <Code className="h-4 w-4" />
                <span className="text-xs ">Export Widget</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-96 p-3" align="end">
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Add this code to your website:
                </p>
                <pre className="text-xs font-mono bg-zinc-950 text-zinc-100 p-2 rounded-md overflow-x-auto">
                  {
                  `<script 
                      src="${getOrigin()}/api/chatbot/public/widget.js"
                      data-agent-id="${agentId}"
                      data-knowledge-base-id="${knowledgeBaseId}"
                      data-organization-id="${organizationId}"
                      data-title="Chat Support"
                      data-primary-color="#18181B"
                      data-secondary-color="#f3f4f6"
                      data-position="bottom-right"
                      async
                    >
                    </script>`
                    }
                </pre>
                <Button
                  size="sm" 
                  className="w-full text-xs bg-gray-500"
                  onClick={() => {
                  const embedCode = `<script 
                  src="${getOrigin()}/api/chatbot/public/widget.js"
                  data-agent-id="${agentId}"
                  data-knowledge-base-id="${knowledgeBaseId}"
                  data-organization-id="${organizationId}"
                  data-title="Chat Support"
                  data-primary-color="#18181B"
                  data-secondary-color="#f3f4f6"
                  data-position="bottom-right"
                  async
                  ></script>`;
                  handleCopyToClipboard(embedCode);
                  }}>
                  Copy to Clipboard
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <Button
            variant="ghost"
            size="sm"
            onClick={resetConversation}
            className="text-zinc-400 hover:text-destructive hover:bg-transparent"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Chat messages */}
      <div style={{ scrollbarWidth: 'none' }} className="flex-1 p-4 space-y-4 scroll-smooth overflow-y-auto bg-gradient-to-b from-zinc-50/50 to-white dark:from-zinc-900/50 dark:to-background">
      
        {isInitialLoading ? (
          <div className="h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <div className="p-3 rounded-full bg-primary/10">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
              <p className="text-sm text-muted-foreground animate-pulse">Loading chat...</p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center space-y-3 max-w-sm mx-auto">
              <div className="p-4 rounded-full bg-primary/10 w-fit mx-auto">
                <MessageSquare className="h-8 w-8 text-primary" />
              </div>
              <p className="text-zinc-600 dark:text-zinc-400 font-medium">Start a conversation with the agent</p>
              <p className="text-sm text-zinc-500 dark:text-zinc-500">Ask questions, get information, or request assistance with tasks.</p>
            </div>
          </div>
        ) : (
          <>
            {messages.map((message, index) => (
              <div
                key={index}
                className={cn(
                  "flex animate-in fade-in slide-in-from-bottom-2 duration-300",
                  message.role === "user" ? "justify-end" : "justify-start",
                  message.role === "notification" && "justify-center"
                )}
              >
                <div
                  className={cn(
                    "max-w-[80%] p-3 rounded-2xl relative group transition-all duration-200",
                    message.role === "user"
                      ? "bg-primary text-primary-foreground rounded-br-none"
                      : message.role === "notification"
                      ? "bg-blue-50 border border-blue-100 text-blue-800 dark:bg-blue-900/20 dark:border-blue-800/20 dark:text-blue-200"
                      : "bg-muted rounded-bl-none shadow-sm"
                  )}
                >
                  {message.role === "notification" ? (
                    <div className="flex items-center gap-2 text-sm">
                      <MessageCircle className="h-4 w-4" />
                      <span>{message.content}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 mb-1">
                        <div className={cn(
                          "w-6 h-6 rounded-full flex items-center justify-center text-xs",
                          message.role === "user" 
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-white text-foreground"
                        )}>
                          {message.role === "user" ? "U" : "AI"}
                        </div>
                        <span className="text-xs opacity-70">
                          {format(new Date(), "h:mm a")}
                        </span>
                      </div>
                      <div className="text-sm whitespace-pre-wrap leading-relaxed">
                        {message.role === "user" ? (
                          message.content || ''
                        ) : (
                          <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:text-primary prose-a:text-primary prose-strong:text-primary/90 prose-code:text-primary prose-pre:bg-zinc-950 prose-pre:border prose-pre:border-border prose-pre:rounded-lg prose-pre:p-0 prose-blockquote:border-l-primary prose-blockquote:bg-muted/50 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-lg prose-table:border prose-table:border-border prose-th:bg-muted prose-th:border-border prose-td:border-border prose-p:my-2 prose-headings:my-3 prose-ul:my-2 prose-ol:my-2 prose-blockquote:my-3 prose-pre:my-3 prose-table:my-3">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                code({ node, inline, className, children, ...props }) {
                                  const match = /language-(\w+)/.exec(className || '');
                                  return !inline && match ? (
                                    <div className="relative group">
                                      <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="h-6 w-6 p-0 hover:bg-zinc-700"
                                          onClick={() => handleCopyToClipboard(String(children))}
                                        >
                                          <Copy className="h-3 w-3" />
                                        </Button>
                                      </div>
                                      <SyntaxHighlighter
                                        language={match[1]}
                                        style={vscDarkPlus}
                                        PreTag="div"
                                        customStyle={{
                                          margin: 0,
                                          padding: '1rem',
                                          fontSize: '0.875rem',
                                          lineHeight: '1.5',
                                          background: '#C9C9C9'
                                        }}
                                      >
                                        {String(children).trim()}
                                      </SyntaxHighlighter>
                                    </div>
                                  ) : (
                                    <code className="bg-[#C9C9C9] text-zinc-900 px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
                                      {children}
                                    </code>
                                  );
                                },
                                table: ({ children, ...props }) => (
                                  <div className="overflow-x-auto my-2">
                                    <table className="w-full border-collapse" {...props}>{children}</table>
                                  </div>
                                ),
                                th: ({ children, ...props }) => (
                                  <th className="border p-2 font-semibold text-left" {...props}>{children}</th>
                                ),
                                td: ({ children, ...props }) => (
                                  <td className="border p-2" {...props}>{children}</td>
                                ),
                                blockquote: ({ children, ...props }) => (
                                  <blockquote className="border-l-4 border-primary/20 pl-4 my-2" {...props}>
                                    {children}
                                  </blockquote>
                                ),
                                a: ({ href, children, ...props }) => (
                                  <a 
                                    href={href} 
                                    className="text-primary hover:underline" 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    {...props}
                                  >
                                    {children}
                                  </a>
                                ),
                                img: ({ src, alt, ...props }) => (
                                  <img 
                                    src={src} 
                                    alt={alt} 
                                    className="rounded-lg max-w-full h-auto my-2" 
                                    {...props} 
                                  />
                                ),
                                ul: ({ children, ...props }) => (
                                  <ul className="list-disc pl-6 space-y-1 my-2" {...props}>{children}</ul>
                                ),
                                ol: ({ children, ...props }) => (
                                  <ol className="list-decimal pl-6 space-y-1 my-2" {...props}>{children}</ol>
                                ),
                                li: ({ children, ...props }) => (
                                  <li className="mb-0.5" {...props}>{children}</li>
                                ),
                                p: ({ children, ...props }) => (
                                  <p className="my-2 leading-relaxed" {...props}>{children}</p>
                                ),
                                h1: ({ children, ...props }) => (
                                  <h1 className="text-2xl font-bold mb-2 mt-3 text-primary" {...props}>{children}</h1>
                                ),
                                h2: ({ children, ...props }) => (
                                  <h2 className="text-xl font-bold mb-2 mt-3 text-primary/90" {...props}>{children}</h2>
                                ),
                                h3: ({ children, ...props }) => (
                                  <h3 className="text-lg font-bold mb-2 mt-3 text-primary/80" {...props}>{children}</h3>
                                ),
                                h4: ({ children, ...props }) => (
                                  <h4 className="text-base font-bold mb-2 mt-3" {...props}>{children}</h4>
                                ),
                                h5: ({ children, ...props }) => (
                                  <h5 className="text-sm font-bold mb-2 mt-3" {...props}>{children}</h5>
                                ),
                                h6: ({ children, ...props }) => (
                                  <h6 className="text-xs font-bold mb-2 mt-3" {...props}>{children}</h6>
                                )
                              }}
                            >
                              {(message.content || '').trim()}
                            </ReactMarkdown>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="max-w-[80%] p-3 rounded-2xl bg-muted rounded-bl-none shadow-sm">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm opacity-90">typing</span>
                      <div className="loader"></div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Error message */}
      {error && (
        <div className="px-4 py-2 bg-destructive/10 border-l-4 border-destructive text-destructive text-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <span className="font-medium">Error:</span>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="border-t p-4 bg-zinc-50 dark:bg-zinc-900/50">
        <div className="flex items-center justify-center gap-2">
          <Textarea
            value={userMessage}
            onChange={(e) => setUserMessage(e.target.value)}
            placeholder={isLoading ? "Waiting for response..." : "Type your message..."}
            className={cn(
              "resize-none focus-visible:ring-primary transition-all duration-200 bg-background",
              isLoading && "opacity-50 cursor-not-allowed"
            )}
            disabled={isLoading}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !isLoading) {
                e.preventDefault();
                talkToAgent();
              }
            }}
          />
          <Button
            onClick={talkToAgent}
            disabled={isLoading || !userMessage.trim()}
            className={cn(
              "px-3 transition-all duration-200 bg-primary hover:bg-primary/90",
              isLoading && "animate-pulse cursor-not-allowed",
              !isLoading && !userMessage.trim() && "opacity-50"
            )}
          >
            {isLoading ? (
              <RefreshCw className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2 text-center">
          Press Enter to send, Shift + Enter for new line
        </p>
      </div>
    </div>
  );
}
