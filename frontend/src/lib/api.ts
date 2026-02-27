import { ChatMessage, CookwareResult, DebugEntry, SearchReference } from "./types";
import {
  CookwareEventSchema,
  CookwareListResponseSchema,
  DebugEventSchema,
  ErrorEventSchema,
  ReferencesEventSchema,
  TokenEventSchema,
  ToolCallEventSchema,
} from "./schemas";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function fetchCookware(): Promise<string[]> {
  const response = await fetch(`${API_URL}/api/cookware`);
  if (!response.ok) throw new Error(`HTTP error: ${response.status}`);
  const data = await response.json();
  const parsed = CookwareListResponseSchema.parse(data);
  return parsed.cookware;
}

export async function streamChat(
  message: string,
  conversationHistory: ChatMessage[],
  options: {
    searchEnabled?: boolean;
    debug?: boolean;
    onToken: (token: string) => void;
    onToolCall?: (data: { tool: string; query: string; result_count: number }) => void;
    onCookware?: (data: CookwareResult) => void;
    onReferences?: (refs: SearchReference[]) => void;
    onDebug?: (entry: DebugEntry) => void;
    onDone: () => void;
    onError: (error: string) => void;
  }
) {
  const response = await fetch(`${API_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      conversation_history: conversationHistory.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      search_enabled: options.searchEnabled ?? false,
      debug: options.debug ?? false,
    }),
  });

  if (!response.ok) {
    options.onError(`HTTP error: ${response.status}`);
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    options.onError("No response body");
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let currentEventType = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.startsWith("event: ")) {
        currentEventType = line.slice(7).trim();
        continue;
      }
      if (line.startsWith("data: ")) {
        const dataStr = line.slice(6);
        try {
          const raw = JSON.parse(dataStr);
          switch (currentEventType) {
            case "token": {
              const parsed = TokenEventSchema.parse(raw);
              options.onToken(parsed.token);
              break;
            }
            case "cookware": {
              if (options.onCookware) {
                const parsed = CookwareEventSchema.parse(raw);
                options.onCookware(parsed);
              }
              break;
            }
            case "tool_call": {
              if (options.onToolCall) {
                const parsed = ToolCallEventSchema.parse(raw);
                options.onToolCall(parsed);
              }
              break;
            }
            case "references": {
              if (options.onReferences) {
                const parsed = ReferencesEventSchema.parse(raw);
                options.onReferences(parsed.references);
              }
              break;
            }
            case "debug": {
              if (options.onDebug) {
                const parsed = DebugEventSchema.parse(raw);
                options.onDebug(parsed);
              }
              break;
            }
            case "error": {
              const parsed = ErrorEventSchema.parse(raw);
              options.onError(parsed.error);
              break;
            }
            case "done": {
              // done event — handled after the stream ends
              break;
            }
          }
        } catch {
          // ignore parse errors for non-JSON lines
        }
        currentEventType = "";
      }
    }
  }

  options.onDone();
}
