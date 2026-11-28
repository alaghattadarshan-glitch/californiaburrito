"""FastAPI application entrypoint for Burger Town Sales Analytics."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from backend import queries
from backend.cache import TTLLRUCache
from backend.config import Settings, get_settings
from backend.db import get_readonly_connection
from backend.filters import FilterParams, get_filter_params


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()
    cache = TTLLRUCache(maxsize=512, ttl_seconds=cfg.cache_ttl_seconds)

    app = FastAPI(
        title="Burger Town – Sales Analytics API",
        version="1.0.0",
        description="SQL-backed analytics API over 300,000 restaurant POS line items.",
    )

    app.add_middleware(GZipMiddleware, minimum_size=500)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=False,
        allow_methods=["GET"],
        allow_headers=["*"],
    )

    def _cached_query(
        endpoint: str,
        filters: FilterParams | None,
        extra: tuple[Any, ...],
        fn: Callable[[Any], Any],
    ) -> Any:
        key = (endpoint, filters.normalized_key() if filters else None, extra)
        hit = cache.get(key)
        if hit is not None:
            return hit
        with get_readonly_connection(cfg.db_path) as conn:
            result = fn(conn)
        cache.set(key, result)
        return result

    @app.get("/health")
    def health(response: Response) -> dict[str, str]:
        response.headers["Cache-Control"] = "no-store"
        with get_readonly_connection(cfg.db_path) as conn:
            conn.execute("SELECT 1").fetchone()
        return {"status": "ok"}

    @app.get("/api/meta")
    def meta(response: Response) -> dict[str, Any]:
        response.headers["Cache-Control"] = "public, max-age=86400"
        return _cached_query("meta", None, (), queries.get_meta)

    @app.get("/api/summary")
    def summary(
        response: Response,
        filters: FilterParams = Depends(get_filter_params),
    ) -> dict[str, Any]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query("summary", filters, (), lambda c: queries.get_summary(c, filters))

    @app.get("/api/revenue-trend")
    def revenue_trend(
        response: Response,
        granularity: Literal["day", "week", "month"] = Query(default="month"),
        filters: FilterParams = Depends(get_filter_params),
    ) -> list[dict[str, Any]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query(
            "revenue-trend",
            filters,
            (granularity,),
            lambda c: queries.get_revenue_trend(c, filters, granularity),
        )

    @app.get("/api/by-outlet")
    def by_outlet(
        response: Response,
        filters: FilterParams = Depends(get_filter_params),
    ) -> list[dict[str, Any]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query("by-outlet", filters, (), lambda c: queries.get_by_outlet(c, filters))

    @app.get("/api/by-group")
    def by_group(
        response: Response,
        filters: FilterParams = Depends(get_filter_params),
    ) -> list[dict[str, Any]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query("by-group", filters, (), lambda c: queries.get_by_group(c, filters))

    @app.get("/api/by-order-type")
    def by_order_type(
        response: Response,
        filters: FilterParams = Depends(get_filter_params),
    ) -> list[dict[str, Any]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query(
            "by-order-type", filters, (), lambda c: queries.get_by_order_type(c, filters)
        )

    @app.get("/api/by-settlement")
    def by_settlement(
        response: Response,
        filters: FilterParams = Depends(get_filter_params),
    ) -> list[dict[str, Any]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query(
            "by-settlement", filters, (), lambda c: queries.get_by_settlement(c, filters)
        )

    @app.get("/api/top-items")
    def top_items(
        response: Response,
        limit: int = Query(default=10, ge=1, le=50),
        metric: Literal["revenue", "quantity"] = Query(default="revenue"),
        filters: FilterParams = Depends(get_filter_params),
    ) -> list[dict[str, Any]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query(
            "top-items",
            filters,
            (limit, metric),
            lambda c: queries.get_top_items(c, filters, limit, metric),
        )

    @app.get("/api/hourly")
    def hourly(
        response: Response,
        filters: FilterParams = Depends(get_filter_params),
    ) -> list[dict[str, Any]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query("hourly", filters, (), lambda c: queries.get_hourly(c, filters))

    @app.get("/api/heatmap")
    def heatmap(
        response: Response,
        filters: FilterParams = Depends(get_filter_params),
    ) -> list[dict[str, Any]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query("heatmap", filters, (), lambda c: queries.get_heatmap(c, filters))

    @app.get("/api/records")
    def records(
        response: Response,
        page: int = Query(default=1, ge=1),
        page_size: int = Query(default=25, ge=1, le=100),
        sort: str = Query(default="Order_Datetime"),
        order: Literal["asc", "desc"] = Query(default="desc"),
        filters: FilterParams = Depends(get_filter_params),
    ) -> dict[str, Any]:
        if sort not in queries.SORT_COLUMN_MAP:
            raise HTTPException(status_code=422, detail=f"Invalid sort column: {sort}")
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        return _cached_query(
            "records",
            filters,
            (page, page_size, sort, order),
            lambda c: queries.get_records(c, filters, page, page_size, sort, order),
        )

    @app.get("/api/insights")
    def insights(
        response: Response,
        filters: FilterParams = Depends(get_filter_params),
    ) -> dict[str, list[str]]:
        response.headers["Cache-Control"] = f"public, max-age={cfg.cache_ttl_seconds}"
        items = _cached_query("insights", filters, (), lambda c: queries.get_insights(c, filters))
        return {"insights": items}

    @app.get("/api/export.csv")
    def export_csv(filters: FilterParams = Depends(get_filter_params)) -> StreamingResponse:
        def _stream():
            with get_readonly_connection(cfg.db_path) as conn:
                yield from queries.iter_export_csv(conn, filters)

        return StreamingResponse(
            _stream(),
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="burger-town-sales.csv"',
                "Cache-Control": "no-store",
            },
        )

    # Serve built React SPA when static_dir exists (production / Docker single-service mode)
    static_dir = Path(cfg.static_dir)
    if static_dir.exists() and (static_dir / "index.html").exists():
        assets_dir = static_dir / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str) -> FileResponse:
            if full_path.startswith("api/") or full_path == "health":
                raise HTTPException(status_code=404, detail="Not found")
            candidate = static_dir / full_path
            if full_path and candidate.exists() and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(static_dir / "index.html")

    return app


app = create_app()
