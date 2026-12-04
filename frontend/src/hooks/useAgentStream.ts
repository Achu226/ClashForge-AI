import { useCallback, useRef, useState } from 'react';
import { useWarRoomContext } from '../context/warRoomStore';
import { subscribeRunTraces } from '../services/wsClient';
import type { AgentTraceEvent } from '../types/contracts';

export function useAgentStream() {
  const [events, setEvents] = useState<AgentTraceEvent[]>([]);
  const cleanupRef = useRef<(() => void) | null>(null);
  const { setWsState, pushTraceEvent, clearTraceEvents, recordError } = useWarRoomContext();

  const startStream = useCallback(
    (runId: string) => {
      cleanupRef.current?.();
      setEvents([]);
      clearTraceEvents();
      setWsState('connecting');
      cleanupRef.current = subscribeRunTraces(
        runId,
        (ev) => {
          setEvents((prev) => [...prev, ev]);
          pushTraceEvent(ev);
        },
        {
          onOpen: () => setWsState('connected'),
          onClose: () => setWsState('disconnected'),
          onError: () => {
            setWsState('error');
            recordError('WebSocket Trace', `Stream error for run ${runId}`);
          },
        },
      );
    },
    [clearTraceEvents, pushTraceEvent, recordError, setWsState],
  );

  const stopStream = useCallback(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  return { events, startStream, stopStream };
}
