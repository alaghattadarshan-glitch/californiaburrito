import { IndianRupee, Package, Receipt, ShoppingBag, TrendingUp } from "lucide-react";
import { CHART_PALETTE } from "../theme/colors";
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
      <div className="surface-card flex items-center justify-between border-l-4 border-l-[var(--primary)] p-4 text-sm text-[var(--primary)]">
        <span>Couldn&apos;t load summary KPIs right now.</span>
        <button
          type="button"
          onClick={onRetry}
          className="focus-ring rounded-full border border-current px-3.5 py-1 font-semibold"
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
          accent: CHART_PALETTE[0],
        },
        {
          label: "Total Orders",
          value: formatNumber(data.total_orders),
          sub: data.top_outlet ? `Top: ${data.top_outlet}` : "Distinct BillNo",
          icon: ShoppingBag,
          accent: CHART_PALETTE[1],
        },
        {
          label: "Avg Order Value",
          value: formatINR(Math.round(data.avg_order_value)),
          sub: "Revenue / Orders",
          icon: TrendingUp,
          accent: CHART_PALETTE[2],
        },
        {
          label: "Avg Items / Order",
          value: data.avg_items_per_order.toFixed(2),
          sub: `${formatNumber(data.total_units)} units sold`,
          icon: Package,
          accent: CHART_PALETTE[3],
        },
        {
          label: "Total Line Items",
          value: formatNumber(data.total_records),
          sub: "POS transaction rows",
          icon: Receipt,
          accent: CHART_PALETTE[4],
        },
      ]
    : [];

  return (
    <section
      aria-label="Key Performance Indicators"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      {isLoading && !data
        ? Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="surface-card p-4">
              <div className="skeleton-warm h-3.5 w-24 rounded" />
              <div className="skeleton-warm mt-3 h-8 w-28 rounded" />
              <div className="skeleton-warm mt-2 h-3 w-20 rounded" />
            </div>
          ))
        : cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                style={{ borderTopColor: card.accent, borderTopWidth: "3px" }}
                className="surface-card animate-enter p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {card.label}
                  </span>
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--bg-surface-alt)]"
                    style={{ color: card.accent }}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <div className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[1.65rem]">
                  {card.value}
                </div>
                <div
                  className="tabular-nums mt-1 truncate text-xs text-[var(--text-muted)]"
                  title={card.sub}
                >
                  {card.sub}
                </div>
              </div>
            );
          })}
    </section>
  );
}
