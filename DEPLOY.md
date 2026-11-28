# Deployment Guide

This project packages the React SPA and FastAPI backend into a **single Docker service** so there is one URL, no cross-origin headaches, and zero runtime ETL overhead (`data/sales.db` is built during `docker build` from `data/raw/data.csv`).

---

## Option 1: Deploy to Render (Recommended)

1. Push this repository to a **public GitHub repository**.
2. Sign in to [Render](https://render.com) and click **New + -> Blueprint**.
3. Connect your GitHub repository. Render will automatically detect `render.yaml` and configure the Docker web service (`burger-town-analytics`).
4. Click **Apply** and wait for the Docker build (builds `frontend/dist` and runs `etl/build_db.py` in ~1–2 minutes).
5. Once live, copy the generated `https://<service-name>.onrender.com` URL and paste it into `README.md` (`DEPLOYED_URL`).

> **Note:** Render injects `PORT` automatically. The `Dockerfile` `CMD` binds `uvicorn` to `0.0.0.0:${PORT:-8000}`.

---

## Option 2: Deploy to Railway (Alternative)

1. Push this repository to GitHub.
2. In [Railway](https://railway.app), click **New Project -> Deploy from GitHub repo** and select the repository.
3. Railway automatically detects the root `Dockerfile`.
4. Add environment variables (optional, defaults work out of the box):
   - `DB_PATH=data/sales.db`
   - `CORS_ORIGINS=*`
   - `CACHE_TTL_SECONDS=300`
5. Generate a public domain under **Settings -> Networking -> Generate Domain**.

---

## Post-Deploy Smoke Test Checklist

Replace `<URL>` with your live deployment URL:

1. **Health check**:
   ```bash
   curl -fsS <URL>/health
   # Expected: {"status":"ok"}
   ```
2. **KPI reconciliation**:
   ```bash
   curl -fsS <URL>/api/summary
   # Expected: total_records=300000, total_orders=110478, total_revenue=69480952
   ```
3. **UI load**: Open `<URL>/` in a browser — verify KPI cards (`₹6.95 Cr`), all 7 charts, Automated Insights, and the paginated Transaction Line Items table render cleanly.
4. **CSV export**: Click **Export CSV** in the header and confirm `burger-town-sales.csv` downloads.
