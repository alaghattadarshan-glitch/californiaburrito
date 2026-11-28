# Burger Town – Business Analytics Dashboard

A production-quality, full-stack **Business Analytics Dashboard** built over 300,000 restaurant POS line items (`110,478` distinct orders, `₹6,94,80,952` total revenue) for **Burger Town**.

- **Deployed URL:** `DEPLOYED_URL` *(pending deployment — see [DEPLOY.md](./DEPLOY.md))*

> Note: on free hosting tiers the first request after idle may take 30–60 s while the instance wakes.

---

## 1. Screenshots

### Desktop — Light Mode (1440px)
![Burger Town Dashboard Desktop Light](docs/dashboard-desktop.png)

### Desktop — Dark Mode (1440px)
![Burger Town Dashboard Desktop Dark](docs/dashboard-dark.png)

### Mobile (375px)
![Burger Town Dashboard Mobile](docs/dashboard-mobile.png)

---

## 2. Features

| Area | Implemented Capability |
| --- | --- |
| **Header & Export** | Brand title (`Burger Town – Sales Analytics`), active date range indicator, streaming **Export CSV** button, and system-aware **Dark Mode** toggle. |
| **Sticky Filter Bar** | Date range picker with quick presets (`Last 30d`, `Last 3m`, `Full range`), multi-select filters for **Outlet**, **Menu Group**, **Order Type**, and **Settlement**, **Reset** button, **URL query-string sync** for shareable views, and a collapsible mobile drawer at `< 768px`. |
| **KPI Cards** | Total Revenue (`₹6.95 Cr` / `₹6,94,80,952` via `Intl.NumberFormat('en-IN')`), Total Orders (`1,10,478` distinct `BillNo`), Average Order Value (`₹629`), Average Items/Order (`3.93`), and Total Line Items (`3,00,000`). |
| **7 Interactive Charts** | 1. **Revenue Trend** (Area chart with `Day` / `Week` / `Month` toggle)<br>2. **Revenue by Outlet** (Bar chart)<br>3. **Revenue by Menu Group** (Bar chart)<br>4. **Top 10 Items** (Horizontal Bar chart with `Revenue` / `Quantity` toggle)<br>5. **Orders by Hour of Day** (Line chart)<br>6. **Order Type Share** (Donut/Pie chart)<br>7. **Settlement Channels** (Donut/Pie chart) |
| **Automated Insights** | Rule-based, code-computed insights panel (`/api/insights`) highlighting top outlet, peak hour, leading order channel, top item, best month, and month-over-month change (no LLM dependency). |
| **Paginated Data Table** | Server-side paginated and sortable raw line-item table (`max page_size = 100`) with accessible `aria-sort` column headers and `role="status"` announcements. |
| **UX & Performance** | Per-card skeleton loaders, error states with Retry, empty states (`"No data for these filters"`), lazy-loaded Recharts chunk (`ChartsGrid`), GZip compression, and in-process TTL+LRU caching. |

---

## 3. Architecture Decisions

```mermaid
flowchart LR
    A["data/raw/data.csv (300k rows)"] -->|"etl/build_db.py (1.44s)"| B["data/sales.db (SQLite + 7 indexes)"]
    B -->|"Read-only PRAGMA query_only=ON"| C["FastAPI Backend (SQL GROUP BY + TTL/LRU Cache + GZip)"]
    C -->|"JSON / Streaming CSV"| D["React + Vite + TanStack Query + Recharts"]
```

### Why a Database (SQLite) instead of Parsing Raw Files or Using Postgres?
- **Over direct file parsing:** Even though CSV loads faster than `.xlsx`, scanning and grouping 300k rows in pandas on every HTTP request adds unnecessary CPU/memory overhead and prevents index-accelerated filtering. Loading once into SQLite takes **1.44 seconds** and enables sub-100ms indexed SQL queries.
- **Over Postgres/MySQL:** The dataset is **read-only** analytics data. SQLite runs in-process with zero external DB server, zero network round-trips, and single-container deployment. Connections are opened read-only (`?mode=ro` + `PRAGMA query_only = ON`) with a 32 MB page cache (`PRAGMA cache_size = -32000`).

### Why FastAPI?
- Native Pydantic/Query parameter validation, automatic OpenAPI docs, `GZipMiddleware`, `StreamingResponse` for memory-safe CSV exports, and static file serving for the built React SPA so production runs as **one service and one URL**.

### Why SQL Aggregation Instead of Client-Side Aggregation?
- Shipping 300,000 raw rows (~29 MB CSV) to the browser would blow up initial page load and mobile memory. Instead, all `SUM`, `COUNT(DISTINCT BillNo)`, and `GROUP BY` work runs in SQLite, and the browser only receives small aggregated JSON payloads (or 20 rows/page in the table).

### Single Shared Parameterized Filter Builder
- Every analytics, table, insight, and export endpoint uses `build_where_clause(filters)` in [`backend/filters.py`](./backend/filters.py). All user values are bound as positional `?` parameters—never string-interpolated—preventing SQL injection and guaranteeing consistent filtering across every widget.

---

## 4. Key Trade-offs & Assumptions

1. **Orders (`COUNT(DISTINCT BillNo)`) vs. Line Items (`COUNT(*)`):** Each row is a line item; a single `BillNo` spans ~2.72 rows on average (`300,000 / 110,478`). Order counts, AOV (`revenue / orders`), and items/order (`sum(quantity) / orders`) all group by `DISTINCT BillNo`.
2. **`Price = 0` Rows:** There are `8,611` rows with `Price = 0` (free add-ons/dips). They are retained because they represent real items fulfilled (`Quantity` contributes to `Total units` and `Avg Items / Order`) while contributing `₹0` to revenue.
3. **Partial First & Last Months:** Data spans `2025-06-17` to `2026-06-16`, so `2025-06` and `2026-06` have ~half a month of data. This is noted in the Revenue Trend subtitle, and the MoM insight compares the latest two **complete** months (`2026-05` vs `2026-04`).
4. **Revenue Definition:** Computed as `Price × Quantity` (`line_revenue`). No tax, discount, or delivery fee columns exist in the dataset.
5. **Single-Brand Dataset:** `Brand` has one value (`"Burger Town"`), so it is displayed in the header rather than as a filter control.
6. **Build-Time ETL vs. Committed `sales.db`:** `data/sales.db` is **76.82 MB** (above GitHub's ~50 MB guideline), so `data/sales.db` is excluded in `.gitignore` and rebuilt automatically during `docker build` from `data/raw/data.csv` (29 MB) in ~1.5s.
7. **In-Process TTL/LRU Cache vs. Redis:** Because the data is static and read-only, an in-process `OrderedDict` TTL/LRU cache (`300s` TTL, 512 entries) gives `< 1 ms` cache hits with zero infrastructure. If deployed across multiple horizontal replicas with frequent data updates, Redis would replace it.
8. **SQLite Concurrency & Scaling Path:** SQLite handles concurrent reads well (`query_only=ON`), though heavy `COUNT(DISTINCT BillNo)` scans are CPU-bound per worker. To scale to 10M+ rows or multi-writer workloads, migrate to PostgreSQL with daily/hourly materialized rollups and read replicas.

---

## 5. Setup & Run Instructions

### Prerequisites
- Python 3.12+ (tested on 3.14.6)
- Node.js 20+ (tested on 24.18.0)

### 1. Backend + ETL Setup
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

# Build indexed SQLite database from data/raw/data.csv
python etl/build_db.py

# Start FastAPI server (http://127.0.0.1:8000)
uvicorn backend.main:app --reload --port 8000
```

### 2. Frontend Development
```bash
cd frontend
npm install
npm run dev
# Opens http://localhost:5173 (proxies /api/* to :8000)
```

### 3. Production Build (Single Service)
```bash
cd frontend && npm run build && cd ..
uvicorn backend.main:app --host 0.0.0.0 --port 8000
# Serves both React SPA and API at http://127.0.0.1:8000
```

### 4. Docker Build & Run
```bash
docker build -t burger-town-analytics .
docker run -p 8000:8000 burger-town-analytics
```

---

## 6. API Reference

All `/api/*` endpoints (except `/api/meta` and `/health`) accept optional filter query params:
`start_date`, `end_date` (`YYYY-MM-DD`), `outlets`, `groups`, `order_types`, `settlements` (comma-separated).

| Method & Path | Query Params | Description |
| --- | --- | --- |
| `GET /health` | — | Health check (`{"status": "ok"}`) |
| `GET /api/meta` | — | Distinct filter options, brand, min/max dates |
| `GET /api/summary` | Shared filters | Total records, orders, revenue, units, AOV, avg items/order, top outlet |
| `GET /api/revenue-trend` | Shared filters, `granularity=day\|week\|month` | Revenue, orders, and units over time |
| `GET /api/by-outlet` | Shared filters | Revenue, orders, units, and AOV per outlet |
| `GET /api/by-group` | Shared filters | Revenue, units, and line items per menu group |
| `GET /api/by-order-type` | Shared filters | Revenue and orders per order type |
| `GET /api/by-settlement` | Shared filters | Revenue and orders per settlement channel |
| `GET /api/top-items` | Shared filters, `limit=10`, `metric=revenue\|quantity` | Top N items |
| `GET /api/hourly` | Shared filters | Orders and revenue by hour (0–23) |
| `GET /api/heatmap` | Shared filters | Day-of-week × hour orders and revenue |
| `GET /api/records` | Shared filters, `page`, `page_size` (<=100), `sort`, `order` | Server-side paginated & sorted line items |
| `GET /api/export.csv` | Shared filters | Streaming UTF-8 CSV download |
| `GET /api/insights` | Shared filters | 4–6 rule-based insight sentences |

---

## 7. Performance & Benchmark Results

Measured with `python scripts/benchmark.py` against `uvicorn` on the full 300,000-row SQLite database (20 cached runs per endpoint):

| Endpoint | Uncached | Cached p50 | Cached p95 |
| --- | ---: | ---: | ---: |
| `GET /api/meta` | 34.51 ms | 0.46 ms | 0.68 ms |
| `GET /api/summary` (unfiltered) | 96.68 ms | 0.51 ms | 0.63 ms |
| `GET /api/summary` (filtered) | 56.97 ms | 0.51 ms | 0.75 ms |
| `GET /api/revenue-trend?granularity=month` | 100.83 ms | 0.53 ms | 0.64 ms |
| `GET /api/revenue-trend?granularity=day` (filtered) | 14.25 ms | 0.55 ms | 0.69 ms |
| `GET /api/by-outlet` | 78.87 ms | 0.52 ms | 0.77 ms |
| `GET /api/by-group` | 93.05 ms | 0.50 ms | 0.59 ms |
| `GET /api/by-order-type` | 60.19 ms | 0.51 ms | 0.59 ms |
| `GET /api/by-settlement` | 60.03 ms | 0.51 ms | 0.68 ms |
| `GET /api/top-items` | 121.05 ms | 0.55 ms | 0.64 ms |
| `GET /api/hourly` | 74.28 ms | 0.52 ms | 0.62 ms |
| `GET /api/heatmap` | 101.28 ms | 0.58 ms | 0.79 ms |
| `GET /api/records?page=1&page_size=25` | 20.69 ms | 0.58 ms | 0.68 ms |
| `GET /api/insights` | 353.00 ms | 0.53 ms | 0.68 ms |

> All 13 primary endpoints respond in **14–121 ms uncached** and **< 0.8 ms cached (p95)**.
>
> **Known trade-offs:** `/api/insights` takes about 350 ms uncached because it runs a multi-dimensional `COUNT(DISTINCT BillNo)` rollup, which is mitigated by in-process caching (about 0.5 ms afterwards) and could be pre-aggregated in ETL.

### `EXPLAIN QUERY PLAN` Verification
- `Date + Outlet filter`: `SEARCH sales USING INDEX idx_sales_outlet (Outlet_Name=?)`
- `Group filter`: `SEARCH sales USING INDEX idx_sales_group (Group=?)`
- `Order_Type + Settlement`: `SEARCH sales USING INDEX idx_sales_settlement (Settlement=?)`

---

## 8. Testing Instructions

```bash
.venv/bin/pytest -v backend/tests/
```
Tests verify:
- Parameterized `build_where_clause` (empty, multi-filter, sorted deterministic output, inverted date rejection).
- Fixture DB end-to-end API tests (`/health`, `/api/meta`, `/api/summary`, charts, pagination, `/api/export.csv`, `/api/insights`).
- **Real-data KPI reconciliation** comparing `/api/summary` on `data/sales.db` against direct pandas aggregation on `data/raw/data.csv` (`300,000` rows, `110,478` orders, `₹69,480,952` revenue, `434,448` units).

---

## 9. Data-Quality Findings (ETL Report)

- **Rows loaded:** `300,000` (`110,478` distinct `BillNo`)
- **Nulls / Duplicates / Negative Prices / Qty <= 0:** `0` across all checks
- **Zero-price rows:** `8,611` (`Price = 0`, valid free add-ons)
- **Date range:** `2025-06-17` to `2026-06-16`
- **Outlets (6):** `HSR Layout`, `Indiranagar`, `JP Nagar`, `Koramangala`, `MG Road`, `Whitefield`
- **Groups (7):** `Burgers`, `Combos`, `Desserts`, `Drinks`, `Extras`, `Sides`, `Wraps`
- **Order Types (3):** `Delivery`, `Dine-In`, `Takeaway`
- **Settlements (4):** `Cash/Card/Coupon`, `Dineout`, `SwiggyPay`, `ZomatoPay`
- **Distinct Items:** `45`

---

## 10. What I Would Do Next With More Time

- Pre-warm the `/api/insights` cache on app startup or compute it from a lightweight materialized summary table so even cold `/api/insights` is `< 20 ms`.
- Add a Day-of-Week × Hour interactive heatmap visualization in the frontend using the existing `/api/heatmap` endpoint.
- Add end-to-end Playwright tests for filter URL persistence, CSV download, and mobile drawer behavior.

---

## 11. AI Assistance Note

AI coding assistance was used to accelerate scaffolding, SQL query optimization, responsive UI implementation, and documentation. All dataset numbers, SQLite query plans, unit/reconciliation tests, and benchmark measurements were executed and verified locally.
