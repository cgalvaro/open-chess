import { newId } from "./ids";

export const DEVICE_ID_KEY = "chessdaro-device-id";

let cached: string | null = null;

/**
 * A random id generated once per browser and kept in localStorage. It marks
 * which device made each write and breaks merge ties deterministically.
 */
export const getDeviceId = (): string => {
  if (cached) return cached;
  try {
    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem(DEVICE_ID_KEY);
      if (stored) {
        cached = stored;
        return stored;
      }
      const created = newId();
      localStorage.setItem(DEVICE_ID_KEY, created);
      cached = created;
      return created;
    }
  } catch {
    // localStorage blocked: fall through to a per-page id.
  }
  cached = newId();
  return cached;
};

/** Test helper. */
export const resetDeviceIdCache = () => {
  cached = null;
};
