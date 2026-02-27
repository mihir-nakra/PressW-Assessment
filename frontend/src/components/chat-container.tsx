"use client";

import { useEffect, useRef, useState } from "react";
import { ChatMessage, CookwareResult, DebugEntry, SearchReference } from "@/lib/types";
import { fetchCookware, streamChat } from "@/lib/api";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageBubble } from "@/components/message-bubble";
import { ChatInput } from "@/components/chat-input";
import { ChefHat, UtensilsCrossed } from "lucide-react";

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
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [cookware, setCookware] = useState<string[]>([]);
  const [showCookware, setShowCookware] = useState(false);
  const cookwareResultRef = useRef<CookwareResult | undefined>(undefined);
  const referencesRef = useRef<SearchReference[] | undefined>(undefined);
  const debugLogRef = useRef<DebugEntry[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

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
    referencesRef.current = undefined;
    debugLogRef.current = [];

    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    await streamChat(message, history, {
      searchEnabled,
      debug: debugEnabled,
      onToken: (token) => {
        setHasContent(true);
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            ...last,
            content: last.content + token,
            cookwareResult: cookwareResultRef.current,
            references: referencesRef.current,
            debugLog: debugLogRef.current.length > 0 ? [...debugLogRef.current] : undefined,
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
      onReferences: (refs) => {
        referencesRef.current = refs;
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            ...last,
            references: refs,
          };
          return updated;
        });
      },
      onDebug: (entry) => {
        debugLogRef.current = [...debugLogRef.current, entry];
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            ...last,
            debugLog: [...debugLogRef.current],
          };
          return updated;
        });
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
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <ChefHat className="h-5 w-5" />
          <h1 className="text-lg font-semibold">Cooking Q&A</h1>
        </div>
        {cookware.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setShowCookware((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              {cookware.length} items available
            </button>
            {showCookware && (
              <div className="absolute right-0 top-full z-10 mt-1 w-48 rounded-md border bg-popover p-3 text-sm shadow-md">
                <p className="mb-2 font-medium text-popover-foreground">Your Cookware</p>
                <ul className="space-y-1 text-muted-foreground">
                  {cookware.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </header>

      <ScrollArea className="flex-1 p-4">
        <div className="mx-auto flex max-w-4xl flex-col gap-3">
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

      <div className="border-t p-4 pb-12">
        <div className="mx-auto max-w-4xl">
          <ChatInput
            onSend={handleSend}
            disabled={isStreaming}
            searchEnabled={searchEnabled}
            onToggleSearch={() => setSearchEnabled((prev) => !prev)}
            debugEnabled={debugEnabled}
            onToggleDebug={() => setDebugEnabled((prev) => !prev)}
          />
        </div>
      </div>
    </div>
  );
}
