import { useEffect, useState } from 'preact/hooks';

/** Subscribes a component to an external store. */
export function useStore<T>(store: { get(): T; subscribe(listener: () => void): () => void }): T {
  const [value, setValue] = useState(store.get());
  useEffect(() => {
    setValue(store.get());
    return store.subscribe(() => setValue(store.get()));
  }, [store]);
  return value;
}

/** Loads something async and re-runs when the key changes; ignores stale answers. */
export function useAsync<T>(load: () => Promise<T>, key: unknown): { value: T | undefined; error: string | null; loading: boolean } {
  const [state, setState] = useState<{ value: T | undefined; error: string | null; loading: boolean }>({
    value: undefined,
    error: null,
    loading: true,
  });
  useEffect(() => {
    let live = true;
    // Drop the previous answer at once, so a new request never shows the last one's body.
    setState({ value: undefined, error: null, loading: true });
    load().then(
      (value) => live && setState({ value, error: null, loading: false }),
      (error: unknown) => live && setState({ value: undefined, error: error instanceof Error ? error.message : String(error), loading: false }),
    );
    return () => {
      live = false;
    };
  }, [key]);
  return state;
}
