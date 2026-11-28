import { Lightbulb } from "lucide-react";

interface InsightsPanelProps {
  insights?: string[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function InsightsPanel({ insights, isLoading, isError, onRetry }: InsightsPanelProps) {
  return (
    <section
      aria-labelledby="insights-heading"
      style={{
        backgroundColor: "var(--insight-bg)",
        borderColor: "var(--insight-border)",
      }}
      className="animate-enter rounded-[15px] border p-5 shadow-[var(--shadow-warm)]"
    >
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--bg-page)]">
          <Lightbulb className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="insights-heading" className="font-display text-base font-bold text-[var(--text-primary)]">
            Kitchen &amp; Sales Insights
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Rule-based highlights computed from the active filter selection
          </p>
        </div>
      </div>

      {isError ? (
        <div className="flex items-center justify-between text-sm text-[var(--primary)]">
          <span>Could not load insights right now.</span>
          <button
            type="button"
            onClick={onRetry}
            className="focus-ring rounded-full border border-current px-3 py-1 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      ) : isLoading && !insights ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="skeleton-warm h-11 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(insights ?? []).map((sentence, idx) => (
            <li
              key={idx}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]"
            >
              {sentence}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
