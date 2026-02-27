export interface CookwareResult {
  exact_match: string[];
  substitutable: { item: string; note: string }[];
  missing: string[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  cookwareResult?: CookwareResult;
  isError?: boolean;
}
