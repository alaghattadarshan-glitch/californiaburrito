"""SQL aggregation and streaming queries for Burger Town analytics."""

from __future__ import annotations

import csv
import io
import sqlite3
from collections.abc import Iterator
from typing import Any

from backend.filters import FilterParams, build_where_clause

SORT_COLUMN_MAP: dict[str, str] = {
    "BillNo": "BillNo",
    "Outlet_Name": "Outlet_Name",
    "Order_Datetime": "Order_Datetime",
    "Group": '"Group"',
    "Order_Type": "Order_Type",
    "Item": "Item",
    "Price": "Price",
    "Quantity": "Quantity",
    "Settlement": "Settlement",
    "line_revenue": "line_revenue",
}

DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _format_inr(amount: float) -> str:
    """Format INR values concisely for insight text (Cr / L / exact)."""
    if amount >= 10_000_000:
        return f"₹{amount / 10_000_000:.2f} Cr"
    if amount >= 100_000:
        return f"₹{amount / 100_000:.2f} L"
    return f"₹{amount:,.0f}"


def get_meta(conn: sqlite3.Connection) -> dict[str, Any]:
    """Return distinct filter options, brand, and min/max dates."""
    bounds = conn.execute(
        "SELECT MIN(order_date) AS min_date, MAX(order_date) AS max_date, MAX(Brand) AS brand FROM sales"
    ).fetchone()

    def _distinct(col_sql: str) -> list[str]:
        rows = conn.execute(f"SELECT DISTINCT {col_sql} AS val FROM sales ORDER BY val").fetchall()
        return [r["val"] for r in rows]

    return {
        "brand": bounds["brand"] if bounds else "Burger Town",
        "min_date": bounds["min_date"] if bounds else None,
        "max_date": bounds["max_date"] if bounds else None,
        "outlets": _distinct("Outlet_Name"),
        "groups": _distinct('"Group"'),
        "order_types": _distinct("Order_Type"),
        "settlements": _distinct("Settlement"),
    }


def get_summary(conn: sqlite3.Connection, filters: FilterParams) -> dict[str, Any]:
    """Compute top-level KPIs and top outlet for the filtered dataset."""
    where_sql, params = build_where_clause(filters)
    row = conn.execute(
        f"""
        SELECT
            COUNT(*) AS total_records,
            COUNT(DISTINCT BillNo) AS total_orders,
            COALESCE(SUM(line_revenue), 0) AS total_revenue,
            COALESCE(SUM(Quantity), 0) AS total_units
        FROM sales
        {where_sql}
        """,
        params,
    ).fetchone()

    total_records = int(row["total_records"])
    total_orders = int(row["total_orders"])
    total_revenue = int(row["total_revenue"])
    total_units = int(row["total_units"])

    avg_order_value = round(total_revenue / total_orders, 2) if total_orders > 0 else 0.0
    avg_items_per_order = round(total_units / total_orders, 2) if total_orders > 0 else 0.0

    top_outlet_row = conn.execute(
        f"""
        SELECT Outlet_Name, COALESCE(SUM(line_revenue), 0) AS revenue
        FROM sales
        {where_sql}
        GROUP BY Outlet_Name
        ORDER BY revenue DESC
        LIMIT 1
        """,
        params,
    ).fetchone()

    return {
        "total_records": total_records,
        "total_orders": total_orders,
        "total_revenue": total_revenue,
        "total_units": total_units,
        "avg_order_value": avg_order_value,
        "avg_items_per_order": avg_items_per_order,
        "top_outlet": top_outlet_row["Outlet_Name"] if top_outlet_row else None,
        "top_outlet_revenue": int(top_outlet_row["revenue"]) if top_outlet_row else 0,
    }


def get_revenue_trend(
    conn: sqlite3.Connection,
    filters: FilterParams,
    granularity: str = "month",
) -> list[dict[str, Any]]:
    """Return revenue and order counts bucketed by day, week, or month."""
    where_sql, params = build_where_clause(filters)

    if granularity == "day":
        period_expr = "order_date"
    elif granularity == "week":
        # ISO-like week bucket starting Monday: YYYY-MM-DD of that week's Monday
        period_expr = "date(order_date, '-' || ((CAST(strftime('%w', order_date) AS INTEGER) + 6) % 7) || ' days')"
    else:
        period_expr = "order_month"

    rows = conn.execute(
        f"""
        SELECT
            {period_expr} AS period,
            COALESCE(SUM(line_revenue), 0) AS revenue,
            COUNT(DISTINCT BillNo) AS orders,
            COALESCE(SUM(Quantity), 0) AS units
        FROM sales
        {where_sql}
        GROUP BY period
        ORDER BY period ASC
        """,
        params,
    ).fetchall()

    return [
        {
            "period": r["period"],
            "revenue": int(r["revenue"]),
            "orders": int(r["orders"]),
            "units": int(r["units"]),
        }
        for r in rows
    ]


def get_by_outlet(conn: sqlite3.Connection, filters: FilterParams) -> list[dict[str, Any]]:
    """Return revenue, orders, units, and AOV per outlet."""
    where_sql, params = build_where_clause(filters)
    rows = conn.execute(
        f"""
        SELECT
            Outlet_Name AS outlet,
            COALESCE(SUM(line_revenue), 0) AS revenue,
            COUNT(DISTINCT BillNo) AS orders,
            COALESCE(SUM(Quantity), 0) AS units
        FROM sales
        {where_sql}
        GROUP BY Outlet_Name
        ORDER BY revenue DESC
        """,
        params,
    ).fetchall()

    return [
        {
            "outlet": r["outlet"],
            "revenue": int(r["revenue"]),
            "orders": int(r["orders"]),
            "units": int(r["units"]),
            "aov": round(int(r["revenue"]) / int(r["orders"]), 2) if r["orders"] > 0 else 0.0,
        }
        for r in rows
    ]


def get_by_group(conn: sqlite3.Connection, filters: FilterParams) -> list[dict[str, Any]]:
    """Return revenue and units sold per menu group."""
    where_sql, params = build_where_clause(filters)
    rows = conn.execute(
        f"""
        SELECT
            "Group" AS menu_group,
            COALESCE(SUM(line_revenue), 0) AS revenue,
            COALESCE(SUM(Quantity), 0) AS units,
            COUNT(*) AS line_items
        FROM sales
        {where_sql}
        GROUP BY "Group"
        ORDER BY revenue DESC
        """,
        params,
    ).fetchall()

    return [
        {
            "group": r["menu_group"],
            "revenue": int(r["revenue"]),
            "units": int(r["units"]),
            "line_items": int(r["line_items"]),
        }
        for r in rows
    ]


def get_by_order_type(conn: sqlite3.Connection, filters: FilterParams) -> list[dict[str, Any]]:
    """Return revenue and distinct order counts per order type."""
    where_sql, params = build_where_clause(filters)
    rows = conn.execute(
        f"""
        SELECT
            Order_Type AS order_type,
            COALESCE(SUM(line_revenue), 0) AS revenue,
            COUNT(DISTINCT BillNo) AS orders
        FROM sales
        {where_sql}
        GROUP BY Order_Type
        ORDER BY revenue DESC
        """,
        params,
    ).fetchall()

    return [
        {
            "order_type": r["order_type"],
            "revenue": int(r["revenue"]),
            "orders": int(r["orders"]),
        }
        for r in rows
    ]


def get_by_settlement(conn: sqlite3.Connection, filters: FilterParams) -> list[dict[str, Any]]:
    """Return revenue and distinct order counts per settlement channel."""
    where_sql, params = build_where_clause(filters)
    rows = conn.execute(
        f"""
        SELECT
            Settlement AS settlement,
            COALESCE(SUM(line_revenue), 0) AS revenue,
            COUNT(DISTINCT BillNo) AS orders
        FROM sales
        {where_sql}
        GROUP BY Settlement
        ORDER BY revenue DESC
        """,
        params,
    ).fetchall()

    return [
        {
            "settlement": r["settlement"],
            "revenue": int(r["revenue"]),
            "orders": int(r["orders"]),
        }
        for r in rows
    ]


def get_top_items(
    conn: sqlite3.Connection,
    filters: FilterParams,
    limit: int = 10,
    metric: str = "revenue",
) -> list[dict[str, Any]]:
    """Return top N menu items ranked by revenue or quantity."""
    where_sql, params = build_where_clause(filters)
    order_col = "revenue" if metric == "revenue" else "units"
    rows = conn.execute(
        f"""
        SELECT
            Item AS item,
            "Group" AS menu_group,
            COALESCE(SUM(line_revenue), 0) AS revenue,
            COALESCE(SUM(Quantity), 0) AS units
        FROM sales
        {where_sql}
        GROUP BY Item, "Group"
        ORDER BY {order_col} DESC, item ASC
        LIMIT ?
        """,
        [*params, limit],
    ).fetchall()

    return [
        {
            "item": r["item"],
            "group": r["menu_group"],
            "revenue": int(r["revenue"]),
            "units": int(r["units"]),
        }
        for r in rows
    ]


def get_hourly(conn: sqlite3.Connection, filters: FilterParams) -> list[dict[str, Any]]:
    """Return orders and revenue by hour of day (0-23)."""
    where_sql, params = build_where_clause(filters)
    rows = conn.execute(
        f"""
        SELECT
            order_hour AS hour,
            COUNT(DISTINCT BillNo) AS orders,
            COALESCE(SUM(line_revenue), 0) AS revenue
        FROM sales
        {where_sql}
        GROUP BY order_hour
        ORDER BY hour ASC
        """,
        params,
    ).fetchall()

    return [
        {
            "hour": int(r["hour"]),
            "orders": int(r["orders"]),
            "revenue": int(r["revenue"]),
        }
        for r in rows
    ]


def get_heatmap(conn: sqlite3.Connection, filters: FilterParams) -> list[dict[str, Any]]:
    """Return day-of-week x hour-of-day order and revenue heatmap."""
    where_sql, params = build_where_clause(filters)
    rows = conn.execute(
        f"""
        SELECT
            day_of_week,
            order_hour AS hour,
            COUNT(DISTINCT BillNo) AS orders,
            COALESCE(SUM(line_revenue), 0) AS revenue
        FROM sales
        {where_sql}
        GROUP BY day_of_week, order_hour
        ORDER BY day_of_week ASC, hour ASC
        """,
        params,
    ).fetchall()

    return [
        {
            "day_index": int(r["day_of_week"]),
            "day": DAY_NAMES[int(r["day_of_week"])],
            "hour": int(r["hour"]),
            "orders": int(r["orders"]),
            "revenue": int(r["revenue"]),
        }
        for r in rows
    ]


def get_records(
    conn: sqlite3.Connection,
    filters: FilterParams,
    page: int = 1,
    page_size: int = 25,
    sort: str = "Order_Datetime",
    order: str = "desc",
) -> dict[str, Any]:
    """Return server-side paginated and sorted raw line-item records."""
    where_sql, params = build_where_clause(filters)
    sort_col = SORT_COLUMN_MAP.get(sort, "Order_Datetime")
    sort_dir = "ASC" if order.lower() == "asc" else "DESC"
    offset = (page - 1) * page_size

    total = int(
        conn.execute(f"SELECT COUNT(*) AS cnt FROM sales {where_sql}", params).fetchone()["cnt"]
    )

    rows = conn.execute(
        f"""
        SELECT
            BillNo,
            Outlet_Name,
            Order_Datetime,
            "Group" AS menu_group,
            Order_Type,
            Item,
            Price,
            Quantity,
            Settlement,
            line_revenue
        FROM sales
        {where_sql}
        ORDER BY {sort_col} {sort_dir}, id {sort_dir}
        LIMIT ? OFFSET ?
        """,
        [*params, page_size, offset],
    ).fetchall()

    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": max(1, (total + page_size - 1) // page_size),
        "items": [
            {
                "BillNo": int(r["BillNo"]),
                "Outlet_Name": r["Outlet_Name"],
                "Order_Datetime": r["Order_Datetime"],
                "Group": r["menu_group"],
                "Order_Type": r["Order_Type"],
                "Item": r["Item"],
                "Price": int(r["Price"]),
                "Quantity": int(r["Quantity"]),
                "Settlement": r["Settlement"],
                "line_revenue": int(r["line_revenue"]),
            }
            for r in rows
        ],
    }


def iter_export_csv(conn: sqlite3.Connection, filters: FilterParams) -> Iterator[bytes]:
    """Stream filtered line items as UTF-8 CSV chunks without loading all rows into memory."""
    where_sql, params = build_where_clause(filters)
    cursor = conn.execute(
        f"""
        SELECT
            BillNo,
            Outlet_Name,
            Order_Datetime,
            "Group",
            Order_Type,
            Item,
            Price,
            Quantity,
            Settlement,
            Brand,
            line_revenue
        FROM sales
        {where_sql}
        ORDER BY Order_Datetime DESC, id DESC
        """,
        params,
    )

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "BillNo",
            "Outlet_Name",
            "Order_Datetime",
            "Group",
            "Order_Type",
            "Item",
            "Price",
            "Quantity",
            "Settlement",
            "Brand",
            "Line_Revenue",
        ]
    )
    yield buf.getvalue().encode("utf-8")

    while True:
        batch = cursor.fetchmany(2000)
        if not batch:
            break
        buf.seek(0)
        buf.truncate(0)
        for row in batch:
            writer.writerow(tuple(row))
        yield buf.getvalue().encode("utf-8")


def get_insights(conn: sqlite3.Connection, filters: FilterParams) -> list[str]:
    """Generate 4-6 rule-based, data-driven insights from the filtered dataset.

    Uses a single multi-dimensional rollup over order-invariant columns
    (Outlet_Name, Order_Type, order_month, order_hour) plus a top-item query
    so uncached latency stays well under 150 ms.
    """
    where_sql, params = build_where_clause(filters)
    rollup_rows = conn.execute(
        f"""
        SELECT
            Outlet_Name,
            Order_Type,
            order_month,
            order_hour,
            COUNT(DISTINCT BillNo) AS orders,
            COALESCE(SUM(line_revenue), 0) AS revenue
        FROM sales
        {where_sql}
        GROUP BY Outlet_Name, Order_Type, order_month, order_hour
        """,
        params,
    ).fetchall()

    if not rollup_rows:
        return ["No matching transactions found for the current filter selection."]

    total_rev = 0
    total_orders = 0
    outlet_agg: dict[str, list[int]] = {}
    ot_agg: dict[str, list[int]] = {}
    hour_agg: dict[int, list[int]] = {}
    month_agg: dict[str, list[int]] = {}

    for r in rollup_rows:
        rev = int(r["revenue"])
        orders = int(r["orders"])
        total_rev += rev
        total_orders += orders

        o_entry = outlet_agg.setdefault(r["Outlet_Name"], [0, 0])
        o_entry[0] += rev
        o_entry[1] += orders

        ot_entry = ot_agg.setdefault(r["Order_Type"], [0, 0])
        ot_entry[0] += rev
        ot_entry[1] += orders

        h_entry = hour_agg.setdefault(int(r["order_hour"]), [0, 0])
        h_entry[0] += rev
        h_entry[1] += orders

        m_entry = month_agg.setdefault(r["order_month"], [0, 0])
        m_entry[0] += rev
        m_entry[1] += orders

    insights: list[str] = []

    # 1. Top outlet & share
    top_outlet, (top_rev, top_ord) = max(outlet_agg.items(), key=lambda kv: kv[1][0])
    share = (top_rev / total_rev * 100) if total_rev > 0 else 0.0
    top_aov = (top_rev / top_ord) if top_ord > 0 else 0.0
    insights.append(
        f"{top_outlet} is the highest-grossing outlet at {_format_inr(top_rev)} "
        f"({share:.1f}% of revenue, ₹{top_aov:,.0f} AOV)."
    )

    # 2. Peak hour
    peak_hour, (peak_rev, peak_ord) = max(hour_agg.items(), key=lambda kv: kv[1][1])
    insights.append(
        f"Peak ordering hour is {peak_hour:02d}:00–{peak_hour:02d}:59 with "
        f"{peak_ord:,} orders ({_format_inr(peak_rev)})."
    )

    # 3. Order type share
    lead_ot, (ot_rev, ot_ord) = max(ot_agg.items(), key=lambda kv: kv[1][0])
    ot_share = (ot_ord / total_orders * 100) if total_orders > 0 else 0.0
    insights.append(
        f"{lead_ot} leads order volume at {ot_share:.1f}% "
        f"({ot_ord:,} orders, {_format_inr(ot_rev)})."
    )

    # 4. Top selling item
    top_items = get_top_items(conn, filters, limit=1, metric="revenue")
    if top_items:
        ti = top_items[0]
        insights.append(
            f"Top revenue item is {ti['item']} ({ti['group']}) generating "
            f"{_format_inr(ti['revenue'])} across {ti['units']:,} units."
        )

    # 5. Best month & MoM comparison (excluding trailing partial month if >=4 months)
    months_sorted = sorted(month_agg.items(), key=lambda kv: kv[0])
    if months_sorted:
        best_m, (best_rev, best_ord) = max(months_sorted, key=lambda kv: kv[1][0])
        insights.append(
            f"Best performing month is {best_m} with "
            f"{_format_inr(best_rev)} across {best_ord:,} orders."
        )
        if len(months_sorted) >= 4:
            prev_m, (prev_rev, _) = months_sorted[-3]
            curr_m, (curr_rev, _) = months_sorted[-2]
            if prev_rev > 0:
                pct = ((curr_rev - prev_rev) / prev_rev) * 100
                direction = "up" if pct >= 0 else "down"
                insights.append(
                    f"Latest full month ({curr_m}) revenue was {direction} "
                    f"{abs(pct):.1f}% vs {prev_m} "
                    f"({_format_inr(curr_rev)} vs {_format_inr(prev_rev)})."
                )

    return insights[:6]
