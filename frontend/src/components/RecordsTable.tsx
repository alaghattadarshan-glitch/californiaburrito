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
    <section className="surface-card animate-enter p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="records-table-heading" className="font-display text-base font-bold text-[var(--text-primary)]">
            Transaction Line Items
          </h2>
          <p className="tabular-nums text-xs text-[var(--text-muted)]">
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
        <div className="flex items-center justify-between rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-surface-alt)]/40 px-4 py-6 text-sm text-[var(--primary)]">
          <span>Couldn&apos;t load transaction records right now.</span>
          <button
            type="button"
            onClick={() => query.refetch()}
            className="focus-ring rounded-full border border-current px-3.5 py-1 text-xs font-semibold"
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
            className="table-wrapper focus-ring rounded-xl border border-[var(--border-color)]"
          >
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Paginated and sortable Burger Town POS transaction line items
              </caption>
              <thead className="sticky top-0 z-10 bg-[var(--bg-surface-alt)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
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
                          className={`focus-ring flex w-full items-center gap-1.5 px-3.5 py-3 font-semibold transition hover:text-[var(--primary)] ${
                            col.numeric ? "justify-end" : "justify-start"
                          } ${isSorted ? "text-[var(--primary)]" : ""}`}
                        >
                          <span>{col.label}</span>
                          {isSorted ? (
                            order === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 opacity-45" aria-hidden="true" />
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
                        <td key={col.key} className="px-3.5 py-2.5">
                          <div className="skeleton-warm h-4 w-full rounded" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (query.data?.items.length ?? 0) === 0 ? (
                  <tr>
                    <td
                      colSpan={COLUMNS.length}
                      className="px-3.5 py-10 text-center text-sm text-[var(--text-muted)]"
                    >
                      No matching line items for these filters.
                    </td>
                  </tr>
                ) : (
                  query.data?.items.map((row, idx) => (
                    <tr
                      key={`${row.BillNo}-${row.Item}-${idx}`}
                      className="transition-colors even:bg-[var(--bg-surface-alt)]/45 hover:bg-[var(--row-hover)]"
                    >
                      <td className="tabular-nums px-3.5 py-2.5 text-right font-mono text-xs text-[var(--text-muted)]">
                        {row.BillNo}
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                        {row.Order_Datetime}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium">{row.Outlet_Name}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">{row.Group}</td>
                      <td className="px-3.5 py-2.5">{row.Item}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">{row.Order_Type}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">{row.Settlement}</td>
                      <td className="tabular-nums px-3.5 py-2.5 text-right text-xs">
                        {formatINR(row.Price)}
                      </td>
                      <td className="tabular-nums px-3.5 py-2.5 text-right text-xs">
                        {row.Quantity}
                      </td>
                      <td className="tabular-nums px-3.5 py-2.5 text-right text-xs font-semibold text-[var(--text-primary)]">
                        {formatINR(row.line_revenue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {query.data && query.data.total > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span className="tabular-nums">
                Page <strong className="text-[var(--text-primary)]">{query.data.page}</strong> of{" "}
                <strong className="text-[var(--text-primary)]">
                  {formatNumber(query.data.total_pages)}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="focus-ring inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-alt)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= query.data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="focus-ring inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-alt)] disabled:opacity-40"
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
