import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { FilterState } from "../types/analytics";
import { formatINR, formatNumber } from "../utils/format";

interface ColumnDef {
  key: string;
  label: string;
  numeric?: boolean;
}

const COLUMNS: ColumnDef[] = [
  { key: "BillNo", label: "Bill No", numeric: true },
  { key: "Order_Datetime", label: "Datetime" },
  { key: "Outlet_Name", label: "Outlet" },
  { key: "Group", label: "Group" },
  { key: "Item", label: "Item" },
  { key: "Order_Type", label: "Order Type" },
  { key: "Settlement", label: "Settlement" },
  { key: "Price", label: "Price", numeric: true },
  { key: "Quantity", label: "Qty", numeric: true },
  { key: "line_revenue", label: "Revenue", numeric: true },
];

export function RecordsTable({ filters }: { filters: FilterState }) {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [sort, setSort] = useState("Order_Datetime");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    setPage(1);
  }, [filters]);

  const query = useQuery({
    queryKey: ["records", filters, page, pageSize, sort, order],
    queryFn: () => api.records(filters, page, pageSize, sort, order),
    placeholderData: keepPreviousData,
  });

  const handleSort = (col: ColumnDef) => {
    const nextOrder = sort === col.key && order === "asc" ? "desc" : "asc";
    setSort(col.key);
    setOrder(nextOrder);
    setPage(1);
    setStatusMsg(`Sorted by ${col.label}, ${nextOrder === "asc" ? "ascending" : "descending"}`);
  };

  return (
    <section className="surface-card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="records-table-heading" className="text-base font-semibold text-[var(--text-primary)]">
            Transaction Line Items
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {query.data
              ? `${formatNumber(query.data.total)} matching line items`
              : "Server-side paginated POS records"}
          </p>
        </div>
      </div>

      <div role="status" className="sr-only-live">
        {statusMsg}
      </div>

      {query.isError ? (
        <div className="flex items-center justify-between py-6 text-sm text-red-600 dark:text-red-400">
          <span>Failed to load transaction records.</span>
          <button
            type="button"
            onClick={() => query.refetch()}
            className="rounded border border-current px-3 py-1 text-xs font-medium"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="records-table-heading"
            className="table-wrapper rounded-lg border border-[var(--border-color)]"
          >
            <table className="min-w-[820px] w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Paginated and sortable Burger Town POS transaction line items
              </caption>
              <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                <tr>
                  {COLUMNS.map((col) => {
                    const isSorted = sort === col.key;
                    const ariaSort = isSorted
                      ? order === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined;
                    return (
                      <th
                        key={col.key}
                        scope="col"
                        aria-sort={ariaSort}
                        className={`border-b border-[var(--border-color)] p-0 ${
                          col.numeric ? "text-right" : "text-left"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort(col)}
                          className={`flex w-full items-center gap-1.5 px-3 py-2.5 font-semibold hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent)] ${
                            col.numeric ? "justify-end" : "justify-start"
                          }`}
                        >
                          <span>{col.label}</span>
                          {isSorted ? (
                            order === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 opacity-40" aria-hidden="true" />
                          )}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {query.isLoading && !query.data ? (
                  Array.from({ length: 6 }).map((_, rIdx) => (
                    <tr key={rIdx}>
                      {COLUMNS.map((col) => (
                        <td key={col.key} className="px-3 py-2.5">
                          <div className="h-4 w-full animate-pulse rounded bg-[var(--bg-subtle)]" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (query.data?.items.length ?? 0) === 0 ? (
                  <tr>
                    <td
                      colSpan={COLUMNS.length}
                      className="px-3 py-8 text-center text-sm text-[var(--text-secondary)]"
                    >
                      No data for these filters
                    </td>
                  </tr>
                ) : (
                  query.data?.items.map((row, idx) => (
                    <tr
                      key={`${row.BillNo}-${row.Item}-${idx}`}
                      className="hover:bg-[var(--bg-subtle)]/50"
                    >
                      <td className="px-3 py-2 text-right font-mono text-xs">{row.BillNo}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-[var(--text-secondary)]">
                        {row.Order_Datetime}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{row.Outlet_Name}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{row.Group}</td>
                      <td className="px-3 py-2">{row.Item}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{row.Order_Type}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{row.Settlement}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs">{formatINR(row.Price)}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs">{row.Quantity}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs font-semibold">
                        {formatINR(row.line_revenue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {query.data && query.data.total > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
              <span>
                Page {query.data.page} of {formatNumber(query.data.total_pages)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-color)] px-2.5 py-1 font-medium text-[var(--text-primary)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= query.data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-color)] px-2.5 py-1 font-medium text-[var(--text-primary)] disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
