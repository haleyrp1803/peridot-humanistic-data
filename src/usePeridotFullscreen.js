import { useCallback, useEffect, useRef, useState } from 'react';
import { fullscreenSnapshot, toggleWorkspaceFullscreen } from './peridotFullscreen.mjs';

export function usePeridotFullscreen(allowed) {
  const targetRef = useRef(null);
  const pendingRef = useRef(false);
  const [state, setState] = useState({ active: false, available: false });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const sync = useCallback(() => {
    const next = fullscreenSnapshot(document, targetRef.current);
    setState(next);
  }, []);

  useEffect(() => {
    sync();
    const handleChange = () => { sync(); setError(''); };
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, [sync]);

  const toggle = useCallback(async () => {
    if (pendingRef.current || !allowed) return;
    pendingRef.current = true;
    setPending(true);
    setError('');
    try {
      await toggleWorkspaceFullscreen(document, targetRef.current);
    } catch {
      setError('Fullscreen could not be changed.');
    } finally {
      pendingRef.current = false;
      setPending(false);
      sync();
    }
  }, [allowed, sync]);

  useEffect(() => {
    if (allowed || !state.active || pendingRef.current) return;
    // Only exit fullscreen that this workspace owns.
    if (document.fullscreenElement !== targetRef.current) return;
    document.exitFullscreen().catch(() => setError('Fullscreen could not be exited.'));
  }, [allowed, state.active, pending]);

  return { targetRef, controls: { ...state, pending, error, toggle } };
}
