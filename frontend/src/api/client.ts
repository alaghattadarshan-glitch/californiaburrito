import type {
  FilterState,
  GroupMetric,
  HourlyMetric,
  MetaResponse,
  OrderTypeMetric,
  OutletMetric,
  RecordsResponse,
  SettlementMetric,
  SummaryResponse,
  TopItemMetric,
  TrendPoint,
} from "../types/analytics";

export function buildFilterQueryString(
  filters: FilterState,
  extra?: Record<string, string | number | undefined>
): string {
  const params = new URLSearchParams();
  if (filters.start_date) params.set("start_date", filters.start_date);
  if (filters.end_date) params.set("end_date", filters.end_date);
  if (filters.outlets.length) params.set("outlets", filters.outlets.join(","));
  if (filters.groups.length) params.set("groups", filters.groups.join(","));
  if (filters.order_types.length) params.set("order_types", filters.order_types.join(","));
  if (filters.settlements.length) params.set("settlements", filters.settlements.join(","));

  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== "") {
        params.set(k, String(v));
      }
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  meta: () => fetchJson<MetaResponse>("/api/meta"),
  summary: (f: FilterState) =>
    fetchJson<SummaryResponse>(`/api/summary${buildFilterQueryString(f)}`),
  revenueTrend: (f: FilterState, granularity: "day" | "week" | "month") =>
    fetchJson<TrendPoint[]>(
      `/api/revenue-trend${buildFilterQueryString(f, { granularity })}`
    ),
  byOutlet: (f: FilterState) =>
    fetchJson<OutletMetric[]>(`/api/by-outlet${buildFilterQueryString(f)}`),
  byGroup: (f: FilterState) =>
    fetchJson<GroupMetric[]>(`/api/by-group${buildFilterQueryString(f)}`),
  byOrderType: (f: FilterState) =>
    fetchJson<OrderTypeMetric[]>(`/api/by-order-type${buildFilterQueryString(f)}`),
  bySettlement: (f: FilterState) =>
    fetchJson<SettlementMetric[]>(`/api/by-settlement${buildFilterQueryString(f)}`),
  topItems: (f: FilterState, metric: "revenue" | "quantity", limit = 10) =>
    fetchJson<TopItemMetric[]>(
      `/api/top-items${buildFilterQueryString(f, { metric, limit })}`
    ),
  hourly: (f: FilterState) =>
    fetchJson<HourlyMetric[]>(`/api/hourly${buildFilterQueryString(f)}`),
  insights: (f: FilterState) =>
    fetchJson<{ insights: string[] }>(`/api/insights${buildFilterQueryString(f)}`),
  records: (
    f: FilterState,
    page: number,
    pageSize: number,
    sort: string,
    order: "asc" | "desc"
  ) =>
    fetchJson<RecordsResponse>(
      `/api/records${buildFilterQueryString(f, { page, page_size: pageSize, sort, order })}`
    ),
  exportCsvUrl: (f: FilterState) => `/api/export.csv${buildFilterQueryString(f)}`,
};
