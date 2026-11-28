import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../api/client";
import { CHART_PALETTE, getCategoryColor } from "../theme/colors";
import type { FilterState } from "../types/analytics";
import { formatINR, formatINRCompact, formatNumber } from "../utils/format";

interface ChartCardProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  onRetry: () => void;
  children: ReactNode;
}

function ChartCard({
  title,
  subtitle,
  action,
  isLoading,
  isError,
  isEmpty,
  onRetry,
  children,
}: ChartCardProps) {
  return (
    <div className="surface-card chart-card animate-enter flex flex-col p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>
          )}
        </div>
        {action}
      </div>

      <div className="h-72 w-full">
        {isError ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-surface-alt)]/40 text-sm text-[var(--primary)]">
            <span>Couldn&apos;t load this chart.</span>
            <button
              type="button"
              onClick={onRetry}
              className="focus-ring rounded-full border border-current px-3.5 py-1 text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : isLoading ? (
          <div className="skeleton-warm h-full w-full rounded-xl" />
        ) : isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-surface-alt)]/35 text-sm text-[var(--text-muted)]">
            <span className="font-medium text-[var(--text-primary)]">No data for these filters</span>
            <span className="text-xs">Try widening your date range or clearing a filter.</span>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

const TOOLTIP_STYLE = {
  backgroundColor: "var(--bg-surface)",
  borderColor: "var(--border-color)",
  borderRadius: "0.75rem",
  color: "var(--text-primary)",
  boxShadow: "var(--shadow-warm)",
};

export default function ChartsGrid({ filters }: { filters: FilterState }) {
  const [granularity, setGranularity] = useState<"day" | "week" | "month">("month");
  const [topMetric, setTopMetric] = useState<"revenue" | "quantity">("revenue");

  const trendQ = useQuery({
    queryKey: ["revenue-trend", filters, granularity],
    queryFn: () => api.revenueTrend(filters, granularity),
    placeholderData: keepPreviousData,
  });

  const outletQ = useQuery({
    queryKey: ["by-outlet", filters],
    queryFn: () => api.byOutlet(filters),
    placeholderData: keepPreviousData,
  });

  const groupQ = useQuery({
    queryKey: ["by-group", filters],
    queryFn: () => api.byGroup(filters),
    placeholderData: keepPreviousData,
  });

  const orderTypeQ = useQuery({
    queryKey: ["by-order-type", filters],
    queryFn: () => api.byOrderType(filters),
    placeholderData: keepPreviousData,
  });

  const settlementQ = useQuery({
    queryKey: ["by-settlement", filters],
    queryFn: () => api.bySettlement(filters),
    placeholderData: keepPreviousData,
  });

  const topItemsQ = useQuery({
    queryKey: ["top-items", filters, topMetric],
    queryFn: () => api.topItems(filters, topMetric, 10),
    placeholderData: keepPreviousData,
  });

  const hourlyQ = useQuery({
    queryKey: ["hourly", filters],
    queryFn: () => api.hourly(filters),
    placeholderData: keepPreviousData,
  });

  return (
    <section aria-label="Sales analytics charts" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* 1. Revenue Trend (full width on lg) */}
      <div className="lg:col-span-2">
        <ChartCard
          title="Revenue Trend"
          subtitle="Gross revenue over time (Jun 2025 & Jun 2026 are partial months)"
          isLoading={trendQ.isLoading && !trendQ.data}
          isError={trendQ.isError}
          isEmpty={(trendQ.data?.length ?? 0) === 0}
          onRetry={() => trendQ.refetch()}
          action={
            <div className="inline-flex rounded-full border border-[var(--border-color)] bg-[var(--bg-surface-alt)] p-0.5">
              {(["day", "week", "month"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`focus-ring rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                    granularity === g
                      ? "bg-[var(--primary)] text-[var(--on-primary)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendQ.data ?? []} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="btRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" />
              <XAxis dataKey="period" tick={{ fontSize: 12, fill: "var(--text-muted)" }} />
              <YAxis
                tickFormatter={(v) => formatINRCompact(Number(v))}
                tick={{ fontSize: 12, fill: "var(--text-muted)" }}
                width={76}
              />
              <Tooltip
                formatter={(val, name) =>
                  name === "revenue"
                    ? [formatINR(Number(val)), "Revenue"]
                    : [formatNumber(Number(val)), "Orders"]
                }
                contentStyle={TOOLTIP_STYLE}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="var(--primary)"
                strokeWidth={2.5}
                fill="url(#btRevGrad)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* 2. Revenue by Outlet */}
      <ChartCard
        title="Revenue by Outlet"
        subtitle="Total sales across 6 Bengaluru locations"
        isLoading={outletQ.isLoading && !outletQ.data}
        isError={outletQ.isError}
        isEmpty={(outletQ.data?.length ?? 0) === 0}
        onRetry={() => outletQ.refetch()}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={outletQ.data ?? []} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" />
            <XAxis dataKey="outlet" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
            <YAxis
              tickFormatter={(v) => formatINRCompact(Number(v))}
              tick={{ fontSize: 12, fill: "var(--text-muted)" }}
              width={72}
            />
            <Tooltip
              formatter={(val) => [formatINR(Number(val)), "Revenue"]}
              contentStyle={TOOLTIP_STYLE}
            />
            <Bar dataKey="revenue" radius={[8, 8, 0, 0]} isAnimationActive={false}>
              {(outletQ.data ?? []).map((entry, idx) => (
                <Cell key={entry.outlet} fill={getCategoryColor(entry.outlet, idx)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 3. Revenue by Menu Group */}
      <ChartCard
        title="Revenue by Menu Group"
        subtitle="Category contribution across the menu"
        isLoading={groupQ.isLoading && !groupQ.data}
        isError={groupQ.isError}
        isEmpty={(groupQ.data?.length ?? 0) === 0}
        onRetry={() => groupQ.refetch()}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={groupQ.data ?? []} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" />
            <XAxis dataKey="group" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
            <YAxis
              tickFormatter={(v) => formatINRCompact(Number(v))}
              tick={{ fontSize: 12, fill: "var(--text-muted)" }}
              width={72}
            />
            <Tooltip
              formatter={(val) => [formatINR(Number(val)), "Revenue"]}
              contentStyle={TOOLTIP_STYLE}
            />
            <Bar dataKey="revenue" radius={[8, 8, 0, 0]} isAnimationActive={false}>
              {(groupQ.data ?? []).map((entry, idx) => (
                <Cell key={entry.group} fill={getCategoryColor(entry.group, idx)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 4. Top 10 Items */}
      <ChartCard
        title="Top 10 Menu Items"
        subtitle={topMetric === "revenue" ? "Ranked by revenue" : "Ranked by units sold"}
        isLoading={topItemsQ.isLoading && !topItemsQ.data}
        isError={topItemsQ.isError}
        isEmpty={(topItemsQ.data?.length ?? 0) === 0}
        onRetry={() => topItemsQ.refetch()}
        action={
          <div className="inline-flex rounded-full border border-[var(--border-color)] bg-[var(--bg-surface-alt)] p-0.5">
            {(["revenue", "quantity"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTopMetric(m)}
                className={`focus-ring rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                  topMetric === m
                    ? "bg-[var(--primary)] text-[var(--on-primary)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={topItemsQ.data ?? []}
            margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" />
            <XAxis
              type="number"
              tickFormatter={(v) =>
                topMetric === "revenue" ? formatINRCompact(Number(v)) : formatNumber(Number(v))
              }
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            />
            <YAxis
              type="category"
              dataKey="item"
              width={136}
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            />
            <Tooltip
              formatter={(val) =>
                topMetric === "revenue"
                  ? [formatINR(Number(val)), "Revenue"]
                  : [formatNumber(Number(val)), "Units"]
              }
              contentStyle={TOOLTIP_STYLE}
            />
            <Bar
              dataKey={topMetric === "revenue" ? "revenue" : "units"}
              radius={[0, 8, 8, 0]}
              isAnimationActive={false}
            >
              {(topItemsQ.data ?? []).map((entry, idx) => (
                <Cell key={entry.item} fill={getCategoryColor(entry.group, idx)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 5. Orders by Hour */}
      <ChartCard
        title="Orders by Hour of Day"
        subtitle="Hourly order volume (00:00 – 23:00)"
        isLoading={hourlyQ.isLoading && !hourlyQ.data}
        isError={hourlyQ.isError}
        isEmpty={(hourlyQ.data?.length ?? 0) === 0}
        onRetry={() => hourlyQ.refetch()}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={hourlyQ.data ?? []} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-line)" />
            <XAxis
              dataKey="hour"
              tickFormatter={(h) => `${String(h).padStart(2, "0")}:00`}
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            />
            <YAxis tick={{ fontSize: 12, fill: "var(--text-muted)" }} width={56} />
            <Tooltip
              labelFormatter={(h) => `Hour ${String(h).padStart(2, "0")}:00`}
              formatter={(val) => [formatNumber(Number(val)), "Orders"]}
              contentStyle={TOOLTIP_STYLE}
            />
            <Line
              type="monotone"
              dataKey="orders"
              stroke={CHART_PALETTE[2]}
              strokeWidth={2.5}
              dot={{ r: 3, fill: CHART_PALETTE[2] }}
              activeDot={{ r: 5, fill: CHART_PALETTE[0] }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 6. Order Type Share */}
      <ChartCard
        title="Order Type Share"
        subtitle="Revenue split by Dine-In, Delivery, and Takeaway"
        isLoading={orderTypeQ.isLoading && !orderTypeQ.data}
        isError={orderTypeQ.isError}
        isEmpty={(orderTypeQ.data?.length ?? 0) === 0}
        onRetry={() => orderTypeQ.refetch()}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={orderTypeQ.data ?? []}
              dataKey="revenue"
              nameKey="order_type"
              innerRadius={56}
              outerRadius={90}
              paddingAngle={3}
              isAnimationActive={false}
            >
              {(orderTypeQ.data ?? []).map((entry, idx) => (
                <Cell key={entry.order_type} fill={getCategoryColor(entry.order_type, idx)} />
              ))}
            </Pie>
            <Tooltip
              formatter={(val) => [formatINR(Number(val)), "Revenue"]}
              contentStyle={TOOLTIP_STYLE}
            />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 7. Settlement Channel Breakdown */}
      <ChartCard
        title="Settlement Channels"
        subtitle="Payment mix across Cash/Card/Coupon & aggregators"
        isLoading={settlementQ.isLoading && !settlementQ.data}
        isError={settlementQ.isError}
        isEmpty={(settlementQ.data?.length ?? 0) === 0}
        onRetry={() => settlementQ.refetch()}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={settlementQ.data ?? []}
              dataKey="revenue"
              nameKey="settlement"
              innerRadius={56}
              outerRadius={90}
              paddingAngle={3}
              isAnimationActive={false}
            >
              {(settlementQ.data ?? []).map((entry, idx) => (
                <Cell key={entry.settlement} fill={getCategoryColor(entry.settlement, idx)} />
              ))}
            </Pie>
            <Tooltip
              formatter={(val) => [formatINR(Number(val)), "Revenue"]}
              contentStyle={TOOLTIP_STYLE}
            />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>
    </section>
  );
}
