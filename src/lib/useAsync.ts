import { useEffect, useState } from 'react';

// Runs `load` whenever `key` changes and drops stale responses.
// With `pollMs` it refetches that long after the last request finished, so a slow
// response is never cut off by the next one. A failed refetch keeps the old data.
export function useAsync<T>(key: string, load: (signal: AbortSignal) => Promise<T>, pollMs?: number) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;

    const run = async () => {
      try {
        const data = await load(signal);
        if (!signal.aborted) setState({ key, data });
      } catch (e) {
        if (!signal.aborted) {
          setState((prev) => ({ key, data: prev.key === key ? prev.data : undefined, error: (e as Error).message }));
        }
      }
      if (pollMs && !signal.aborted) timer = setTimeout(run, pollMs);
    };
    run();

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
    // `key` already captures everything `load` depends on.
  }, [key, pollMs, attempt]);

  const retry = () => {
    setState({ key });
    setAttempt((n) => n + 1);
  };

  const current = state.key === key ? state : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: !current || (current.data === undefined && !current.error),
    retry,
  };
}
