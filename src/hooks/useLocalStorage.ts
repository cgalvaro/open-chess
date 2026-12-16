import {
  Dispatch,
  SetStateAction,
  useCallback,
  useEffect,
  useState,
} from "react";

type SetValue<T> = Dispatch<SetStateAction<T>>;

const readStored = <T>(key: string, fallback: T): T => {
  const raw = window.localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as T | null | undefined;
    return parsed === undefined || parsed === null ? fallback : parsed;
  } catch {
    return fallback;
  }
};

export function useLocalStorage<T = string | number | boolean>(
  key: string,
  initialValue: T
): [T | null, SetValue<T>] {
  // null until mounted, so server and first client render agree.
  const [value, setValueState] = useState<T | null>(null);

  useEffect(() => {
    setValueState(readStored(key, initialValue));
  }, [key, initialValue]);

  const setValue: SetValue<T> = useCallback(
    (update) => {
      if (value === null)
        throw new Error("useLocalStorage: value is not loaded yet");
      const next = update instanceof Function ? update(value) : update;
      window.localStorage.setItem(key, JSON.stringify(next));
      setValueState(next);
    },
    [key, value]
  );

  return [value, setValue];
}
