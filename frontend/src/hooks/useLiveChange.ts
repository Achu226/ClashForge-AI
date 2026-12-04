import { useEffect, useRef } from 'react';
import { onLiveChange, type LiveChange } from '../services/wsClient';

/** Run `onChange` whenever the backend reports a save of this kind (e.g. the phone bubble read the village). */
export function useLiveChange(kind: LiveChange, onChange: () => void): void {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => onLiveChange((change) => change === kind && latest.current()), [kind]);
}
