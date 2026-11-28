import { ChevronDown, Filter, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FilterState, MetaResponse } from "../types/analytics";
import { shiftIsoDate } from "../utils/format";

interface MultiSelectProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}

function MultiSelect({ label, options, selected, onChange }: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  const toggleItem = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((s) => s !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className="truncate">
          {label}
          {selected.length > 0 ? ` (${selected.length})` : ""}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          aria-multiselectable="true"
          className="absolute left-0 z-30 mt-1 max-h-60 w-56 overflow-y-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] p-1.5 shadow-lg"
        >
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="mb-1 w-full rounded px-2 py-1 text-left text-xs font-medium text-[var(--accent)] hover:bg-[var(--bg-subtle)]"
            >
              Clear {label}
            </button>
          )}
          {options.map((opt) => {
            const checked = selected.includes(opt);
            return (
              <label
                key={opt}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleItem(opt)}
                  className="h-4 w-4 accent-amber-600"
                />
                <span className="truncate">{opt}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface FilterBarProps {
  meta?: MetaResponse;
  filters: FilterState;
  setFilters: (updater: FilterState | ((prev: FilterState) => FilterState)) => void;
  resetFilters: () => void;
  hasActiveFilters: boolean;
}

export function FilterBar({
  meta,
  filters,
  setFilters,
  resetFilters,
  hasActiveFilters,
}: FilterBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const applyPreset = (days: number | null) => {
    if (!meta) return;
    if (days === null) {
      setFilters((prev) => ({
        ...prev,
        start_date: meta.min_date,
        end_date: meta.max_date,
      }));
      return;
    }
    const start = shiftIsoDate(meta.max_date, -(days - 1));
    setFilters((prev) => ({
      ...prev,
      start_date: start < meta.min_date ? meta.min_date : start,
      end_date: meta.max_date,
    }));
  };

  const filterControls = (
    <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label
            htmlFor="filter-start-date"
            className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
          >
            From
          </label>
          <input
            id="filter-start-date"
            type="date"
            min={meta?.min_date}
            max={filters.end_date || meta?.max_date}
            value={filters.start_date}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, start_date: e.target.value }))
            }
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
          />
        </div>
        <div>
          <label
            htmlFor="filter-end-date"
            className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
          >
            To
          </label>
          <input
            id="filter-end-date"
            type="date"
            min={filters.start_date || meta?.min_date}
            max={meta?.max_date}
            value={filters.end_date}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, end_date: e.target.value }))
            }
            className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 pb-0.5">
          <button
            type="button"
            onClick={() => applyPreset(30)}
            className="rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-80"
          >
            Last 30d
          </button>
          <button
            type="button"
            onClick={() => applyPreset(90)}
            className="rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-80"
          >
            Last 3m
          </button>
          <button
            type="button"
            onClick={() => applyPreset(null)}
            className="rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-80"
          >
            Full range
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:flex-1 lg:flex-wrap">
        <MultiSelect
          label="Outlet"
          options={meta?.outlets ?? []}
          selected={filters.outlets}
          onChange={(outlets) => setFilters((prev) => ({ ...prev, outlets }))}
        />
        <MultiSelect
          label="Group"
          options={meta?.groups ?? []}
          selected={filters.groups}
          onChange={(groups) => setFilters((prev) => ({ ...prev, groups }))}
        />
        <MultiSelect
          label="Order Type"
          options={meta?.order_types ?? []}
          selected={filters.order_types}
          onChange={(order_types) => setFilters((prev) => ({ ...prev, order_types }))}
        />
        <MultiSelect
          label="Settlement"
          options={meta?.settlements ?? []}
          selected={filters.settlements}
          onChange={(settlements) => setFilters((prev) => ({ ...prev, settlements }))}
        />
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:opacity-80"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </button>
      )}
    </div>
  );

  return (
    <section
      aria-label="Dashboard filters"
      className="sticky top-0 z-20 border-b border-[var(--border-color)] bg-[var(--bg-page)]/95 backdrop-blur"
    >
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-expanded={mobileOpen}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Filter className="h-4 w-4" />}
            Filters
            {hasActiveFilters && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-xs font-semibold text-white">
                Active
              </span>
            )}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-[var(--accent)]"
            >
              Reset all
            </button>
          )}
        </div>

        <div className={`${mobileOpen ? "mt-3 block" : "hidden"} md:block`}>
          {filterControls}
        </div>
      </div>
    </section>
  );
}
