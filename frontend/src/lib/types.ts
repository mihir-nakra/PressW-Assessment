export interface CookwareResult {
  exact_match: string[];
  substitutable: { item: string; note: string }[];
  missing: string[];
}

export interface SearchReference {
  url: string;
  title: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  cookwareResult?: CookwareResult;
  references?: SearchReference[];
  isError?: boolean;
}
