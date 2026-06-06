import uvicorn
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from backend.app.core.config import settings
from backend.app.core.database import engine, Base
from backend.app.services.socket_server import socket_app

# Import modular API routes
from backend.app.api.auth import router as auth_router
from backend.app.api.sms import router as sms_router
from backend.app.api.chat import router as chat_router
from backend.app.api.calls import router as calls_router
from backend.app.api.payments import router as payments_router
from backend.app.api.users import router as users_router
from backend.app.api.ai import router as ai_router
from backend.app.api.admin import router as admin_router

# Initialize FastAPI App
app = FastAPI(
    title="TextPlus Premium API Gateway",
    description="Scalable full-stack backend exposing JWT authentication, real-time messaging, WebRTC calling signaling, and virtual SMS provider services.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Async Database Bootstrapping on App Startup
@app.on_event("startup")
async def startup_event():
    print("Initializing Database tables bootstrapping...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("Database tables initialized successfully.")

# Expose quick health checks
@app.get("/health", tags=["System Health Checks"])
async def health_check():
    return {
        "status": "healthy",
        "debug_mode": settings.DEBUG,
        "database": settings.DATABASE_URL.split(":")[0],
        "sms_provider_status": "mock" if not settings.TWILIO_ACCOUNT_SID else "live"
    }

# Register Modular Routers
app.include_router(auth_router)
app.include_router(sms_router)
app.include_router(chat_router)
app.include_router(calls_router)
app.include_router(payments_router)
app.include_router(users_router)
app.include_router(ai_router)
app.include_router(admin_router)

# Mount Socket.IO real-time server onto the FastAPI ASGI app pipeline
app.mount("/", socket_app)

# Global Exception overrides
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"CRITICAL: Unhandled global exception caught: {str(exc)}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal system error has occurred. Our engineers have been alerted."}
    )

if __name__ == "__main__":
    uvicorn.run(
        "backend.app.main:app",
        host="0.0.0.0",
        port=settings.PORT,
        reload=settings.DEBUG
    )
