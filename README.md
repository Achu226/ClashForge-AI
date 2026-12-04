# Clash of Clans AI War Room

Multi-agent Clash of Clans war strategy and village upgrade intelligence workspace built with React + Vite + TypeScript (frontend) and FastAPI + LangGraph + SQLite (backend).

## Architecture & Docs
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the complete architecture, API/WebSocket contracts, Pydantic schemas, and Ollama integration interface.

## AI Inference Modes

Configure via `.env` (see `.env.example`):
- **Demo / Mock Mode (default):** `COC_AI_MODE=mock` — deterministic simulated multi-agent output, explicitly labeled `DEMO MODE` in API responses and UI.
- **Local Ollama Mode (teammate integration):** `COC_AI_MODE=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_VISION_MODEL=<model>`, `OLLAMA_REASONING_MODEL=<model>`.

## Running Locally (Windows PowerShell)

### 1. Backend
```powershell
cd "F:\vit  hack\coc-ai-war-room\backend"
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```powershell
cd "F:\vit  hack\coc-ai-war-room\frontend"
npm run dev
```

## Running Tests & Builds

### Backend & LangGraph Tests
```powershell
cd "F:\vit  hack\coc-ai-war-room"
.\backend\.venv\Scripts\python.exe -m pytest -v tests
```

### Frontend Lint & Production Build
```powershell
cd "F:\vit  hack\coc-ai-war-room\frontend"
npm run lint
npm run build
```
