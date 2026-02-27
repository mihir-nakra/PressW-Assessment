import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChatMessage, CookwareResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertTriangle, RefreshCw } from "lucide-react";

interface MessageBubbleProps {
  message: ChatMessage;
  cookwareResult?: CookwareResult;
}

function CookwareNeeds({ result }: { result: CookwareResult }) {
  const hasExact = result.exact_match.length > 0;
  const hasSubs = result.substitutable.length > 0;
  const hasMissing = result.missing.length > 0;
  if (!hasExact && !hasSubs && !hasMissing) return null;

  return (
    <div className="mt-3 rounded-md border bg-background/50 p-3 text-xs">
      <p className="mb-2 font-semibold text-foreground">Cookware needed</p>

      {hasExact && (
        <div className="flex items-start gap-2 text-green-700 dark:text-green-400">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <span className="font-medium">You have:</span>{" "}
            {result.exact_match.join(", ")}
          </div>
        </div>
      )}

      {hasSubs && (
        <div className={cn("flex items-start gap-2 text-blue-700 dark:text-blue-400", hasExact && "mt-1.5")}>
          <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <span className="font-medium">Substitutions:</span>
            {result.substitutable.map((s, i) => (
              <div key={i} className="ml-1 mt-0.5">
                {s.item} — {s.note}
              </div>
            ))}
          </div>
        </div>
      )}

      {hasMissing && (
        <div className={cn("flex items-start gap-2 text-amber-700 dark:text-amber-400", (hasExact || hasSubs) && "mt-1.5")}>
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <span className="font-medium">Missing:</span>{" "}
            {result.missing.join(", ")}
          </div>
        </div>
      )}
    </div>
  );
}

export function MessageBubble({ message, cookwareResult }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const isError = message.isError;

  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div className="max-w-[80%]">
        <div
          className={cn(
            "rounded-lg px-4 py-2 text-sm",
            isUser
              ? "bg-primary text-primary-foreground"
              : isError
                ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                : "bg-muted text-muted-foreground"
          )}
        >
          {isUser ? (
            <span className="whitespace-pre-wrap">{message.content}</span>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-headings:my-2 prose-pre:my-2 prose-code:text-xs">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
          {!isUser && cookwareResult && <CookwareNeeds result={cookwareResult} />}
        </div>
      </div>
    </div>
  );
}
