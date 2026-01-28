from fastapi import APIRouter

from .auth import router as auth_router
from .users import router as users_router
from .wallets import router as wallets_router
from .transactions import router as transactions_router
from .market import router as market_router

# =============================================================================
#  API Endpoints
# =============================================================================


api_router = APIRouter()

### Default Routes ###


@api_router.get("/")
def read_root():
    return {"message": "Welcome to Stonks API!"}


@api_router.get("/health")
def health_check():
    return {"status": "ok"}


### Include Routes ###

api_router.include_router(auth_router, tags=["Authentication"])
api_router.include_router(users_router, tags=["Users"])
api_router.include_router(wallets_router, tags=["Wallets"])
api_router.include_router(transactions_router, tags=["Transactions"])
api_router.include_router(market_router, tags=["Market Data"])
