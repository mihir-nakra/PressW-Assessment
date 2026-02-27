"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bug, Search, Send } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  searchEnabled: boolean;
  onToggleSearch: () => void;
  debugEnabled: boolean;
  onToggleDebug: () => void;
}

export function ChatInput({ onSend, disabled, searchEnabled, onToggleSearch, debugEnabled, onToggleDebug }: ChatInputProps) {
  const [input, setInput] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setInput("");
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about cooking..."
          disabled={disabled}
          className="flex-1"
        />
        <Button type="submit" disabled={disabled || !input.trim()} size="icon">
          <Send className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleSearch}
          disabled={disabled}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            searchEnabled
              ? "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-300"
              : "border-muted text-muted-foreground hover:bg-muted/50"
          } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
        >
          <Search className="h-3.5 w-3.5" />
          Web Search {searchEnabled ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          onClick={onToggleDebug}
          disabled={disabled}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            debugEnabled
              ? "border-purple-300 bg-purple-50 text-purple-700 dark:border-purple-700 dark:bg-purple-950 dark:text-purple-300"
              : "border-muted text-muted-foreground hover:bg-muted/50"
          } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
        >
          <Bug className="h-3.5 w-3.5" />
          Debug {debugEnabled ? "ON" : "OFF"}
        </button>
      </div>
    </form>
  );
}
