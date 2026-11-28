import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, UtensilsCrossed } from "lucide-react";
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

function ChartsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="surface-card h-80 animate-pulse lg:col-span-2" />
      <div className="surface-card h-80 animate-pulse" />
      <div className="surface-card h-80 animate-pulse" />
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
      <header className="border-b border-[var(--border-color)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                {metaQ.data?.brand ?? "Burger Town"} – Sales Analytics
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Dataset range: {dateRangeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={api.exportCsvUrl(debouncedFilters)}
              download="burger-town-sales.csv"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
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
