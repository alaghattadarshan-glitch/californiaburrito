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

  const hasSelected = selected.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        className={`focus-ring flex w-full items-center justify-between gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
          hasSelected
            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
            : "border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
        }`}
      >
        <span className="truncate">
          {label}
          {hasSelected ? ` (${selected.length})` : ""}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 ${
            hasSelected ? "text-[var(--on-primary)]" : "text-[var(--text-muted)]"
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          aria-multiselectable="true"
          className="absolute left-0 z-30 mt-1.5 max-h-64 w-56 overflow-y-auto rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-1.5 shadow-lg"
        >
          {hasSelected && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="focus-ring mb-1 w-full rounded-lg px-2.5 py-1 text-left text-xs font-semibold text-[var(--primary)] hover:bg-[var(--bg-surface-alt)]"
            >
              Clear {label}
            </button>
          )}
          {options.map((opt) => {
            const checked = selected.includes(opt);
            return (
              <label
                key={opt}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleItem(opt)}
                  className="h-4 w-4 accent-[var(--primary)]"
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

  const isPresetActive = (days: number | null) => {
    if (!meta || !filters.start_date || !filters.end_date) return false;
    if (days === null) {
      return filters.start_date === meta.min_date && filters.end_date === meta.max_date;
    }
    const expectedStart = shiftIsoDate(meta.max_date, -(days - 1));
    const clampedStart = expectedStart < meta.min_date ? meta.min_date : expectedStart;
    return filters.start_date === clampedStart && filters.end_date === meta.max_date;
  };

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
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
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
            className="focus-ring rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
          />
        </div>
        <div>
          <label
            htmlFor="filter-end-date"
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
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
            className="focus-ring rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 pb-0.5">
          {(
            [
              { label: "Last 30d", days: 30 },
              { label: "Last 3m", days: 90 },
              { label: "Full range", days: null },
            ] as const
          ).map((preset) => {
            const active = isPresetActive(preset.days);
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.days)}
                className={`focus-ring rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                    : "border-[var(--border-color)] bg-[var(--bg-surface-alt)] text-[var(--text-primary)] hover:border-[var(--accent)]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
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
          className="focus-ring inline-flex items-center justify-center gap-1.5 rounded-full border border-transparent px-3.5 py-1.5 text-sm font-semibold text-[var(--primary)] transition hover:bg-[var(--bg-surface-alt)]"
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
            className="focus-ring inline-flex items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-sm font-semibold text-[var(--text-primary)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Filter className="h-4 w-4 text-[var(--primary)]" />}
            Filters
            {hasActiveFilters && (
              <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[11px] font-bold text-[var(--on-primary)]">
                Active
              </span>
            )}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="focus-ring rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--primary)]"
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
