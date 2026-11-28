"""Idempotent ETL script: loads raw Burger Town sales CSV/XLSX into indexed SQLite."""

from __future__ import annotations

import argparse
import sqlite3
import time
from pathlib import Path

import pandas as pd

EXPECTED_COLUMNS = [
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
]


def resolve_input_path(explicit_input: str | None) -> Path:
    """Resolve input dataset path, preferring data/raw/data.csv with xlsx fallback."""
    if explicit_input:
        p = Path(explicit_input)
        if not p.exists():
            raise FileNotFoundError(f"Input file not found: {p}")
        return p

    candidates = [
        Path("data/raw/data.csv"),
        Path("data/raw/data.xlsx"),
        Path("data.xlsx"),
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    raise FileNotFoundError(
        "No dataset found. Expected data/raw/data.csv (or data.xlsx fallback)."
    )


def load_raw_dataframe(input_path: Path) -> pd.DataFrame:
    """Load CSV or XLSX into a pandas DataFrame."""
    suffix = input_path.suffix.lower()
    if suffix == ".csv":
        return pd.read_csv(input_path)
    if suffix in {".xlsx", ".xls"}:
        return pd.read_excel(input_path, sheet_name="Sheet1")
    raise ValueError(f"Unsupported file format: {suffix}")


def parse_order_datetime(series: pd.Series) -> pd.Series:
    """Parse Order_Datetime supporting both native datetimes and DD-MM-YYYY HH:MM:SS strings."""
    if pd.api.types.is_datetime64_any_dtype(series):
        return series
    try:
        return pd.to_datetime(series, format="%d-%m-%Y %H:%M:%S")
    except (ValueError, TypeError):
        return pd.to_datetime(series, dayfirst=True)


def validate_and_transform(df: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, object]]:
    """Validate raw data quality and derive normalized columns."""
    missing_cols = [c for c in EXPECTED_COLUMNS if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing expected columns: {missing_cols}")

    df = df[EXPECTED_COLUMNS].copy()

    null_counts = df.isnull().sum().to_dict()
    total_nulls = int(sum(null_counts.values()))
    duplicate_rows = int(df.duplicated().sum())

    parsed_dt = parse_order_datetime(df["Order_Datetime"])
    if parsed_dt.isnull().any():
        bad_count = int(parsed_dt.isnull().sum())
        raise ValueError(f"Failed to parse {bad_count} Order_Datetime values")

    df["Price"] = pd.to_numeric(df["Price"], errors="raise").astype("int64")
    df["Quantity"] = pd.to_numeric(df["Quantity"], errors="raise").astype("int64")
    df["BillNo"] = pd.to_numeric(df["BillNo"], errors="raise").astype("int64")

    neg_prices = int((df["Price"] < 0).sum())
    non_pos_qty = int((df["Quantity"] <= 0).sum())
    zero_price_rows = int((df["Price"] == 0).sum())
    if neg_prices > 0 or non_pos_qty > 0:
        raise ValueError(
            f"Invalid numeric values: negative prices={neg_prices}, quantity<=0={non_pos_qty}"
        )

    # Normalized derived columns
    df["Order_Datetime"] = parsed_dt.dt.strftime("%Y-%m-%d %H:%M:%S")
    df["order_date"] = parsed_dt.dt.strftime("%Y-%m-%d")
    df["order_hour"] = parsed_dt.dt.hour.astype("int64")
    df["order_month"] = parsed_dt.dt.strftime("%Y-%m")
    df["day_of_week"] = parsed_dt.dt.day_of_week.astype("int64")  # 0=Mon .. 6=Sun
    df["line_revenue"] = (df["Price"] * df["Quantity"]).astype("int64")

    report: dict[str, object] = {
        "row_count": int(len(df)),
        "distinct_bills": int(df["BillNo"].nunique()),
        "total_nulls": total_nulls,
        "duplicate_rows": duplicate_rows,
        "negative_prices": neg_prices,
        "non_positive_quantities": non_pos_qty,
        "zero_price_rows": zero_price_rows,
        "min_date": str(df["order_date"].min()),
        "max_date": str(df["order_date"].max()),
        "total_revenue": int(df["line_revenue"].sum()),
        "total_units": int(df["Quantity"].sum()),
        "outlets": sorted(df["Outlet_Name"].unique().tolist()),
        "groups": sorted(df["Group"].unique().tolist()),
        "order_types": sorted(df["Order_Type"].unique().tolist()),
        "settlements": sorted(df["Settlement"].unique().tolist()),
        "brands": sorted(df["Brand"].unique().tolist()),
        "distinct_items": int(df["Item"].nunique()),
    }
    return df, report


def write_sqlite(df: pd.DataFrame, db_path: Path) -> None:
    """Write normalized DataFrame to SQLite with indexes (idempotent)."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = db_path.with_suffix(".db.tmp")
    if tmp_path.exists():
        tmp_path.unlink()

    conn = sqlite3.connect(tmp_path)
    try:
        conn.execute("DROP TABLE IF EXISTS sales")
        conn.execute(
            """
            CREATE TABLE sales (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                BillNo INTEGER NOT NULL,
                Outlet_Name TEXT NOT NULL,
                Order_Datetime TEXT NOT NULL,
                "Group" TEXT NOT NULL,
                Order_Type TEXT NOT NULL,
                Item TEXT NOT NULL,
                Price INTEGER NOT NULL,
                Quantity INTEGER NOT NULL,
                Settlement TEXT NOT NULL,
                Brand TEXT NOT NULL,
                order_date TEXT NOT NULL,
                order_hour INTEGER NOT NULL,
                order_month TEXT NOT NULL,
                day_of_week INTEGER NOT NULL,
                line_revenue INTEGER NOT NULL
            )
            """
        )

        df.to_sql("sales", conn, if_exists="append", index=False, chunksize=10000)

        # Single-column & composite indexes for fast filtered aggregations
        indexes = [
            "CREATE INDEX idx_sales_order_date ON sales(order_date)",
            "CREATE INDEX idx_sales_outlet ON sales(Outlet_Name)",
            'CREATE INDEX idx_sales_group ON sales("Group")',
            "CREATE INDEX idx_sales_order_type ON sales(Order_Type)",
            "CREATE INDEX idx_sales_settlement ON sales(Settlement)",
            "CREATE INDEX idx_sales_bill_no ON sales(BillNo)",
            "CREATE INDEX idx_sales_date_outlet ON sales(order_date, Outlet_Name)",
        ]
        for idx_sql in indexes:
            conn.execute(idx_sql)

        conn.execute("ANALYZE")
        conn.commit()
    finally:
        conn.close()

    tmp_path.replace(db_path)


def print_report(report: dict[str, object], db_path: Path, elapsed_s: float) -> None:
    """Print a structured data-quality and build report."""
    size_mb = db_path.stat().st_size / (1024 * 1024)
    print("=" * 60)
    print("Burger Town ETL Data-Quality Report")
    print("=" * 60)
    print(f"Rows loaded         : {report['row_count']:,}")
    print(f"Distinct BillNo     : {report['distinct_bills']:,}")
    print(f"Null values         : {report['total_nulls']}")
    print(f"Duplicate rows      : {report['duplicate_rows']}")
    print(f"Negative prices     : {report['negative_prices']}")
    print(f"Non-positive qty    : {report['non_positive_quantities']}")
    print(f"Zero-price rows     : {report['zero_price_rows']:,} (free add-ons)")
    print(f"Date range          : {report['min_date']} -> {report['max_date']}")
    print(f"Total revenue (INR) : {report['total_revenue']:,}")
    print(f"Total units sold    : {report['total_units']:,}")
    print(f"Brands              : {report['brands']}")
    print(f"Outlets ({len(report['outlets'])})         : {report['outlets']}")
    print(f"Groups ({len(report['groups'])})          : {report['groups']}")
    print(f"Order types ({len(report['order_types'])})     : {report['order_types']}")
    print(f"Settlements ({len(report['settlements'])})     : {report['settlements']}")
    print(f"Distinct items      : {report['distinct_items']}")
    print(f"SQLite output       : {db_path} ({size_mb:.2f} MB)")
    print(f"Elapsed             : {elapsed_s:.2f}s")
    print("=" * 60)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build indexed SQLite DB from raw sales data.")
    parser.add_argument("--input", default=None, help="Optional path to raw CSV or XLSX.")
    parser.add_argument("--output", default="data/sales.db", help="Output SQLite DB path.")
    args = parser.parse_args()

    t0 = time.perf_counter()
    input_path = resolve_input_path(args.input)
    df_raw = load_raw_dataframe(input_path)
    df_clean, report = validate_and_transform(df_raw)
    db_path = Path(args.output)
    write_sqlite(df_clean, db_path)
    elapsed = time.perf_counter() - t0
    print_report(report, db_path, elapsed)


if __name__ == "__main__":
    main()
