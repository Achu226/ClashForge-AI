"""WebSocket connection manager for streaming real-time LangGraph agent trace events."""

from collections import defaultdict, deque

from fastapi import WebSocket

from app.schemas.common import AgentTraceEvent


class TraceWebSocketManager:
    """Broadcasts AgentTraceEvent updates per run_id and buffers recent traces."""

    def __init__(self, max_buffered_runs: int = 100) -> None:
        self._connections: dict[str, set[WebSocket]] = defaultdict(set)
        self._history: dict[str, list[dict]] = {}
        self._run_order: deque[str] = deque(maxlen=max_buffered_runs)

    async def connect(self, run_id: str, websocket: WebSocket) -> None:
        """Accept WebSocket connection and replay any buffered events for run_id."""
        await websocket.accept()
        self._connections[run_id].add(websocket)
        for event in self._history.get(run_id, []):
            await websocket.send_json(event)

    def disconnect(self, run_id: str, websocket: WebSocket) -> None:
        """Remove closed WebSocket connection."""
        conns = self._connections.get(run_id)
        if not conns:
            return
        conns.discard(websocket)
        if not conns:
            self._connections.pop(run_id, None)

    async def emit(self, event: AgentTraceEvent) -> None:
        """Buffer event and broadcast to any active subscribers for event.run_id."""
        payload = event.model_dump(mode="json")
        if event.run_id not in self._history:
            if len(self._run_order) == self._run_order.maxlen:
                oldest = self._run_order.popleft()
                self._history.pop(oldest, None)
            self._run_order.append(event.run_id)
            self._history[event.run_id] = []
        self._history[event.run_id].append(payload)

        dead: list[WebSocket] = []
        for ws in list(self._connections.get(event.run_id, set())):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(event.run_id, ws)

    async def notify(self, kind: str) -> None:
        """Tell every open /ws/live page that something changed ("hud", "review", "battle", "accounts").

        Not buffered: a page that connects later loads the current data itself.
        """
        dead: list[WebSocket] = []
        for ws in list(self._connections.get(LIVE, set())):
            try:
                await ws.send_json({"type": kind})
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(LIVE, ws)


LIVE = "__live__"  # connection key of the /ws/live channel (never a run_id: those start with bat_/vil_)
ws_manager = TraceWebSocketManager()
