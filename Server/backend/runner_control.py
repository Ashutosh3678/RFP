"""
RFP Runner Control
Manages background execution of main.py workflow.
"""

import os
import subprocess
import signal
import psutil
from pathlib import Path
from typing import Dict, Any, Optional
from datetime import datetime

# Path to main.py
MAIN_PY = Path(__file__).parent.parent / "main.py"
LOG_FILE = Path(__file__).parent.parent / "runner.log"
PID_FILE = Path(__file__).parent.parent / ".runner.pid"

# Global process reference
_process: Optional[subprocess.Popen] = None


def start_runner(urls: list[str]) -> Dict[str, Any]:
    """
    Start the RFP analysis workflow in the background.
    
    Args:
        urls: List of RFP URLs to process
        
    Returns:
        Status dict with process info
    """
    global _process
    
    # Check if already running
    if _process and _process.poll() is None:
        return {
            "status": "running",
            "pid": _process.pid,
            "log_file": str(LOG_FILE),
            "message": "Runner already in progress"
        }
    
    # Check stale PID
    if PID_FILE.exists():
        try:
            with open(PID_FILE, "r") as f:
                old_pid = int(f.read().strip())
            if psutil.pid_exists(old_pid):
                return {
                    "status": "running",
                    "pid": old_pid,
                    "log_file": str(LOG_FILE),
                    "message": "Runner already in progress (from previous session)"
                }
        except:
            pass
        PID_FILE.unlink()
    
    try:
        # Store URLs in environment for main.py to read
        env = os.environ.copy()
        env["RFP_URLS"] = ",".join(urls)
        
        # Open log file (keep handle to avoid closing)
        log_fh = open(LOG_FILE, "w", buffering=1)
        
        # Start subprocess with Python executable
        import sys
        python_exe = sys.executable
        
        _process = subprocess.Popen(
            [python_exe, str(MAIN_PY)],
            stdout=log_fh,
            stderr=subprocess.STDOUT,
            env=env,
            cwd=str(MAIN_PY.parent),
            bufsize=1,
            universal_newlines=True
        )
        
        # Save PID
        with open(PID_FILE, "w") as f:
            f.write(str(_process.pid))
        
        return {
            "status": "started",
            "pid": _process.pid,
            "log_file": str(LOG_FILE),
            "message": "RFP analysis started successfully"
        }
    
    except Exception as e:
        return {
            "status": "error",
            "pid": None,
            "log_file": str(LOG_FILE),
            "message": f"Failed to start runner: {str(e)}"
        }


def get_status() -> Dict[str, Any]:
    """
    Check runner status.
    
    Returns:
        Status dict with process info
    """
    global _process
    
    # Check current process
    if _process and _process.poll() is None:
        return {
            "status": "running",
            "pid": _process.pid,
            "log_file": str(LOG_FILE),
            "is_running": True
        }
    
    # Check PID file
    if PID_FILE.exists():
        try:
            with open(PID_FILE, "r") as f:
                pid = int(f.read().strip())
            if psutil.pid_exists(pid):
                return {
                    "status": "running",
                    "pid": pid,
                    "log_file": str(LOG_FILE),
                    "is_running": True
                }
        except:
            pass
        PID_FILE.unlink()
    
    return {
        "status": "stopped",
        "pid": None,
        "log_file": str(LOG_FILE),
        "is_running": False
    }


def get_logs(lines: int = 200) -> Dict[str, Any]:
    """
    Get last N lines from log file.
    
    Args:
        lines: Number of lines to return
        
    Returns:
        Dict with log lines
    """
    if not LOG_FILE.exists():
        return {
            "lines": [],
            "log_file": str(LOG_FILE),
            "total_lines": 0
        }
    
    try:
        with open(LOG_FILE, "r") as f:
            all_lines = f.readlines()
        
        return {
            "lines": [line.rstrip() for line in all_lines[-lines:]],
            "log_file": str(LOG_FILE),
            "total_lines": len(all_lines)
        }
    except Exception as e:
        return {
            "lines": [f"Error reading logs: {str(e)}"],
            "log_file": str(LOG_FILE),
            "total_lines": 0
        }


def stop_runner() -> Dict[str, Any]:
    """
    Stop the runner gracefully.
    
    Returns:
        Status dict
    """
    global _process
    
    # Try to stop current process
    if _process and _process.poll() is None:
        try:
            _process.terminate()
            _process.wait(timeout=5)
            _process = None
            if PID_FILE.exists():
                PID_FILE.unlink()
            return {
                "status": "stopped",
                "message": "Runner stopped successfully"
            }
        except subprocess.TimeoutExpired:
            _process.kill()
            _process = None
            if PID_FILE.exists():
                PID_FILE.unlink()
            return {
                "status": "stopped",
                "message": "Runner forcefully killed"
            }
        except Exception as e:
            return {
                "status": "error",
                "message": f"Failed to stop runner: {str(e)}"
            }
    
    # Try to stop from PID file
    if PID_FILE.exists():
        try:
            with open(PID_FILE, "r") as f:
                pid = int(f.read().strip())
            
            if psutil.pid_exists(pid):
                proc = psutil.Process(pid)
                proc.terminate()
                proc.wait(timeout=5)
            
            PID_FILE.unlink()
            return {
                "status": "stopped",
                "message": "Runner stopped successfully"
            }
        except Exception as e:
            if PID_FILE.exists():
                PID_FILE.unlink()
            return {
                "status": "error",
                "message": f"Failed to stop runner: {str(e)}"
            }
    
    return {
        "status": "stopped",
        "message": "No runner process found"
    }
