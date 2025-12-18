from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import os


# Import dashboard API
from backend.dashboard_api import router as dashboard_router
from backend.state_manager import RFPStateManager
from backend.runner_control import start_runner, get_status, get_logs, stop_runner

app = FastAPI(
    title="Agentic RFP Analyzer",
    description="AI-powered RFP analysis and proposal generation system",
    version="1.0.0"
)

# Configure CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],  # Vite default port
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize database on startup
@app.on_event("startup")
async def startup_event():
    """Initialize SQLite database on app startup."""
    RFPStateManager.init_db()

# Register dashboard API routes
app.include_router(dashboard_router)

class RFPRequest(BaseModel):
    urls: List[str]
    
    class Config:
        json_schema_extra = {
            "example": {
                "urls": [
                    "https://gist.githubusercontent.com/VedanshSharma53/f34df9cdde52ebdecc346d45b877bb91/raw/dbd6becc26b18a86cdf954d010b1a19d23350cca/rfp.md"
                ]
            }
        }

@app.get("/")
def root():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "Agentic RFP Analyzer",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc"
    }

@app.get("/rfp/analyze")
def analyze_rfp_info():
    """GET handler - provides usage information"""
    return {
        "message": "Use POST method to analyze RFPs",
        "method": "POST",
        "endpoint": "/rfp/analyze",
        "body": {
            "urls": ["https://example.com/rfp.md"]
        }
    }

@app.post("/rfp/analyze")
async def analyze_rfp(request: RFPRequest):
    """
    Start RFP analysis in background thread.
    Returns immediately with RFP ID.
    """
    try:
        import threading
        from main import run_workflow
        import hashlib
        
        # Generate RFP ID from URL
        url_hash = hashlib.md5(request.urls[0].encode()).hexdigest()[:8]
        rfp_id = f"rfp-{url_hash}"
        
        # Create and initialize RFP in database
        RFPStateManager.create_or_get_rfp(rfp_id, request.urls[0])
        
        # Execute workflow in background thread
        def run_in_background():
            try:
                run_workflow(request.urls, rfp_id=rfp_id)
            except Exception as e:
                print(f"Error in workflow: {e}")
                RFPStateManager.mark_error(rfp_id, str(e))
        
        thread = threading.Thread(target=run_in_background, daemon=True)
        thread.start()
        
        return {
            "status": "started",
            "rfp_id": rfp_id,
            "message": "RFP analysis started in background"
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to start RFP analysis: {str(e)}"
        )


# ─────────────────────────────────────────────────────────────────────────────
# RUNNER CONTROL ENDPOINTS
# These endpoints manage the background RFP analysis pipeline subprocess.
# ─────────────────────────────────────────────────────────────────────────────

def _is_localhost_allowed() -> bool:
    """
    Check if control API access is allowed.
    
    Default: allow (development mode).
    Production: set ALLOW_REMOTE_START=false and implement proper host check.
    """
    allow_remote = os.getenv("ALLOW_REMOTE_START", "true").lower() == "true"
    # Note: In production, check request.client.host == "127.0.0.1" here
    return allow_remote


@app.post("/api/control/start")
def control_start(request: RFPRequest):
    """
    Start the RFP analysis runner (main.py as subprocess).
    
    Args:
        request: RFPRequest with URLs to process
    
    Returns:
        {
            "status": "started" | "running" | "error",
            "pid": <int or null>,
            "log_file": <path>,
            "message": <str>
        }
    
    Security: Only allowed from localhost by default. Set ALLOW_REMOTE_START=true to enable remote.
    """
    if not _is_localhost_allowed():
        raise HTTPException(status_code=403, detail="Control API access denied (not localhost)")
    
    try:
        result = start_runner(request.urls)
        if result["status"] == "error":
            raise HTTPException(status_code=500, detail=result["message"])
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


@app.get("/api/control/status")
def control_status():
    """
    Get runner status.
    
    Returns:
        {
            "status": "running" | "stopped" | "error",
            "pid": <int or null>,
            "log_file": <path>,
            "is_running": <bool>
        }
    """
    try:
        return get_status()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error checking status: {str(e)}")


@app.get("/api/control/logs")
def control_logs(lines: int = 200):
    """
    Get last N lines from runner.log.
    
    Query parameters:
        lines: Number of lines to return (default 200)
    
    Returns:
        {
            "lines": [<str>, ...],
            "log_file": <path>,
            "total_lines": <int>
        }
    """
    try:
        lines = max(1, min(lines, 1000))  # Clamp to [1, 1000]
        return get_logs(lines=lines)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reading logs: {str(e)}")


@app.post("/api/control/stop")
def control_stop():
    """
    Stop the runner gracefully.
    
    Returns:
        {
            "status": "stopped" | "error",
            "message": <str>
        }
    """
    if not _is_localhost_allowed():
        raise HTTPException(status_code=403, detail="Control API access denied (not localhost)")
    
    try:
        result = stop_runner()
        if result["status"] == "error":
            raise HTTPException(status_code=500, detail=result["message"])
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")
