import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, engine, ensure_schema
from .routers.language import router as language_router
from .routers.responses import router as responses_router
from .routers.rti import router as rti_router

Base.metadata.create_all(bind=engine)
ensure_schema()

app = FastAPI(
    title="RTI Navigator API",
    description="Deterministic RTI Act 2005 routing, drafting, quality verification, and filing API.",
    version="1.0.0",
)

cors_origins_raw = os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
cors_origins = [o.strip() for o in cors_origins_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(rti_router)
app.include_router(responses_router)
app.include_router(language_router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
