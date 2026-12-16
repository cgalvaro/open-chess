import { PrimitiveAtom, SetStateAction, useAtom } from "jotai";
import { useEffect, useState } from "react";

export function useAtomLocalStorage<T>(
  key: string,
  atom: PrimitiveAtom<T>
): [T, (value: SetStateAction<T>) => void] {
  const [value, setValue] = useAtom(atom);
  const [readKey, setReadKey] = useState<string | null>(null);

  useEffect(() => {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as T | null | undefined;
        if (parsed !== undefined && parsed !== null) setValue(parsed);
      } catch {
        // unreadable: keep the atom's current value
      }
    }
    setReadKey(key);
  }, [key, setValue]);

  useEffect(() => {
    if (readKey !== key) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, readKey, value]);

  return [value, setValue];
}
