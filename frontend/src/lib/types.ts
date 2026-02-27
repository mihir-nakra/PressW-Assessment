import type { CookwareEvent, ReferenceItem, DebugEvent } from "./schemas";

export type CookwareResult = CookwareEvent;
export type SearchReference = ReferenceItem;
export type DebugEntry = DebugEvent;

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  cookwareResult?: CookwareResult;
  references?: SearchReference[];
  debugLog?: DebugEntry[];
  isError?: boolean;
}
