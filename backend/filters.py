"""Shared filter parsing, validation, and parameterized WHERE builder."""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import HTTPException, Query
from pydantic import BaseModel, field_validator, model_validator


def _parse_csv_param(raw: str | None) -> tuple[str, ...]:
    if not raw:
        return ()
    items = sorted({part.strip() for part in raw.split(",") if part.strip()})
    return tuple(items)


class FilterParams(BaseModel):
    """Validated query filters shared across all analytics endpoints."""

    start_date: date | None = None
    end_date: date | None = None
    outlets: tuple[str, ...] = ()
    groups: tuple[str, ...] = ()
    order_types: tuple[str, ...] = ()
    settlements: tuple[str, ...] = ()

    @field_validator("outlets", "groups", "order_types", "settlements", mode="before")
    @classmethod
    def _coerce_tuple(cls, v: Any) -> tuple[str, ...]:
        if v is None:
            return ()
        if isinstance(v, str):
            return _parse_csv_param(v)
        if isinstance(v, (list, tuple, set)):
            return tuple(sorted({str(x).strip() for x in v if str(x).strip()}))
        raise ValueError("Invalid filter list")

    @model_validator(mode="after")
    def _check_date_order(self) -> "FilterParams":
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValueError("start_date must be <= end_date")
        return self

    def normalized_key(self) -> tuple[Any, ...]:
        return (
            self.start_date.isoformat() if self.start_date else None,
            self.end_date.isoformat() if self.end_date else None,
            self.outlets,
            self.groups,
            self.order_types,
            self.settlements,
        )


def get_filter_params(
    start_date: date | None = Query(default=None, description="Inclusive start date (YYYY-MM-DD)"),
    end_date: date | None = Query(default=None, description="Inclusive end date (YYYY-MM-DD)"),
    outlets: str | None = Query(default=None, description="Comma-separated Outlet_Name values"),
    groups: str | None = Query(default=None, description="Comma-separated Group values"),
    order_types: str | None = Query(default=None, description="Comma-separated Order_Type values"),
    settlements: str | None = Query(default=None, description="Comma-separated Settlement values"),
) -> FilterParams:
    """FastAPI dependency to parse and validate shared filter query params."""
    try:
        return FilterParams(
            start_date=start_date,
            end_date=end_date,
            outlets=outlets,
            groups=groups,
            order_types=order_types,
            settlements=settlements,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def build_where_clause(filters: FilterParams) -> tuple[str, list[Any]]:
    """Build a parameterized SQL WHERE clause from validated FilterParams.

    Never interpolates user values into SQL strings.
    """
    clauses: list[str] = []
    params: list[Any] = []

    if filters.start_date:
        clauses.append("order_date >= ?")
        params.append(filters.start_date.isoformat())

    if filters.end_date:
        clauses.append("order_date <= ?")
        params.append(filters.end_date.isoformat())

    multi_columns: list[tuple[str, tuple[str, ...]]] = [
        ("Outlet_Name", filters.outlets),
        ('"Group"', filters.groups),
        ("Order_Type", filters.order_types),
        ("Settlement", filters.settlements),
    ]
    for column_sql, values in multi_columns:
        if values:
            placeholders = ", ".join("?" for _ in values)
            clauses.append(f"{column_sql} IN ({placeholders})")
            params.extend(values)

    if not clauses:
        return "", []
    return "WHERE " + " AND ".join(clauses), params
