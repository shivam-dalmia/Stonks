"""
This is the main entrypoint to start the backend server.
"""

import os
import logging
from contextlib import asynccontextmanager

from dotenv import load_dotenv

from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware
from fastapi.middleware.cors import CORSMiddleware

from .routes import api_router
from .jobs.scheduler import JobScheduler
from .jobs.jobs_config import register_all_jobs
from .stock_config import get_tracked_symbols
from .cache import day_cache
from .StockClient.stockclient import StockClient
from .database import stonks_database
from .jobs.bootstrap_bars import bootstrap_bars

# Configure logging
logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

# Load environment
load_dotenv()

# Database prechecks
# None for now :)

# Job scheduler setup
job_scheduler = JobScheduler()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Handle startup and shutdown of the FastAPI app.

    logger.info("Starting up Stock Portfolio API...")

    tracked_symbols = get_tracked_symbols()
    logger.info(
        f"Tracking {len(tracked_symbols)} symbols: {', '.join(tracked_symbols[:5])}..."
    )

    try:
        alpaca_client = StockClient()
        logger.info("Alpaca client initialized successfully")
    except Exception as e:
        logger.error(f"Failed to initialize Alpaca client: {e}")
        alpaca_client = None

    dependencies = {
        "day_cache": day_cache,
        "alpaca_client": alpaca_client,
        "symbols": tracked_symbols,
    }

    if alpaca_client:
        try:
            logger.info("Bootstrapping bars database...")
            bootstrap_bars(alpaca_client, day_cache=day_cache)
            logger.info("Bootstrap completed successfully")
        except Exception as e:
            logger.error(f"Error during bootstrap: {e}")
    else:
        logger.warning("Skipping bootstrap. Alpaca client not available")

    try:
        register_all_jobs(job_scheduler, dependencies)
        job_scheduler.start()
        logger.info("Job scheduler initialization complete")
    except Exception as e:
        logger.error(f"Failed to initialize job scheduler: {e}")

    logger.info("Application startup complete")

    yield

    logger.info("Shutting down Stock Portfolio API...")

    try:
        job_scheduler.shutdown()
        logger.info("Job scheduler stopped successfully")
    except Exception as e:
        logger.error(f"Error during job scheduler shutdown: {e}")

    logger.info("Application shutdown complete")


# =============================================================================
#  FastAPI App Setup
# =============================================================================
app = FastAPI(
    title="Stock Portfolio API",
    description="An API to retrieve stock pricing information and manage user portfolios.",
    version="1.0.0",
    lifespan=lifespan,  # Add lifecycle manager
)

origins = [
    "http://localhost",  # Default if running locally
    "http://localhost:8000",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

# Add SessionMiddleware for session support
app.add_middleware(SessionMiddleware, secret_key=os.environ.get("SESSION_SECRET"))

# All CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Expose the shared Bigtable-backed database to routes
app.state.stonks_db = stonks_database

# Include routes
app.include_router(api_router)
