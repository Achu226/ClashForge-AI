import type { AgentTraceEvent } from '../types/contracts';
import { API_BASE_URL } from './apiClient';

export interface WsLifecycleCallbacks {
  onOpen?: () => void;
  onClose?: () => void;
  onError?: () => void;
}

export function subscribeRunTraces(
  runId: string,
  onEvent: (event: AgentTraceEvent) => void,
  callbacks?: WsLifecycleCallbacks,
): () => void {
  const wsBase = API_BASE_URL.replace(/^http/i, 'ws');
  const socket = new WebSocket(`${wsBase}/ws/runs/${encodeURIComponent(runId)}`);

  socket.onopen = () => {
    callbacks?.onOpen?.();
  };

  socket.onmessage = (message) => {
    try {
      const parsed = JSON.parse(message.data) as AgentTraceEvent;
      onEvent(parsed);
    } catch {
      // Ignore malformed trace frame
    }
  };

  socket.onerror = () => {
    callbacks?.onError?.();
  };

  socket.onclose = () => {
    callbacks?.onClose?.();
  };

  return () => {
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      socket.close();
    }
  };
}

/** What the phone (or another page) just saved; the backend's /ws/live sends one per save. */
export type LiveChange = 'hud' | 'review' | 'battle' | 'accounts';

const liveListeners = new Set<(change: LiveChange) => void>();
let liveSocket: WebSocket | null = null;

function openLiveSocket(): void {
  if (liveSocket) return;
  const socket = new WebSocket(`${API_BASE_URL.replace(/^http/i, 'ws')}/ws/live`);
  liveSocket = socket;
  socket.onmessage = (message) => {
    try {
      const { type } = JSON.parse(message.data) as { type: LiveChange };
      liveListeners.forEach((listener) => listener(type));
    } catch {
      // Ignore malformed frame
    }
  };
  socket.onclose = () => {
    if (liveSocket !== socket) return;
    liveSocket = null;
    if (liveListeners.size) window.setTimeout(openLiveSocket, 3000); // backend restarted: reconnect
  };
}

/** One shared socket for every listener on the page; closes when the last one leaves. */
export function onLiveChange(listener: (change: LiveChange) => void): () => void {
  liveListeners.add(listener);
  openLiveSocket();
  return () => {
    liveListeners.delete(listener);
    if (!liveListeners.size && liveSocket) {
      const socket = liveSocket;
      liveSocket = null;
      socket.close();
    }
  };
}
