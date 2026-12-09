import { useCallback, useEffect, useState } from "react";
import { api, apiError } from "../utils/api";

/// Polls the backend for public election data (state, stats, candidates).
export function useElection(path = "/election", intervalMs = 5000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.get(path);
      setData(res.data);
      setError("");
    } catch (err) {
      setError(apiError(err));
    }
  }, [path]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, intervalMs);
    return () => window.clearInterval(timer);
  }, [load, intervalMs]);

  return { data, error, reload: load };
}

/// Seconds left until a unix timestamp, ticking every second.
export function useSecondsLeft(endTime) {
  const compute = useCallback(
    () => (endTime ? Math.max(0, endTime - Math.floor(Date.now() / 1000)) : null),
    [endTime]
  );
  const [left, setLeft] = useState(compute);
  useEffect(() => {
    setLeft(compute());
    if (!endTime) return undefined;
    const timer = window.setInterval(() => setLeft(compute()), 1000);
    return () => window.clearInterval(timer);
  }, [endTime, compute]);
  return left;
}
