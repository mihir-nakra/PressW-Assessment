import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChatMessage, CookwareResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface MessageBubbleProps {
  message: ChatMessage;
  cookwareResult?: CookwareResult;
}

function CookwareInfo({ result }: { result: CookwareResult }) {
  const hasMissing = result.missing.length > 0;
  const hasSubs = result.substitutable.length > 0;
  if (!hasMissing && !hasSubs) return null;

  return (
    <div className="mb-2 rounded-md border p-3 text-xs">
      {hasMissing && (
        <div className="flex items-start gap-2 text-amber-700 dark:text-amber-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <span className="font-medium">Missing cookware:</span>{" "}
            {result.missing.join(", ")}
          </div>
        </div>
      )}
      {hasSubs && (
        <div className={cn("flex items-start gap-2 text-blue-700 dark:text-blue-400", hasMissing && "mt-1.5")}>
          <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            {result.substitutable.map((s, i) => (
              <div key={i}>
                <span className="font-medium">{s.item}:</span> {s.note}
              </div>
            ))}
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
        {!isUser && cookwareResult && <CookwareInfo result={cookwareResult} />}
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
        </div>
      </div>
    </div>
  );
}
