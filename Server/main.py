from dotenv import load_dotenv
import os
from agents.orchestrator import build_graph, print_report, save_report
from tools.mock_data import setup_vector_db

# Load environment variables
load_dotenv()

def run_workflow(urls: list[str], rfp_id: str = None) -> dict:
    """
    Execute the complete RFP analysis workflow.
    
    Args:
        urls: List of RFP URLs to analyze
        rfp_id: Optional RFP ID for tracking
        
    Returns:
        Final state dictionary containing analysis results
    """
    print("🚀 Initializing Agentic RFP Response System...")
    
    # 1. Setup Vector DB
    print("\n[1/4] Checking Vector Database...")
    setup_vector_db()
    print("✓ Vector DB initialized with electrical cable products")
    
    # 2. Build Agent Graph
    print(f"\n[2/4] Building Agent Graph...")
    app = build_graph()
    
    # 3. Run Workflow
    print(f"\n[3/4] Running Workflow...")
    print(f"   Processing {len(urls)} RFP source(s)...")
    initial_state = {"urls": urls}
    
    final_state = app.invoke(initial_state)
    
    print("\n[4/4] Workflow Complete. Generating Report...")
    print_report(final_state)
    save_report(final_state, "final_proposal.md")
    
    # Save proposal to database if rfp_id is provided
    if rfp_id:
        try:
            from backend.state_manager import RFPStateManager
            from agents.orchestrator import generate_report_content
            proposal_text = generate_report_content(final_state)
            RFPStateManager.update_proposal_text(rfp_id, proposal_text)
            print(f"✅ Proposal saved to database for RFP: {rfp_id}")
        except Exception as e:
            print(f"⚠️  Warning: Could not save proposal to database: {e}")
    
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
