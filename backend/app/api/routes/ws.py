"""WebSocket endpoint for real-time multi-agent execution traces."""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.services.ws_manager import ws_manager

router = APIRouter(tags=["ws"])


@router.websocket("/ws/runs/{run_id}")
async def stream_run_traces(websocket: WebSocket, run_id: str) -> None:
    """Subscribe to live AgentTraceEvent messages for a given run_id."""
    await ws_manager.connect(run_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(run_id, websocket)
