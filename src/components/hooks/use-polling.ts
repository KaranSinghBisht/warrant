"use client";

import { useEffect, useRef, useState } from "react";

type UsePollingOptions = {
  /** Milliseconds between polls. Default 2000ms per the console's live-data budget. */
  intervalMs?: number;
  /** Stop polling (e.g. once a run reaches a terminal state). Default true. */
  enabled?: boolean;
};

type UsePollingResult<T> = {
  data: T | null;
  error: Error | null;
  /** True only until the first response (success or error) resolves. */
  loading: boolean;
  refetch: () => void;
};

/**
 * Poll a fetcher on an interval, starting immediately. One in-flight request
 * at a time — a slow tick delays the next one rather than overlapping.
 */
export function usePolling<T>(fetcher: () => Promise<T>, options: UsePollingOptions = {}): UsePollingResult<T> {
  const { intervalMs = 2000, enabled = true } = options;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  const fetcherRef = useRef(fetcher);

  // Keep the latest fetcher available to the poll loop without restarting it
  // on every render (writing a ref during render itself is not allowed).
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function tick() {
      try {
        const result = await fetcherRef.current();
        if (cancelled) return;
        setData(result);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err : new Error("Request failed"));
      } finally {
        if (!cancelled) {
          setLoading(false);
          timer = setTimeout(tick, intervalMs);
        }
      }
    }
    tick();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [intervalMs, enabled, nonce]);

  return { data, error, loading, refetch: () => setNonce((n) => n + 1) };
}
