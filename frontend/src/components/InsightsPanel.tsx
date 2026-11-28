import { Sparkles } from "lucide-react";

interface InsightsPanelProps {
  insights?: string[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function InsightsPanel({ insights, isLoading, isError, onRetry }: InsightsPanelProps) {
  return (
    <section aria-labelledby="insights-heading" className="surface-card p-5">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
        <h2 id="insights-heading" className="text-base font-semibold text-[var(--text-primary)]">
          Automated Insights
        </h2>
      </div>

      {isError ? (
        <div className="flex items-center justify-between text-sm text-red-600 dark:text-red-400">
          <span>Could not load insights.</span>
          <button
            type="button"
            onClick={onRetry}
            className="rounded border border-current px-2.5 py-1 text-xs font-medium"
          >
            Retry
          </button>
        </div>
      ) : isLoading && !insights ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-4 w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {(insights ?? []).map((sentence, idx) => (
            <li
              key={idx}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/60 px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
            >
              {sentence}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
