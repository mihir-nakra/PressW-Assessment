import { ChatMessage } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function streamChat(
  message: string,
  conversationHistory: ChatMessage[],
  options: {
    searchEnabled?: boolean;
    onToken: (token: string) => void;
    onToolCall?: (data: { tool: string; query: string; result_count: number }) => void;
    onDone: () => void;
    onError: (error: string) => void;
  }
) {
  const response = await fetch(`${API_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      conversation_history: conversationHistory,
      search_enabled: options.searchEnabled ?? false,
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

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.startsWith("event: ")) {
        continue;
      }
      if (line.startsWith("data: ")) {
        const dataStr = line.slice(6);
        try {
          const data = JSON.parse(dataStr);
          if ("token" in data) {
            options.onToken(data.token);
          } else if ("tool" in data && options.onToolCall) {
            options.onToolCall(data);
          } else if ("error" in data) {
            options.onError(data.error);
          }
        } catch {
          // ignore parse errors for non-JSON lines
        }
      }
    }
  }

  options.onDone();
}
