import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import SessionLocal, engine
from models import Base, OAuthCredential
from routers import ai, applications, auth, metrics, settings, sync

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    import models as _models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    try:
        from utils.helpers import get_fernet

        get_fernet()
    except Exception as e:
        logger.error("ENCRYPTION_KEY invalid or missing: %s", e)

    db = SessionLocal()
    try:
        if not db.query(OAuthCredential).first():
            print(
                "\n[Gmail] Not connected. Open http://localhost:3000/#/settings "
                "or visit GET /api/auth/google (via http://localhost:3000/api/auth/google)\n"
            )
    finally:
        db.close()

    from services.scheduler_service import shutdown_scheduler, start_scheduler

    start_scheduler()
    yield
    shutdown_scheduler()


app = FastAPI(title="Job Application Tracker API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(applications.router)
app.include_router(metrics.router)
app.include_router(sync.router)
app.include_router(settings.router)
app.include_router(ai.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
