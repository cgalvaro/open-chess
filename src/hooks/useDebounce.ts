import { useEffect, useState } from "react";

export function useDebounce<T>(value: T, delayMs: number): T {
  const [output, setOutput] = useState<T>(value);

  useEffect(() => {
    if (value === output) return;
    if (!output) {
      setOutput(value);
      return;
    }
    const timer = setTimeout(() => setOutput(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs, output]);

  return output;
}
