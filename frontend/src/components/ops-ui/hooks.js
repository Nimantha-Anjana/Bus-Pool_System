import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "../../services/ops/http";

// Runs an async function and keeps { data, loading, error }. Re-runs when `deps` change; reload() runs it again.
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const runId = useRef(0);

  const run = useCallback(async ({ silent = false } = {}) => {
    const id = ++runId.current;
    if (!silent) setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const data = await fnRef.current();
      if (id === runId.current) setState({ data, loading: false, error: "" });
    } catch (e) {
      if (id === runId.current)
        setState((s) => ({ data: silent ? s.data : null, loading: false, error: e?.userMessage || getErrorMessage(e) || "Something went wrong." }));
    }
  }, []);

  useEffect(() => {
    run();
    return () => { runId.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { ...state, reload: run, setData: (data) => setState((s) => ({ ...s, data })) };
}

// Calls `fn` now and then every `ms` milliseconds while `enabled`. Pauses while the browser tab is hidden.
export function usePolling(fn, ms, enabled = true) {
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (!enabled) return undefined;
    const tick = () => { if (!document.hidden) fnRef.current(); };
    const timer = setInterval(tick, ms);
    return () => clearInterval(timer);
  }, [ms, enabled]);
}

export function useDebounced(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// A ticking "now" so "3 min ago" labels stay fresh without refetching
export function useNow(ms = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
