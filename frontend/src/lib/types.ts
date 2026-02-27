export interface CookwareResult {
  exact_match: string[];
  substitutable: { item: string; note: string }[];
  missing: string[];
}

export interface SearchReference {
  url: string;
  title: string;
}

export interface DebugEntry {
  node: string;
  step: string;
  timestamp: number;
  decision?: string;
  message?: string;
  output?: Record<string, unknown>;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  cookwareResult?: CookwareResult;
  references?: SearchReference[];
  debugLog?: DebugEntry[];
  isError?: boolean;
}
