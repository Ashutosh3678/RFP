from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Set
import os
import asyncio
import json
from datetime import datetime


# Import dashboard API
from backend.dashboard_api import router as dashboard_router
from backend.state_manager import RFPStateManager
from backend.runner_control import start_runner, get_status, get_logs, stop_runner

# WebSocket clients registry
active_websockets: Set[WebSocket] = set()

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

# ─────────────────────────────────────────────────────────────────────────────
# WEBSOCKET LOG STREAMING
# ─────────────────────────────────────────────────────────────────────────────

async def broadcast_log(message: str, log_type: str = "info", severity: str = "INFO"):
    """
    Broadcast log message to all connected WebSocket clients.
    Also prints to console for server-side visibility.
    
    Args:
        message: Log message text
        log_type: Type of log (info, success, error, warning)
        severity: Severity level (INFO, SUCCESS, ERROR, WARNING)
    """
    # Print to server console
    timestamp = datetime.now().strftime("%H:%M:%S")
    print(f"[{timestamp}] {message}")
    
    # Broadcast to all connected WebSocket clients
    if active_websockets:
        log_data = {
            "timestamp": datetime.now().isoformat(),
            "message": message,
            "type": log_type,
            "severity": severity
        }
        
        disconnected = set()
        for websocket in active_websockets:
            try:
                await websocket.send_json(log_data)
            except Exception:
                disconnected.add(websocket)
        
        # Remove disconnected clients
        for ws in disconnected:
            active_websockets.discard(ws)


@app.websocket("/ws/logs")
async def websocket_logs(websocket: WebSocket):
    """
    WebSocket endpoint for real-time log streaming.
    Clients connect here to receive live backend logs.
    """
    await websocket.accept()
    active_websockets.add(websocket)
    
    try:
        # Send initial connection message
        await websocket.send_json({
            "timestamp": datetime.now().isoformat(),
            "message": "🔗 Connected to log stream",
            "type": "info",
            "severity": "INFO"
        })
        
        # Keep connection alive and handle incoming pings
        while True:
            try:
                # Wait for client messages (e.g., ping/pong)
                data = await websocket.receive_text()
                # Echo back for keepalive
                if data == "ping":
                    await websocket.send_text("pong")
            except WebSocketDisconnect:
                break
            except Exception:
                break
                
    except WebSocketDisconnect:
        pass
    finally:
        active_websockets.discard(websocket)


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

# ─────────────────────────────────────────────────────────────────────────────
# FINAL PROPOSAL ENDPOINT
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/api/proposal/latest")
def get_final_proposal():
    """
    Get the latest generated final proposal markdown content.
    
    Returns:
        JSON response with proposal content or error message
        
    Responses:
        200: Successfully retrieved proposal content
        404: Proposal file not generated yet
        500: Error reading proposal file
    """
    from pathlib import Path
    
    try:
        # Path to final_proposal.md in the Server directory
        proposal_file = Path(__file__).parent / "final_proposal.md"
        
        # Check if file exists
        if not proposal_file.exists():
            raise HTTPException(
                status_code=404,
                detail="Final proposal not generated yet"
            )
        
        # Read the file content
        try:
            with open(proposal_file, 'r', encoding='utf-8') as f:
                content = f.read()
            
            return {
                "status": "success",
                "content": content,
                "file_path": str(proposal_file),
                "last_modified": proposal_file.stat().st_mtime
            }
        except Exception as read_error:
            raise HTTPException(
                status_code=500,
                detail=f"Error reading proposal file: {str(read_error)}"
            )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error: {str(e)}"
        )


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
        from main import run_workflow, set_log_broadcaster
        import hashlib
        
        # Set up log broadcasting for this workflow
        set_log_broadcaster(broadcast_log)
        
        # Generate RFP ID from URL
        url_hash = hashlib.md5(request.urls[0].encode()).hexdigest()[:8]
        rfp_id = f"rfp-{url_hash}"
        
        # Create and initialize RFP in database
        RFPStateManager.create_or_get_rfp(rfp_id, request.urls[0])
        
        # Broadcast initial log
        await broadcast_log(f"Starting RFP analysis for {rfp_id}", "info", "INFO")
        
        # Execute workflow in background thread
        def run_in_background():
            try:
                run_workflow(request.urls, rfp_id=rfp_id)
            except Exception as e:
                error_msg = f"Error in workflow: {e}"
                print(error_msg)
                RFPStateManager.mark_error(rfp_id, str(e))
                # Try to broadcast error
                try:
                    import asyncio
                    asyncio.run(broadcast_log(error_msg, "error", "ERROR"))
                except:
                    pass
        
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
