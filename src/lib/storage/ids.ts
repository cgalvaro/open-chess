/**
 * Random globally unique id (UUID v4 format). Uses crypto.randomUUID when it
 * exists; falls back to getRandomValues so it also works on plain http pages
 * (for example a phone opening the app over the local network).
 */
export const newId = (): string => {
  const c: Crypto | undefined =
    typeof globalThis.crypto !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === "function") {
    try {
      return c.randomUUID();
    } catch {
      // randomUUID throws outside secure contexts in some browsers.
    }
  }

  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
};

/** Current time as an ISO string. */
export const nowIso = (): string => new Date().toISOString();

/**
 * Returns a timestamp that is strictly later than `previous` (when given),
 * so a local write always wins over the value it replaces even if the clock
 * went backwards.
 */
export const nextTimestamp = (previous?: string): string => {
  const now = Date.now();
  if (!previous) return new Date(now).toISOString();
  const prev = Date.parse(previous);
  if (Number.isNaN(prev) || now > prev) return new Date(now).toISOString();
  return new Date(prev + 1).toISOString();
};
