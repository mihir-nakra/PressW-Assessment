import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChatMessage, CookwareResult, DebugEntry, SearchReference } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertTriangle, RefreshCw, ExternalLink, Bug, ChevronDown, ChevronRight } from "lucide-react";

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
                {s.required} → {s.substitute} — {s.note}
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

function References({ refs }: { refs: SearchReference[] }) {
  return (
    <div className="mt-3 rounded-md border bg-background/50 p-3 text-xs">
      <p className="mb-2 font-semibold text-foreground">References</p>
      <ul className="space-y-1.5">
        {refs.map((ref, i) => (
          <li key={i}>
            <a
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-blue-600 hover:underline dark:text-blue-400"
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span className="line-clamp-1">{ref.title || ref.url}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

const STEP_COLORS: Record<string, string> = {
  enter: "text-purple-600 dark:text-purple-400",
  decision: "text-blue-600 dark:text-blue-400",
  result: "text-green-600 dark:text-green-400",
  complete: "text-gray-600 dark:text-gray-400",
};

function DebugPanel({ entries }: { entries: DebugEntry[] }) {
  const [expanded, setExpanded] = useState(false);
  const [expandedEntries, setExpandedEntries] = useState<Set<number>>(new Set());

  const toggleEntry = (i: number) => {
    setExpandedEntries((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  return (
    <div className="mt-3 rounded-md border border-purple-200 bg-purple-50/50 dark:border-purple-800 dark:bg-purple-950/30 text-xs">
      <button
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center gap-1.5 p-2 font-semibold text-purple-700 dark:text-purple-300 hover:bg-purple-100/50 dark:hover:bg-purple-900/30 rounded-md transition-colors"
      >
        <Bug className="h-3.5 w-3.5" />
        Debug Log ({entries.length} events)
        {expanded ? <ChevronDown className="ml-auto h-3.5 w-3.5" /> : <ChevronRight className="ml-auto h-3.5 w-3.5" />}
      </button>
      {expanded && (
        <div className="border-t border-purple-200 dark:border-purple-800 p-2 space-y-1">
          {entries.map((entry, i) => (
            <div key={i} className="rounded border border-purple-100 dark:border-purple-900 bg-white/50 dark:bg-black/20">
              <button
                onClick={() => toggleEntry(i)}
                className="flex w-full items-center gap-2 px-2 py-1 text-left hover:bg-purple-50 dark:hover:bg-purple-950/50 rounded transition-colors"
              >
                {expandedEntries.has(i) ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
                <span className="font-mono font-medium text-purple-800 dark:text-purple-200">{entry.node}</span>
                <span className={cn("font-mono", STEP_COLORS[entry.step] || "text-gray-500")}>[{entry.step}]</span>
                <span className="ml-auto text-[10px] text-muted-foreground/60 font-mono tabular-nums">
                  {new Date(entry.timestamp * 1000).toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3 } as Intl.DateTimeFormatOptions)}
                </span>
              </button>
              {expandedEntries.has(i) && (
                <div className="px-2 pb-2 pt-1 border-t border-purple-100 dark:border-purple-900">
                  {(entry.decision || entry.message) && (
                    <p className="text-foreground/80">{entry.decision || entry.message}</p>
                  )}
                  {entry.output && (
                    <pre className="mt-1 overflow-x-auto rounded bg-black/5 dark:bg-white/5 p-1.5 font-mono text-[10px] text-foreground/70">
                      {JSON.stringify(entry.output, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          ))}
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
          {!isUser && message.references && message.references.length > 0 && (
            <References refs={message.references} />
          )}
          {!isUser && message.debugLog && message.debugLog.length > 0 && (
            <DebugPanel entries={message.debugLog} />
          )}
        </div>
      </div>
    </div>
  );
}
