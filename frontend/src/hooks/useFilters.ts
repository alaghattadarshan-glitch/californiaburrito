import { useCallback, useEffect, useState } from "react";
import type { FilterState } from "../types/analytics";

const EMPTY_FILTERS: FilterState = {
  start_date: "",
  end_date: "",
  outlets: [],
  groups: [],
  order_types: [],
  settlements: [],
};

function parseCsv(val: string | null): string[] {
  if (!val) return [];
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function readFiltersFromUrl(): FilterState {
  const params = new URLSearchParams(window.location.search);
  return {
    start_date: params.get("start_date") ?? "",
    end_date: params.get("end_date") ?? "",
    outlets: parseCsv(params.get("outlets")),
    groups: parseCsv(params.get("groups")),
    order_types: parseCsv(params.get("order_types")),
    settlements: parseCsv(params.get("settlements")),
  };
}

function writeFiltersToUrl(filters: FilterState): void {
  const params = new URLSearchParams();
  if (filters.start_date) params.set("start_date", filters.start_date);
  if (filters.end_date) params.set("end_date", filters.end_date);
  if (filters.outlets.length) params.set("outlets", filters.outlets.join(","));
  if (filters.groups.length) params.set("groups", filters.groups.join(","));
  if (filters.order_types.length) params.set("order_types", filters.order_types.join(","));
  if (filters.settlements.length) params.set("settlements", filters.settlements.join(","));

  const qs = params.toString();
  const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  window.history.replaceState(null, "", nextUrl);
}

export function useFilters() {
  const [filters, setFiltersState] = useState<FilterState>(readFiltersFromUrl);

  const setFilters = useCallback(
    (updater: FilterState | ((prev: FilterState) => FilterState)) => {
      setFiltersState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        writeFiltersToUrl(next);
        return next;
      });
    },
    []
  );

  const resetFilters = useCallback(() => {
    setFilters(EMPTY_FILTERS);
  }, [setFilters]);

  useEffect(() => {
    const onPopState = () => setFiltersState(readFiltersFromUrl());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const hasActiveFilters =
    Boolean(filters.start_date || filters.end_date) ||
    filters.outlets.length > 0 ||
    filters.groups.length > 0 ||
    filters.order_types.length > 0 ||
    filters.settlements.length > 0;

  return { filters, setFilters, resetFilters, hasActiveFilters };
}
