"""Tests for filter builder, API endpoints (fixture DB), and real-data KPI reconciliation."""

from __future__ import annotations

from datetime import date
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.filters import FilterParams, build_where_clause
from backend.main import create_app
from etl.build_db import validate_and_transform, write_sqlite


def test_build_where_clause_empty() -> None:
    sql, params = build_where_clause(FilterParams())
    assert sql == ""
    assert params == []


def test_build_where_clause_parameterized() -> None:
    filters = FilterParams(
        start_date=date(2025, 7, 1),
        end_date=date(2025, 7, 31),
        outlets="Koramangala,HSR Layout",
        groups="Burgers",
        order_types="Delivery,Dine-In",
        settlements="ZomatoPay",
    )
    sql, params = build_where_clause(filters)
    assert sql.startswith("WHERE ")
    assert "order_date >= ?" in sql
    assert "order_date <= ?" in sql
    assert "Outlet_Name IN (?, ?)" in sql
    assert '"Group" IN (?)' in sql
    assert "Order_Type IN (?, ?)" in sql
    assert "Settlement IN (?)" in sql
    # Sorted alphabetically for deterministic cache keys
    assert params == [
        "2025-07-01",
        "2025-07-31",
        "HSR Layout",
        "Koramangala",
        "Burgers",
        "Delivery",
        "Dine-In",
        "ZomatoPay",
    ]


def test_filter_params_rejects_inverted_dates() -> None:
    with pytest.raises(ValueError, match="start_date"):
        FilterParams(start_date=date(2025, 8, 10), end_date=date(2025, 8, 1))


@pytest.fixture()
def fixture_client(tmp_path: Path) -> TestClient:
    raw = pd.DataFrame(
        [
            {
                "BillNo": 1001,
                "Outlet_Name": "Koramangala",
                "Order_Datetime": "01-07-2025 12:30:00",
                "Group": "Burgers",
                "Order_Type": "Dine-In",
                "Item": "Classic Burger",
                "Price": 200,
                "Quantity": 2,
                "Settlement": "Cash/Card/Coupon",
                "Brand": "Burger Town",
            },
            {
                "BillNo": 1001,
                "Outlet_Name": "Koramangala",
                "Order_Datetime": "01-07-2025 12:30:00",
                "Group": "Extras",
                "Order_Type": "Dine-In",
                "Item": "Free Dip",
                "Price": 0,
                "Quantity": 1,
                "Settlement": "Cash/Card/Coupon",
                "Brand": "Burger Town",
            },
            {
                "BillNo": 1002,
                "Outlet_Name": "HSR Layout",
                "Order_Datetime": "02-07-2025 20:15:00",
                "Group": "Drinks",
                "Order_Type": "Delivery",
                "Item": "Coke",
                "Price": 60,
                "Quantity": 3,
                "Settlement": "ZomatoPay",
                "Brand": "Burger Town",
            },
        ]
    )
    df_clean, _ = validate_and_transform(raw)
    db_path = tmp_path / "fixture.db"
    write_sqlite(df_clean, db_path)

    app = create_app(
        Settings(
            db_path=db_path,
            cors_origins=["*"],
            cache_ttl_seconds=60,
            static_dir=tmp_path / "no_static",
        )
    )
    return TestClient(app)


def test_fixture_summary_and_filters(fixture_client: TestClient) -> None:
    res = fixture_client.get("/api/summary")
    assert res.status_code == 200
    data = res.json()
    assert data["total_records"] == 3
    assert data["total_orders"] == 2
    assert data["total_revenue"] == 580  # 200*2 + 0*1 + 60*3
    assert data["total_units"] == 6
    assert data["avg_order_value"] == 290.0
    assert data["avg_items_per_order"] == 3.0
    assert data["top_outlet"] == "Koramangala"

    # Filtered by outlet
    res_filtered = fixture_client.get("/api/summary?outlets=HSR%20Layout")
    assert res_filtered.status_code == 200
    f_data = res_filtered.json()
    assert f_data["total_orders"] == 1
    assert f_data["total_revenue"] == 180

    # Empty result set
    res_empty = fixture_client.get("/api/summary?start_date=2026-01-01")
    assert res_empty.status_code == 200
    assert res_empty.json()["total_records"] == 0
    assert res_empty.json()["avg_order_value"] == 0.0


def test_fixture_endpoints_smoke(fixture_client: TestClient) -> None:
    for path in [
        "/health",
        "/api/meta",
        "/api/revenue-trend?granularity=day",
        "/api/by-outlet",
        "/api/by-group",
        "/api/by-order-type",
        "/api/by-settlement",
        "/api/top-items?limit=5&metric=quantity",
        "/api/hourly",
        "/api/heatmap",
        "/api/records?page=1&page_size=2&sort=Price&order=desc",
        "/api/insights",
    ]:
        resp = fixture_client.get(path)
        assert resp.status_code == 200, f"Failed on {path}: {resp.text}"

    csv_resp = fixture_client.get("/api/export.csv")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    lines = csv_resp.text.strip().splitlines()
    assert len(lines) == 4  # header + 3 rows


def test_real_data_kpi_reconciliation() -> None:
    """Verify SQLite API totals match direct pandas computation on data/raw/data.csv."""
    csv_path = Path("data/raw/data.csv")
    db_path = Path("data/sales.db")
    if not csv_path.exists() or not db_path.exists():
        pytest.skip("Real dataset or sales.db not present")

    df = pd.read_csv(csv_path)
    expected_rows = len(df)
    expected_orders = int(df["BillNo"].nunique())
    expected_revenue = int((df["Price"] * df["Quantity"]).sum())
    expected_units = int(df["Quantity"].sum())

    app = create_app(
        Settings(
            db_path=db_path,
            cors_origins=["*"],
            cache_ttl_seconds=60,
            static_dir=Path("frontend/dist"),
        )
    )
    client = TestClient(app)
    res = client.get("/api/summary")
    assert res.status_code == 200
    summary = res.json()

    assert summary["total_records"] == expected_rows == 300_000
    assert summary["total_orders"] == expected_orders == 110_478
    assert summary["total_revenue"] == expected_revenue == 69_480_952
    assert summary["total_units"] == expected_units == 434_448
