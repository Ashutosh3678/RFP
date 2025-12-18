# Backend-Frontend Integration Guide

## Backend Architecture

### Entry Point
- **File**: `Server/main.py`
- **Function**: `run_workflow(urls: list[str]) -> dict`
  - Initializes vector database
  - Builds agent graph (orchestrator)
  - Executes workflow through all agents
  - Returns final state

### API Server
- **File**: `Server/api.py`
- **Framework**: FastAPI
- **Port**: 8000 (default)
- **CORS**: Enabled for `http://localhost:5173` (Vite)

### Database
- **Type**: SQLite
- **Location**: `Server/rfp_state.db`
- **Manager**: `Server/backend/state_manager.py`
- **Auto-initialized**: On API startup

## API Endpoints

### 1. Start RFP Processing
**POST** `/api/control/start`

**Request Body:**
```json
{
  "urls": ["https://example.com/rfp.md"]
}
```

**Response:**
```json
{
  "status": "started",
  "pid": 12345,
  "log_file": "/path/to/runner.log",
  "message": "RFP analysis started successfully"
}
```

**Purpose**: Triggers backend workflow execution in background subprocess.

---

### 2. Get Processing Status
**GET** `/api/control/status`

**Response:**
```json
{
  "status": "running",
  "pid": 12345,
  "log_file": "/path/to/runner.log",
  "is_running": true
}
```

---

### 3. Get Processing Logs
**GET** `/api/control/logs?lines=200`

**Response:**
```json
{
  "lines": ["log line 1", "log line 2", ...],
  "log_file": "/path/to/runner.log",
  "total_lines": 500
}
```

---

### 4. Get All RFPs (Dashboard)
**GET** `/api/rfp/dashboard`

**Response:**
```json
{
  "rfps": [
    {
      "rfp_id": "rfp-abc123",
      "source_url": "https://example.com/rfp.md",
      "discovered_at": "2025-12-19T10:00:00Z",
      "status": "ready",
      "current_stage": "completed",
      "overall_confidence": 0.95,
      "sales_agent": {
        "status": "completed",
        "timestamp": "2025-12-19T10:01:00Z",
        "rfp_title": "Network Infrastructure RFP",
        "due_date": "2025-12-31",
        "summary": "RFP for fiber optic cables...",
        "products_required": "Fiber optic cables, connectors...",
        "testing_requirements": "Testing services needed...",
        "confidence_score": 0.98,
        "error": null
      },
      "technical_agent": {
        "status": "completed",
        "timestamp": "2025-12-19T10:05:00Z",
        "matched_skus": [
          {
            "sku_id": "OEM-FIBER-SM-144",
            "product_name": "144-Fiber Single Mode Cable",
            "rfp_requirement": "Single-mode fiber optic cable, 144 fibers",
            "confidence_score": 0.98,
            "justification": "Exact match for specifications",
            "gap_analysis": "No gaps identified",
            "is_new_mto": false
          }
        ],
        "unmapped_requirements": [],
        "confidence_score": 0.96,
        "error": null
      },
      "pricing_agent": {
        "status": "completed",
        "timestamp": "2025-12-19T10:08:00Z",
        "line_items": [
          {
            "description": "144-Fiber Single Mode Cable",
            "quantity": "5000 meters",
            "unit_cost": 12.50,
            "cost": 62500.00
          }
        ],
        "total_base_cost": 62500.00,
        "testing_costs": 5000.00,
        "logistics_costs": 2500.00,
        "total_estimated_quote": 70000.00,
        "assumptions": ["Volume pricing applied"],
        "confidence_score": 0.92,
        "error": null
      }
    }
  ],
  "processing_status": {
    "total": 1,
    "new": 0,
    "in_progress": 0,
    "ready": 1,
    "needs_review": 0
  },
  "timestamp": "2025-12-19T10:10:00Z"
}
```

---

### 5. Get Single RFP Details
**GET** `/api/rfp/{rfp_id}`

**Response:** Same structure as individual RFP object in dashboard endpoint.

---

## Frontend Integration Flow

### 1. User Clicks "Process RFP" (Home.jsx)
```javascript
// When button clicked:
const handleLaunch = async (e) => {
  e.preventDefault();
  
  // Navigate to processing page immediately
  navigate('/processing', { state: { url: rfpUrl } });
  
  // Trigger backend processing
  const response = await fetch('http://localhost:8000/api/control/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ urls: [rfpUrl] })
  });
};
```

### 2. Agents Page (AgentProcessing.jsx)
- **Displays**: Static UI showing agent progress animations
- **Polls Backend**: Every 3 seconds via `/api/rfp/dashboard`
- **Checks Completion**: When `status === 'ready'` or `current_stage === 'completed'`
- **Navigates**: To `/report?rfp={rfp_id}` when complete

```javascript
const checkBackendCompletion = async () => {
  const response = await fetch('http://localhost:8000/api/rfp/dashboard');
  const data = await response.json();
  const latestRfp = data.rfps[0];
  
  if (latestRfp.status === 'ready') {
    navigate(`/report?rfp=${latestRfp.rfp_id}`);
  }
};
```

### 3. Results Page (FinalResponse.jsx)
- **Fetches**: Complete RFP data via `/api/rfp/{rfp_id}`
- **Displays**: Final proposal with technical matches and pricing
- **Enables**: Download of final proposal

```javascript
const fetchRFPData = async () => {
  const response = await fetch(`http://localhost:8000/api/rfp/${rfpId}`);
  const data = await response.json();
  // Transform and display
};
```

## Agent Execution Flow

1. **Sales Agent** (`agents/sales_agent.py`)
   - Scrapes RFP URL
   - Extracts metadata (title, due date, requirements)
   - Stores in `selected_rfp` state field

2. **Technical Agent** (`agents/tech_agent.py`)
   - Reads `selected_rfp` from state
   - Queries vector database for product matches
   - Performs spec comparison with scoring
   - Stores in `technical_proposal` state field

3. **Pricing Agent** (`agents/pricing_agent.py`)
   - Reads `technical_proposal` from state
   - Calculates costs from pricing CSVs
   - Adds testing/logistics costs
   - Stores in `final_proposal` state field

## State Tracking

**Agent Wrapper** (`backend/agent_wrapper.py`):
- Wraps each agent execution
- Captures state before/after
- Stores in SQLite via `RFPStateManager`
- No modification to agent logic

**State Manager** (`backend/state_manager.py`):
- Thread-safe SQLite operations
- Tracks RFP processing stages
- Stores agent results as JSON

## Running the System

### Backend
```bash
cd Server
pip install -r requirements.txt
uvicorn api:app --reload --port 8000
```

### Frontend
```bash
cd RFP-frontend
npm install
npm run dev
```

## Environment Variables

**Backend** (`Server/.env`):
```env
GROQ_API_KEY=your_groq_api_key
OPENAI_API_KEY=your_openai_api_key  # if using OpenAI
ALLOW_REMOTE_START=true  # for remote API access
```

## Key Design Decisions

1. **No Real-time Streaming**: Agent progress UI is static/animated
2. **Polling for Completion**: Frontend polls every 3s to check if done
3. **Background Execution**: `main.py` runs as subprocess via `runner_control.py`
4. **Database-backed State**: All agent results persist in SQLite
5. **Static Agent UI**: No WebSocket/SSE complexity needed

## Troubleshooting

### Backend not starting
- Check Python version (3.10+)
- Verify all packages installed
- Check port 8000 is free

### Frontend can't connect
- Verify CORS is enabled in api.py
- Check backend is running on port 8000
- Inspect browser console for errors

### Agents not progressing
- Check `runner.log` for errors
- Verify environment variables set
- Check database file exists

### No data in results page
- Ensure RFP ID is correct
- Check `/api/rfp/{rfp_id}` endpoint
- Verify agents completed successfully
