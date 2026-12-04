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
