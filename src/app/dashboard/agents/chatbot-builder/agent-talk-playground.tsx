"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { MessageSquare, Send, RefreshCw, Trash2, Loader2, Code, Copy } from "lucide-react";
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
import type { Components } from 'react-markdown';
import { marked } from 'marked';
import MarkdownIt from 'markdown-it';
import Markdown from 'markdown-to-jsx';
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

interface Message {
  content: string;
  role: "user" | "ai";
}

interface AgentTalkResponse {
  messages: Message[];
  thread_id: string;
}

interface AgentTalkPlaygroundProps {
  agentId?: string;
  knowledgeBaseId?: string;
  organizationId?: string;
}

// Configure marked options
marked.setOptions({
  gfm: true,
  breaks: true
});

// Initialize markdown-it
const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  highlight: (str, lang) => {
    if (lang) {
      return `<pre class="language-${lang}"><code>${str}</code></pre>`;
    }
    return `<pre><code>${str}</code></pre>`;
  }
});

// Add custom styles for markdown
const markdownStyles = {
  wrapper: "prose prose-sm dark:prose-invert max-w-none",
  paragraph: "text-sm leading-relaxed mb-4",
  heading: "font-semibold mb-4",
  h1: "text-2xl",
  h2: "text-xl",
  h3: "text-lg",
  h4: "text-base",
  h5: "text-sm",
  h6: "text-xs",
  list: "list-disc pl-6 mb-4",
  listItem: "mb-2",
  blockquote: "border-l-4 border-primary/20 pl-4 py-2 my-4 bg-primary/5 rounded-r-lg",
  code: "bg-muted px-1.5 py-0.5 rounded text-sm font-mono",
  link: "text-primary hover:underline",
  table: "w-full border-collapse mb-4",
  th: "border border-border p-2 bg-muted font-semibold",
  td: "border border-border p-2",
  hr: "my-4 border-border",
  image: "rounded-lg max-w-full h-auto",
};

// Define type for code component props
interface CodeComponentProps {
  node?: any;
  inline?: boolean;
  className?: string;
  children?: React.ReactNode;
}

// Add this component for code block rendering
const CodeBlock = ({ language, value }: { language: string; value: string }) => {
  return (
    <div className="relative group">
      <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button
          variant="ghost"
          size="sm"
          className="h-6 w-6 p-0"
          onClick={() => navigator.clipboard.writeText(value)}
        >
          <Copy className="h-4 w-4" />
        </Button>
      </div>
      <SyntaxHighlighter
        language={language}
        style={vscDarkPlus}
        customStyle={{
          margin: 0,
          borderRadius: '0.5rem',
          padding: '1rem',
          fontSize: '0.875rem',
          lineHeight: '1.5',
        }}
      >
        {value}
      </SyntaxHighlighter>
    </div>
  );
};

// Define types for markdown components
type MarkdownComponentProps = {
  node?: any;
  children?: React.ReactNode;
  [key: string]: any;
};

export default function AgentTalkPlayground({
  agentId: initialAgentId = "",
  knowledgeBaseId = "",
  organizationId: initialOrganizationId = "",
}: AgentTalkPlaygroundProps) {
  // State for input fields
  const [userMessage, setUserMessage] = useState("");
  const [threadId, setThreadId] = useState("");
  const [agentId, setAgentId] = useState(initialAgentId);
  const [organizationId, setOrganizationId] = useState(initialOrganizationId);
  const [knowledgeBases, setKnowledgeBases] = useState(knowledgeBaseId);

  // State for conversation
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentThreadId, setCurrentThreadId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isFetchingOrgId, setIsFetchingOrgId] = useState(false);
  const messagesEndRef = useRef(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [typingDots, setTypingDots] = useState("");

  // Fetch user's organization ID if not provided
  useEffect(() => {
    const fetchUserOrganizationId = async () => {
      // Skip if organization ID is already set or we're already fetching
      if (organizationId || isFetchingOrgId) return;

      setIsFetchingOrgId(true);
      try {
        const supabase = createClient();

        // Get current user
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          console.error("User not authenticated");
          return;
        }

        // Get user's organization ID
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("organization_id")
          .eq("id", user.id)
          .single();

        if (userError) {
          console.error("Error fetching user data:", userError);
          return;
        }

        if (userData?.organization_id) {
          setOrganizationId(userData.organization_id);
        }
      } catch (error) {
        console.error("Error fetching organization ID:", error);
      } finally {
        setIsFetchingOrgId(false);
      }
    };

    fetchUserOrganizationId();
  }, [organizationId, isFetchingOrgId]);

  // Function to talk to the agent
  const talkToAgent = async () => {
    if (!userMessage) {
      setError("Please enter a message");
      return;
    }

    if (!threadId && !organizationId) {
      setError("Either Thread ID or Organization ID is required");
      return;
    }

    if (organizationId && !knowledgeBaseId) {
      setError("Knowledge base is required when using Organization ID");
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
      const payload: any = {
        latest_user_message: currentMessage,
      };

      // Add optional fields if they exist
      if (threadId) payload.thread_id = threadId;
      if (agentId) payload.agent_id = agentId;
      if (organizationId) payload.organization_id = organizationId;
      if (knowledgeBaseId) {
        payload.knowledge_bases = [knowledgeBaseId];
      }

      // First, store the conversation in Supabase
      const supabase = createClient();
      let conversationId = "";

      if (organizationId) {
        try {
          let conversationData;

          // Check if a conversation with this thread_id already exists
          if (threadId) {
            const { data: existingConversation, error: fetchError } =
              await supabase
                .from("conversations")
                .select()
                .eq("thread_id", threadId)
                .eq("organization_id", organizationId)
                .order("created_at", { ascending: false })
                .limit(1)
                .single();

            if (!fetchError && existingConversation) {
              conversationData = existingConversation;
            }
          }

          // If no existing conversation found, create a new one
          if (!conversationData) {
            const { data: newConversation, error: conversationError } =
              await supabase
                .from("conversations")
                .insert({
                  thread_id: threadId || "new_thread",
                  status: "AI",
                  organization_id: organizationId,
                  agent_id: agentId
                })
                .select()
                .single();

            if (conversationError) throw conversationError;
            conversationData = newConversation;
          }

          if (conversationData) {
            conversationId = conversationData.id;

            // Store the user message
            await supabase.from("conversation_details").insert({
              conversation_id: conversationId,
              message: currentMessage,
              sender_type: "user",
            });
          }
        } catch (error) {
          console.error("Error storing conversation in Supabase:", error);
        }
      }

      // Call the external API
      const response = await fetch(`/api/agent/graph`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.message ||
            `Error: ${response.status} ${response.statusText}`,
        );
      }

      const data: AgentTalkResponse = await response.json();
      // Update messages with the AI response while preserving the user message
      setMessages(prev => {
        // Find all messages except the last AI response (if any)
        const messagesWithoutLastAI = prev.filter((msg, idx) => 
          !(idx === prev.length - 1 && msg.role === "ai")
        );
        // Add the new AI response
        return [...messagesWithoutLastAI, data.messages[data.messages.length - 1]];
      });
      setCurrentThreadId(data.thread_id);

      // Update thread ID field with the new thread ID if it was empty
      if (!threadId) {
        setThreadId(data.thread_id);

        // Update the thread_id in the conversation record if we created one
        if (conversationId && organizationId) {
          await supabase
            .from("conversations")
            .update({ thread_id: data.thread_id })
            .eq("id", conversationId);
        }
      }

      // Store the AI response in Supabase if we have a conversation ID
      if (conversationId && data.messages.length > 0) {
        try {
          // Get the last message (AI response)
          const aiMessage = data.messages[data.messages.length - 1];
          if (aiMessage.role === "ai") {
            await supabase.from("conversation_details").insert({
              conversation_id: conversationId,
              message: aiMessage.content,
              sender_type: "ai",
            });
          }
        } catch (error) {
          console.error("Error storing AI response in Supabase:", error);
        }
      }
    } catch (err: any) {
      setError(err.message || "Failed to communicate with agent");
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
    setThreadId("");
    setCurrentThreadId("");
    setError("");
  };

  // Update fields when props change
  useEffect(() => {
    if (initialAgentId) {
      setAgentId(initialAgentId);
    }
    if (knowledgeBaseId) {
      setKnowledgeBases(knowledgeBaseId);
      console.log("Knowledge base ID updated:", knowledgeBaseId); // Debug log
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

  return (
    <div className="flex flex-col h-[600px] border rounded-lg overflow-hidden mx-auto bg-background shadow-lg max-w-3xl">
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
                className="text-zinc-400 hover:text-primary hover:bg-transparent flex items-center gap-2"
              >
                <Code className="h-4 w-4" />
                <span className="text-xs">Export Widget</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-3" align="end">
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Add this code to your website:
                </p>
                <pre className="text-xs font-mono bg-zinc-950 text-zinc-100 p-2 rounded-md overflow-x-auto">
{`<script 
  src="${window.location.origin}/api/chatbot/widget.js"
  data-agent-id="${agentId}"
  data-knowledge-base-id="${knowledgeBaseId}"
  data-organization-id="${organizationId}"
  data-title="Chat Support"
  data-primary-color="#2563eb"
  data-secondary-color="#f3f4f6"
  data-position="bottom-right"
  async
></script>`}
                </pre>
                <Button 
                  variant="secondary" 
                  size="sm" 
                  className="w-full text-xs"
                  onClick={() => {
                    const embedCode = `<script 
  src="${window.location.origin}/api/chatbot/widget.js"
  data-agent-id="${agentId}"
  data-knowledge-base-id="${knowledgeBaseId}"
  data-organization-id="${organizationId}"
  data-title="Chat Support"
  data-primary-color="#2563eb"
  data-secondary-color="#f3f4f6"
  data-position="bottom-right"
  async
></script>`;
                    navigator.clipboard.writeText(embedCode);
                  }}
                >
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
      <div className="flex-1 p-4 space-y-4 overflow-y-auto bg-gradient-to-b from-zinc-50/50 to-white dark:from-zinc-900/50 dark:to-background">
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
                  message.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[80%] p-3 rounded-2xl relative group transition-all duration-200",
                    message.role === "user"
                      ? "bg-primary text-primary-foreground rounded-br-none"
                      : "bg-muted rounded-bl-none shadow-sm"
                  )}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className={cn(
                      "w-6 h-6 rounded-full flex items-center justify-center text-xs",
                      message.role === "user" 
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-background/20 text-foreground"
                    )}>
                      {message.role === "user" ? "U" : "AI"}
                    </div>
                    <span className="text-xs font-medium">
                      {message.role === "user" ? "You" : "Agent"}
                    </span>
                    <span className="text-xs opacity-70">
                      {format(new Date(), "h:mm a")}
                    </span>
                  </div>
                  <div className="text-sm whitespace-pre-wrap leading-relaxed">
                    {message.role === "user" ? (
                      message.content
                    ) : (
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            h1: ({ children, ...props }: MarkdownComponentProps) => (
                              <h1 className="text-2xl font-bold mb-4 mt-6 text-primary" {...props}>{children}</h1>
                            ),
                            h2: ({ children, ...props }: MarkdownComponentProps) => (
                              <h2 className="text-xl font-bold mb-3 mt-5 text-primary/90" {...props}>{children}</h2>
                            ),
                            h3: ({ children, ...props }: MarkdownComponentProps) => (
                              <h3 className="text-lg font-bold mb-3 mt-4 text-primary/80" {...props}>{children}</h3>
                            ),
                            h4: ({ children, ...props }: MarkdownComponentProps) => (
                              <h4 className="text-base font-bold mb-2 mt-4" {...props}>{children}</h4>
                            ),
                            h5: ({ children, ...props }: MarkdownComponentProps) => (
                              <h5 className="text-sm font-bold mb-2 mt-3" {...props}>{children}</h5>
                            ),
                            h6: ({ children, ...props }: MarkdownComponentProps) => (
                              <h6 className="text-xs font-bold mb-2 mt-3" {...props}>{children}</h6>
                            ),
                            p: ({ children, ...props }: MarkdownComponentProps) => (
                              <p className="text-sm leading-relaxed mb-4" {...props}>{children}</p>
                            ),
                            ul: ({ children, ...props }: MarkdownComponentProps) => (
                              <ul className="list-disc pl-6 mb-4 space-y-2" {...props}>{children}</ul>
                            ),
                            ol: ({ children, ...props }: MarkdownComponentProps) => (
                              <ol className="list-decimal pl-6 mb-4 space-y-2" {...props}>{children}</ol>
                            ),
                            li: ({ children, ...props }: MarkdownComponentProps) => (
                              <li className="mb-1" {...props}>{children}</li>
                            ),
                            blockquote: ({ children, ...props }: MarkdownComponentProps) => (
                              <div className="pl-4 border-l-4 border-primary/20 my-4">
                                <blockquote className="text-sm italic text-muted-foreground" {...props}>
                                  {children}
                                </blockquote>
                              </div>
                            ),
                            code: ({ node, inline, className, children, ...props }: CodeComponentProps) => {
                              const match = /language-(\w+)/.exec(className || '');
                              // Special handling for markdown code blocks
                              if (!inline && match && match[1] === 'markdown') {
                                return (
                                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {String(children).replace(/\n$/, '')}
                                  </ReactMarkdown>
                                );
                              }
                              // Regular code block handling
                              if (!inline && match) {
                                return (
                                  <div className="relative my-4 rounded-lg overflow-hidden bg-zinc-950">
                                    <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 w-6 p-0 hover:bg-zinc-700"
                                        onClick={() => navigator.clipboard.writeText(String(children))}
                                      >
                                        <Copy className="h-3 w-3" />
                                      </Button>
                                    </div>
                                    <SyntaxHighlighter
                                      language={match[1]}
                                      style={vscDarkPlus}
                                      customStyle={{
                                        margin: 0,
                                        padding: '1rem',
                                        fontSize: '0.875rem',
                                        lineHeight: '1.5',
                                        background: 'transparent'
                                      }}
                                    >
                                      {String(children).replace(/\n$/, '')}
                                    </SyntaxHighlighter>
                                  </div>
                                );
                              }
                              // Inline code handling
                              return (
                                <code className="bg-muted px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
                                  {children}
                                </code>
                              );
                            },
                            a: ({ children, href, ...props }: MarkdownComponentProps & { href?: string }) => (
                              <a href={href} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer" {...props}>{children}</a>
                            ),
                            table: ({ children, ...props }: MarkdownComponentProps) => (
                              <div className="overflow-x-auto">
                                <table className="w-full border-collapse mb-4" {...props}>{children}</table>
                              </div>
                            ),
                            th: ({ children, ...props }: MarkdownComponentProps) => (
                              <th className="border border-border p-2 bg-muted font-semibold" {...props}>{children}</th>
                            ),
                            td: ({ children, ...props }: MarkdownComponentProps) => (
                              <td className="border border-border p-2" {...props}>{children}</td>
                            ),
                            hr: () => <hr className="my-4 border-border" />,
                            img: ({ src, alt, ...props }: MarkdownComponentProps & { src?: string, alt?: string }) => (
                              <img src={src} alt={alt} className="rounded-lg max-w-full h-auto" {...props} />
                            ),
                            strong: ({ children, ...props }: MarkdownComponentProps) => (
                              <strong className="font-bold" {...props}>{children}</strong>
                            ),
                            em: ({ children, ...props }: MarkdownComponentProps) => (
                              <em className="italic" {...props}>{children}</em>
                            ),
                          }}
                        >
                          {message.content.replace(/```markdown\n([\s\S]*?)```/g, '$1')}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="max-w-[80%] p-3 rounded-2xl bg-muted rounded-bl-none shadow-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-background/20 flex items-center justify-center text-xs">
                      AI
                    </div>
                    <span className="text-xs font-medium">Agent</span>
                    <div className="flex items-center gap-1">
                      <span className="text-xs opacity-70">typing</span>
                      <span className="w-6 text-xs opacity-70">{typingDots}</span>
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
        <div className="flex gap-2">
          <Textarea
            value={userMessage}
            onChange={(e) => setUserMessage(e.target.value)}
            placeholder="Type your message..."
            className="min-h-[60px] resize-none focus-visible:ring-primary transition-all duration-200 bg-background"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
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
              isLoading && "animate-pulse",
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
