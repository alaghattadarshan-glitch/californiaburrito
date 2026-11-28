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
import type { FilterState } from "../types/analytics";
import { formatINR, formatINRCompact, formatNumber } from "../utils/format";

const COLORS = ["#f59e0b", "#0ea5e9", "#10b981", "#8b5cf6", "#ec4899", "#ef4444", "#14b8a6"];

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
    <div className="surface-card flex flex-col p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
          {subtitle && (
            <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
          )}
        </div>
        {action}
      </div>

      <div className="h-72 w-full">
        {isError ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-red-600 dark:text-red-400">
            <span>Failed to load chart data.</span>
            <button
              type="button"
              onClick={onRetry}
              className="rounded border border-current px-3 py-1 text-xs font-medium"
            >
              Retry
            </button>
          </div>
        ) : isLoading ? (
          <div className="h-full w-full animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
        ) : isEmpty ? (
          <div className="flex h-full items-center justify-center text-sm text-[var(--text-secondary)]">
            No data for these filters
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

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
            <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-0.5">
              {(["day", "week", "month"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                    granularity === g
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="period" tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
              <YAxis
                tickFormatter={(v) => formatINRCompact(Number(v))}
                tick={{ fontSize: 12, fill: "var(--text-secondary)" }}
                width={76}
              />
              <Tooltip
                formatter={(val, name) =>
                  name === "revenue" ? [formatINR(Number(val)), "Revenue"] : [formatNumber(Number(val)), "Orders"]
                }
                contentStyle={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-color)",
                  borderRadius: "0.5rem",
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#f59e0b"
                strokeWidth={2}
                fill="url(#revGrad)"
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
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
            <XAxis dataKey="outlet" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
            <YAxis
              tickFormatter={(v) => formatINRCompact(Number(v))}
              tick={{ fontSize: 12, fill: "var(--text-secondary)" }}
              width={72}
            />
            <Tooltip
              formatter={(val) => [formatINR(Number(val)), "Revenue"]}
              contentStyle={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-color)",
                borderRadius: "0.5rem",
              }}
            />
            <Bar dataKey="revenue" fill="#f59e0b" radius={[6, 6, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 3. Revenue by Menu Group */}
      <ChartCard
        title="Revenue by Menu Group"
        subtitle="Category contribution"
        isLoading={groupQ.isLoading && !groupQ.data}
        isError={groupQ.isError}
        isEmpty={(groupQ.data?.length ?? 0) === 0}
        onRetry={() => groupQ.refetch()}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={groupQ.data ?? []} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
            <XAxis dataKey="group" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
            <YAxis
              tickFormatter={(v) => formatINRCompact(Number(v))}
              tick={{ fontSize: 12, fill: "var(--text-secondary)" }}
              width={72}
            />
            <Tooltip
              formatter={(val) => [formatINR(Number(val)), "Revenue"]}
              contentStyle={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-color)",
                borderRadius: "0.5rem",
              }}
            />
            <Bar dataKey="revenue" fill="#0ea5e9" radius={[6, 6, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 4. Top 10 Items */}
      <ChartCard
        title="Top 10 Items"
        subtitle={topMetric === "revenue" ? "Ranked by revenue" : "Ranked by units sold"}
        isLoading={topItemsQ.isLoading && !topItemsQ.data}
        isError={topItemsQ.isError}
        isEmpty={(topItemsQ.data?.length ?? 0) === 0}
        onRetry={() => topItemsQ.refetch()}
        action={
          <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-0.5">
            {(["revenue", "quantity"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTopMetric(m)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                  topMetric === m
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
            <XAxis
              type="number"
              tickFormatter={(v) =>
                topMetric === "revenue" ? formatINRCompact(Number(v)) : formatNumber(Number(v))
              }
              tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
            />
            <YAxis
              type="category"
              dataKey="item"
              width={130}
              tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
            />
            <Tooltip
              formatter={(val) =>
                topMetric === "revenue"
                  ? [formatINR(Number(val)), "Revenue"]
                  : [formatNumber(Number(val)), "Units"]
              }
              contentStyle={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-color)",
                borderRadius: "0.5rem",
              }}
            />
            <Bar
              dataKey={topMetric === "revenue" ? "revenue" : "units"}
              fill="#10b981"
              radius={[0, 6, 6, 0]}
              isAnimationActive={false}
            />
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
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
            <XAxis
              dataKey="hour"
              tickFormatter={(h) => `${String(h).padStart(2, "0")}:00`}
              tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
            />
            <YAxis tick={{ fontSize: 12, fill: "var(--text-secondary)" }} width={56} />
            <Tooltip
              labelFormatter={(h) => `Hour ${String(h).padStart(2, "0")}:00`}
              formatter={(val) => [formatNumber(Number(val)), "Orders"]}
              contentStyle={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-color)",
                borderRadius: "0.5rem",
              }}
            />
            <Line
              type="monotone"
              dataKey="orders"
              stroke="#8b5cf6"
              strokeWidth={2.5}
              dot={{ r: 3 }}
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
              innerRadius={58}
              outerRadius={92}
              paddingAngle={3}
              isAnimationActive={false}
            >
              {(orderTypeQ.data ?? []).map((_, idx) => (
                <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(val) => [formatINR(Number(val)), "Revenue"]}
              contentStyle={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-color)",
                borderRadius: "0.5rem",
              }}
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
              innerRadius={58}
              outerRadius={92}
              paddingAngle={3}
              isAnimationActive={false}
            >
              {(settlementQ.data ?? []).map((_, idx) => (
                <Cell key={idx} fill={COLORS[(idx + 2) % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(val) => [formatINR(Number(val)), "Revenue"]}
              contentStyle={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-color)",
                borderRadius: "0.5rem",
              }}
            />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>
    </section>
  );
}
