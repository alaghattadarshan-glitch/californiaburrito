import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Suspense, lazy } from "react";
import { api } from "./api/client";
import { DarkModeToggle } from "./components/DarkModeToggle";
import { FilterBar } from "./components/FilterBar";
import { InsightsPanel } from "./components/InsightsPanel";
import { KpiCards } from "./components/KpiCards";
import { RecordsTable } from "./components/RecordsTable";
import { useDebounce } from "./hooks/useDebounce";
import { useFilters } from "./hooks/useFilters";

const ChartsGrid = lazy(() => import("./components/ChartsGrid"));

function BurgerLogoMark() {
  return (
    <svg
      viewBox="0 0 32 32"
      className="h-6 w-6"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 13C6 8.5 10.5 6 16 6C21.5 6 26 8.5 26 13H6Z"
        fill="var(--accent)"
      />
      <path
        d="M5 15.5C7 14 9 17 11 15.5C13 14 15 17 17 15.5C19 14 21 17 23 15.5C24.5 14.5 26 15.5 27 15.5"
        stroke="var(--secondary)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <rect x="5" y="18.5" width="22" height="3.5" rx="1.75" fill="var(--primary)" />
      <path d="M6 24H26C26 26 24.2 27.5 22 27.5H10C7.8 27.5 6 26 6 24Z" fill="var(--accent)" />
    </svg>
  );
}

function ChartsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="surface-card skeleton-warm h-80 lg:col-span-2" />
      <div className="surface-card skeleton-warm h-80" />
      <div className="surface-card skeleton-warm h-80" />
    </div>
  );
}

export default function App() {
  const { filters, setFilters, resetFilters, hasActiveFilters } = useFilters();
  const debouncedFilters = useDebounce(filters, 180);

  const metaQ = useQuery({
    queryKey: ["meta"],
    queryFn: api.meta,
    staleTime: Infinity,
  });

  const summaryQ = useQuery({
    queryKey: ["summary", debouncedFilters],
    queryFn: () => api.summary(debouncedFilters),
    placeholderData: keepPreviousData,
  });

  const insightsQ = useQuery({
    queryKey: ["insights", debouncedFilters],
    queryFn: () => api.insights(debouncedFilters),
    placeholderData: keepPreviousData,
  });

  const dateRangeLabel = metaQ.data
    ? `${filters.start_date || metaQ.data.min_date} to ${filters.end_date || metaQ.data.max_date}`
    : "Loading date range...";

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <header
        style={{ background: "var(--header-bg)" }}
        className="border-b border-[var(--border-color)]"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-xs">
              <BurgerLogoMark />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <h1 className="font-display text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                  {metaQ.data?.brand ?? "Burger Town"}
                </h1>
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                  Sales Analytics
                </span>
              </div>
              <p className="tabular-nums text-xs text-[var(--text-muted)]">
                Dataset range: {dateRangeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={api.exportCsvUrl(debouncedFilters)}
              download="burger-town-sales.csv"
              className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--on-primary)] shadow-xs transition hover:bg-[var(--primary-hover)] sm:text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </a>
            <DarkModeToggle />
          </div>
        </div>
      </header>

      <FilterBar
        meta={metaQ.data}
        filters={filters}
        setFilters={setFilters}
        resetFilters={resetFilters}
        hasActiveFilters={hasActiveFilters}
      />

      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6">
        <KpiCards
          data={summaryQ.data}
          isLoading={summaryQ.isLoading}
          isError={summaryQ.isError}
          onRetry={() => summaryQ.refetch()}
        />

        <Suspense fallback={<ChartsSkeleton />}>
          <ChartsGrid filters={debouncedFilters} />
        </Suspense>

        <InsightsPanel
          insights={insightsQ.data?.insights}
          isLoading={insightsQ.isLoading}
          isError={insightsQ.isError}
          onRetry={() => insightsQ.refetch()}
        />

        <RecordsTable filters={debouncedFilters} />
      </main>
    </div>
  );
}
