from dotenv import load_dotenv
import os
import sys
from agents.orchestrator import build_graph, print_report, save_report
from tools.mock_data import setup_vector_db

# Load environment variables
load_dotenv()

# Log broadcaster function
_log_broadcast_callback = None

def set_log_broadcaster(callback):
    """Set the log broadcast callback for WebSocket streaming."""
    global _log_broadcast_callback
    _log_broadcast_callback = callback

def log_message(message: str, log_type: str = "info", severity: str = "INFO"):
    """
    Log a message to console and broadcast to WebSocket clients.
    
    Args:
        message: Log message text
        log_type: Type of log (info, success, error, warning)
        severity: Severity level (INFO, SUCCESS, ERROR, WARNING)
    """
    timestamp = __import__('datetime').datetime.now().strftime("%H:%M:%S")
    print(f"[{timestamp}] {message}")
    
    # Broadcast to WebSocket if callback is set
    if _log_broadcast_callback:
        try:
            import asyncio
            loop = asyncio.get_event_loop()
            if loop.is_running():
                asyncio.create_task(_log_broadcast_callback(message, log_type, severity))
            else:
                # If no loop is running, create one
                try:
                    asyncio.run(_log_broadcast_callback(message, log_type, severity))
                except RuntimeError:
                    pass
        except Exception:
            pass  # Fail silently if broadcasting fails

def run_workflow(urls: list[str], rfp_id: str = None) -> dict:
    """
    Execute the complete RFP analysis workflow.
    
    Args:
        urls: List of RFP URLs to analyze
        rfp_id: Optional RFP ID for tracking
        
    Returns:
        Final state dictionary containing analysis results
    """
    log_message("🚀 Initializing Agentic RFP Response System...", "info", "INFO")
    
    # 1. Setup Vector DB
    log_message("[1/4] Checking Vector Database...", "info", "INFO")
    setup_vector_db()
    log_message("✓ Vector DB initialized with electrical cable products", "success", "SUCCESS")
    
    # 2. Build Agent Graph
    log_message("[2/4] Building Agent Graph...", "info", "INFO")
    app = build_graph()
    log_message("✓ Agent graph built successfully", "success", "SUCCESS")
    
    # 3. Run Workflow
    log_message("[3/4] Running Workflow...", "info", "INFO")
    log_message(f"Processing {len(urls)} RFP source(s)...", "info", "INFO")
    initial_state = {"urls": urls}
    
    final_state = app.invoke(initial_state)
    
    log_message("[4/4] Workflow Complete. Generating Report...", "success", "SUCCESS")
    print_report(final_state)
    save_report(final_state, "final_proposal.md")
    
    # Save proposal to database if rfp_id is provided
    if rfp_id:
        try:
            from backend.state_manager import RFPStateManager
            from agents.orchestrator import generate_report_content
            proposal_text = generate_report_content(final_state)
            RFPStateManager.update_proposal_text(rfp_id, proposal_text)
            log_message(f"✅ Proposal saved to database for RFP: {rfp_id}", "success", "SUCCESS")
        except Exception as e:
            log_message(f"⚠️  Warning: Could not save proposal to database: {e}", "warning", "WARNING")
    
    log_message("✅ RFP Analysis Complete!", "success", "SUCCESS")
    return final_state

def main():
    """CLI entry point"""
    # Check for URLs from environment (when run via API)
    env_urls = os.getenv("RFP_URLS", "")
    if env_urls:
        urls = [url.strip() for url in env_urls.split(",") if url.strip()]
    else:
        # Default URL for CLI usage
        urls = [
            "https://gist.githubusercontent.com/VedanshSharma53/f34df9cdde52ebdecc346d45b877bb91/raw/dbd6becc26b18a86cdf954d010b1a19d23350cca/rfp.md"
        ]
    
    try:
        run_workflow(urls)
    except Exception as e:
        print(f"\n❌ Execution Error: {e}")

if __name__ == "__main__":
    main()
