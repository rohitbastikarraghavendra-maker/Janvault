# RTI Navigator

Guided Indian Right to Information (RTI Act, 2005) web application with a deterministic rules engine, curated 10-authority registry, 5 statutory pre-filing checks, 5-step guided filing wizard, and 30-day Section 19(1) First Appeal tracker.

## Architecture

- **`frontend/`** — React + TypeScript + Vite + Tailwind CSS SPA with dual-mode API abstraction (`src/services/api.ts`):
  - **Demo Mode (`VITE_DEMO_MODE=true`, default):** Runs the in-browser deterministic rules engine (`src/engine/*`), `localStorage` persistence (`mockApi.ts`), simulated OTP (`123456`), simulated ₹10 payment, and the Demo Date time-travel clock.
  - **Production / Full-Stack Mode (`VITE_DEMO_MODE=false`):** Connects seamlessly via `httpApi.ts` to the FastAPI + SQLAlchemy backend without altering any UI component.
- **`backend/`** — FastAPI + SQLAlchemy 2.0 (SQLite local dev / PostgreSQL via `DATABASE_URL`) + Pydantic v2 REST API with optional `OPENAI_API_KEY` / `GEMINI_API_KEY` Section 6 drafting and deterministic fallback.

## Running in Demo Mode (Frontend Only)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173/**.

## Running Full-Stack (FastAPI + Frontend)

1. Start the FastAPI backend:

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs are available at **http://localhost:8000/docs**.

2. Start the frontend pointing to FastAPI:

```bash
cd frontend
# Copy .env.example to .env and set VITE_DEMO_MODE=false
npm run dev
```

## Verification Commands

```bash
# Frontend typecheck, unit tests, and production build
cd frontend
npx tsc --noEmit
npx vitest run
npm run build

# Backend API and rules tests
cd ../backend
pytest
```

## Vercel Deployment (Demo Mode)

Import the repository in Vercel with Root Directory set to `frontend` and Framework Preset set to `Vite`. `frontend/vercel.json` handles SPA deep-link rewrites.
