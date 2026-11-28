"""Benchmark all API endpoints (uncached & cached) and verify SQLite EXPLAIN QUERY PLAN."""

from __future__ import annotations

import argparse
import sqlite3
import statistics
import time
from pathlib import Path

import httpx

ENDPOINTS: list[tuple[str, str]] = [
    ("meta", "/api/meta"),
    ("summary (unfiltered)", "/api/summary"),
    ("summary (filtered)", "/api/summary?start_date=2026-01-01&end_date=2026-03-31&outlets=Koramangala,Indiranagar"),
    ("revenue-trend month", "/api/revenue-trend?granularity=month"),
    ("revenue-trend day (filtered)", "/api/revenue-trend?granularity=day&start_date=2026-03-01&end_date=2026-03-31"),
    ("by-outlet", "/api/by-outlet"),
    ("by-group", "/api/by-group"),
    ("by-order-type", "/api/by-order-type"),
    ("by-settlement", "/api/by-settlement"),
    ("top-items", "/api/top-items?limit=10&metric=revenue"),
    ("hourly", "/api/hourly"),
    ("heatmap", "/api/heatmap"),
    ("records page 1", "/api/records?page=1&page_size=25"),
    ("insights", "/api/insights"),
]


def print_query_plans(db_path: Path) -> None:
    print("=" * 72)
    print("SQLite EXPLAIN QUERY PLAN Verification")
    print("=" * 72)
    conn = sqlite3.connect(f"file:{db_path.resolve()}?mode=ro", uri=True)
    queries = [
        (
            "Date + Outlet filter",
            "SELECT COUNT(*), SUM(line_revenue) FROM sales WHERE order_date >= '2026-01-01' AND order_date <= '2026-03-31' AND Outlet_Name IN ('Koramangala')",
        ),
        (
            "Group filter",
            "SELECT Outlet_Name, SUM(line_revenue) FROM sales WHERE \"Group\" = 'Burgers' GROUP BY Outlet_Name",
        ),
        (
            "Order_Type + Settlement",
            "SELECT COUNT(DISTINCT BillNo) FROM sales WHERE Order_Type = 'Delivery' AND Settlement = 'ZomatoPay'",
        ),
    ]
    for label, sql in queries:
        print(f"\n[{label}]")
        for row in conn.execute(f"EXPLAIN QUERY PLAN {sql}").fetchall():
            print("  ", tuple(row))
    conn.close()


def percentile(values: list[float], pct: float) -> float:
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, int(round((pct / 100.0) * (len(ordered) - 1)))))
    return ordered[idx]


def run_benchmark(base_url: str, runs: int) -> None:
    print("\n" + "=" * 72)
    print(f"API Latency Benchmark ({base_url}, {runs} cached runs per endpoint)")
    print("=" * 72)
    print(f"{'Endpoint':<32} {'Uncached (ms)':>14} {'Cached p50':>12} {'Cached p95':>12}")
    print("-" * 72)

    with httpx.Client(base_url=base_url, timeout=30.0) as client:
        for name, path in ENDPOINTS:
            # 1st call = uncached (on a fresh server or unique query)
            t0 = time.perf_counter()
            r0 = client.get(path)
            r0.raise_for_status()
            uncached_ms = (time.perf_counter() - t0) * 1000.0

            cached_samples: list[float] = []
            for _ in range(runs):
                t1 = time.perf_counter()
                r = client.get(path)
                r.raise_for_status()
                cached_samples.append((time.perf_counter() - t1) * 1000.0)

            p50 = statistics.median(cached_samples)
            p95 = percentile(cached_samples, 95)
            print(f"{name:<32} {uncached_ms:>11.2f} ms {p50:>9.2f} ms {p95:>9.2f} ms")


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark Burger Town API endpoints.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--db-path", default="data/sales.db")
    parser.add_argument("--runs", type=int, default=20)
    args = parser.parse_args()

    print_query_plans(Path(args.db_path))
    run_benchmark(args.base_url, args.runs)


if __name__ == "__main__":
    main()
