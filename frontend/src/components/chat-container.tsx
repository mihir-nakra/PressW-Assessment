"use client";

import { useEffect, useRef, useState } from "react";
import { ChatMessage, CookwareResult } from "@/lib/types";
import { fetchCookware, streamChat } from "@/lib/api";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageBubble } from "@/components/message-bubble";
import { ChatInput } from "@/components/chat-input";
import { ChefHat, UtensilsCrossed, AlertTriangle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMemo } from "react";

function LoadingDots() {
  return (
    <div className="flex justify-start">
      <div className="rounded-lg bg-muted px-4 py-3">
        <div className="flex gap-1">
          <span className="h-2 w-2 animate-pulse rounded-full bg-muted-foreground/50" style={{ animationDelay: "0ms" }} />
          <span className="h-2 w-2 animate-pulse rounded-full bg-muted-foreground/50" style={{ animationDelay: "150ms" }} />
          <span className="h-2 w-2 animate-pulse rounded-full bg-muted-foreground/50" style={{ animationDelay: "300ms" }} />
        </div>
      </div>
    </div>
  );
}

export function ChatContainer() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [searchEnabled, setSearchEnabled] = useState(false);
  const [cookware, setCookware] = useState<string[]>([]);
  const cookwareResultRef = useRef<CookwareResult | undefined>(undefined);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Derive needed cookware from the most recent assistant message
  const latestCookwareResult = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant" && messages[i].cookwareResult) {
        return messages[i].cookwareResult;
      }
    }
    return undefined;
  }, [messages]);

  const neededItems = useMemo(() => {
    if (!latestCookwareResult) return new Set<string>();
    const items = new Set<string>();
    for (const name of latestCookwareResult.exact_match) items.add(name.toLowerCase());
    for (const s of latestCookwareResult.substitutable) items.add(s.item.toLowerCase());
    return items;
  }, [latestCookwareResult]);

  useEffect(() => {
    fetchCookware()
      .then(setCookware)
      .catch(() => {});
  }, []);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSend = async (message: string) => {
    const userMessage: ChatMessage = { role: "user", content: message };
    const history = [...messages];
    setMessages((prev) => [...prev, userMessage]);
    setIsStreaming(true);
    setHasContent(false);
    cookwareResultRef.current = undefined;

    // Add empty assistant message that we'll stream into
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    await streamChat(message, history, {
      searchEnabled,
      onToken: (token) => {
        setHasContent(true);
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            ...last,
            content: last.content + token,
            cookwareResult: cookwareResultRef.current,
          };
          return updated;
        });
        scrollToBottom();
      },
      onCookware: (data) => {
        cookwareResultRef.current = data;
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            ...last,
            cookwareResult: data,
          };
          return updated;
        });
      },
      onToolCall: (data) => {
        setHasContent(true);
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            ...last,
            content: last.content + `\n\n*Searching the web for: "${data.query}"...*\n\n`,
          };
          return updated;
        });
        scrollToBottom();
      },
      onDone: () => {
        setIsStreaming(false);
        scrollToBottom();
      },
      onError: (error) => {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content: `Error: ${error}`,
            isError: true,
          };
          return updated;
        });
        setIsStreaming(false);
      },
    });
  };

  return (
    <div className="flex h-screen">
      {/* Main chat area */}
      <div className="flex flex-1 flex-col">
        <header className="flex items-center gap-2 border-b px-4 py-3">
          <ChefHat className="h-5 w-5" />
          <h1 className="text-lg font-semibold">Cooking Q&A</h1>
        </header>

        <ScrollArea className="flex-1 p-4">
          <div className="mx-auto flex max-w-2xl flex-col gap-3">
            {messages.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-12 text-center text-muted-foreground">
                <ChefHat className="h-10 w-10 opacity-30" />
                <p>Ask me anything about cooking, recipes, or kitchen tips!</p>
                <div className="flex flex-wrap justify-center gap-2 text-xs">
                  {["How do I make scrambled eggs?", "What's a good pasta sauce?", "How to sear a steak?"].map((q) => (
                    <button
                      key={q}
                      onClick={() => handleSend(q)}
                      className="rounded-full border px-3 py-1.5 transition-colors hover:bg-muted"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <MessageBubble
                key={i}
                message={msg}
                cookwareResult={msg.cookwareResult}
              />
            ))}
            {isStreaming && !hasContent && <LoadingDots />}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>

        <div className="border-t p-4">
          <div className="mx-auto max-w-2xl">
            <ChatInput
              onSend={handleSend}
              disabled={isStreaming}
              searchEnabled={searchEnabled}
              onToggleSearch={() => setSearchEnabled((prev) => !prev)}
            />
          </div>
        </div>
      </div>

      {/* Cookware sidebar — always visible */}
      {cookware.length > 0 && (
        <aside className="flex w-56 flex-col border-l bg-muted/30">
          <div className="flex items-center gap-2 border-b px-4 py-3">
            <UtensilsCrossed className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Your Cookware</span>
          </div>
          <ScrollArea className="flex-1 p-3">
            <ul className="space-y-1">
              {cookware.map((item) => {
                const isNeeded = neededItems.has(item.toLowerCase());
                return (
                  <li
                    key={item}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                      isNeeded
                        ? "bg-green-100 font-medium text-green-800 dark:bg-green-950 dark:text-green-300"
                        : "text-muted-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        isNeeded ? "bg-green-500" : "bg-muted-foreground/30"
                      )}
                    />
                    {item}
                  </li>
                );
              })}
            </ul>

            {latestCookwareResult && latestCookwareResult.missing.length > 0 && (
              <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-2.5 dark:border-amber-800 dark:bg-amber-950">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Missing
                </div>
                <ul className="space-y-0.5 text-xs text-amber-700 dark:text-amber-400">
                  {latestCookwareResult.missing.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            )}

            {latestCookwareResult && latestCookwareResult.substitutable.length > 0 && (
              <div className="mt-3 rounded-md border border-blue-200 bg-blue-50 p-2.5 dark:border-blue-800 dark:bg-blue-950">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-blue-800 dark:text-blue-300">
                  <RefreshCw className="h-3.5 w-3.5" />
                  Substitutions
                </div>
                <ul className="space-y-1 text-xs text-blue-700 dark:text-blue-400">
                  {latestCookwareResult.substitutable.map((s, i) => (
                    <li key={i}>
                      <span className="font-medium">{s.item}:</span> {s.note}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </ScrollArea>
        </aside>
      )}
    </div>
  );
}
