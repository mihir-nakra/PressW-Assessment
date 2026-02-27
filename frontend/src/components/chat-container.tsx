"use client";

import { useRef, useState } from "react";
import { ChatMessage } from "@/lib/types";
import { streamChat } from "@/lib/api";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageBubble } from "@/components/message-bubble";
import { ChatInput } from "@/components/chat-input";

export function ChatContainer() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [searchEnabled, setSearchEnabled] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSend = async (message: string) => {
    const userMessage: ChatMessage = { role: "user", content: message };
    const history = [...messages];
    setMessages((prev) => [...prev, userMessage]);
    setIsStreaming(true);

    // Add empty assistant message that we'll stream into
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    await streamChat(message, history, {
      searchEnabled,
      onToken: (token) => {
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            ...last,
            content: last.content + token,
          };
          return updated;
        });
        scrollToBottom();
      },
      onToolCall: (data) => {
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
          };
          return updated;
        });
        setIsStreaming(false);
      },
    });
  };

  return (
    <div className="flex h-screen flex-col">
      <header className="border-b px-4 py-3">
        <h1 className="text-lg font-semibold">Cooking Q&A</h1>
      </header>

      <ScrollArea className="flex-1 p-4">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          {messages.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">
              Ask me anything about cooking, recipes, or kitchen tips!
            </p>
          )}
          {messages.map((msg, i) => (
            <MessageBubble key={i} message={msg} />
          ))}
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
  );
}
