import { IndianRupee, Package, Receipt, ShoppingBag, TrendingUp } from "lucide-react";
import type { SummaryResponse } from "../types/analytics";
import { formatINR, formatINRCompact, formatNumber } from "../utils/format";

interface KpiCardsProps {
  data?: SummaryResponse;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function KpiCards({ data, isLoading, isError, onRetry }: KpiCardsProps) {
  if (isError) {
    return (
      <div className="surface-card flex items-center justify-between p-4 text-sm text-red-600 dark:text-red-400">
        <span>Failed to load summary KPIs.</span>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-current px-3 py-1 font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  const cards = data
    ? [
        {
          label: "Total Revenue",
          value: formatINRCompact(data.total_revenue),
          sub: formatINR(data.total_revenue),
          icon: IndianRupee,
        },
        {
          label: "Total Orders",
          value: formatNumber(data.total_orders),
          sub: data.top_outlet ? `Top: ${data.top_outlet}` : "Distinct BillNo",
          icon: ShoppingBag,
        },
        {
          label: "Avg Order Value",
          value: formatINR(Math.round(data.avg_order_value)),
          sub: "Revenue / Orders",
          icon: TrendingUp,
        },
        {
          label: "Avg Items / Order",
          value: data.avg_items_per_order.toFixed(2),
          sub: `${formatNumber(data.total_units)} units sold`,
          icon: Package,
        },
        {
          label: "Total Line Items",
          value: formatNumber(data.total_records),
          sub: "POS transaction rows",
          icon: Receipt,
        },
      ]
    : [];

  return (
    <section aria-label="Key Performance Indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {isLoading && !data
        ? Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="surface-card animate-pulse p-4">
              <div className="h-4 w-24 rounded bg-[var(--bg-subtle)]" />
              <div className="mt-3 h-7 w-28 rounded bg-[var(--bg-subtle)]" />
              <div className="mt-2 h-3 w-20 rounded bg-[var(--bg-subtle)]" />
            </div>
          ))
        : cards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="surface-card p-4">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                  <span>{card.label}</span>
                  <Icon className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                  {card.value}
                </div>
                <div className="mt-1 truncate text-xs text-[var(--text-secondary)]" title={card.sub}>
                  {card.sub}
                </div>
              </div>
            );
          })}
    </section>
  );
}
