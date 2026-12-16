import { assetPath } from "@/lib/assetPath";

export const isOnline = () =>
  typeof navigator === "undefined" || navigator.onLine !== false;

/** Calls `listener` with the new state whenever the browser goes on or offline. */
export const subscribeOnline = (listener: (online: boolean) => void) => {
  const on = () => listener(true);
  const off = () => listener(false);
  window.addEventListener("online", on);
  window.addEventListener("offline", off);
  return () => {
    window.removeEventListener("online", on);
    window.removeEventListener("offline", off);
  };
};

/** True in production builds, where the generated service worker exists. */
export const isServiceWorkerEnabled = () =>
  process.env.NODE_ENV === "production" &&
  typeof navigator !== "undefined" &&
  "serviceWorker" in navigator;

/** True when the browser asks to save data (no background downloads then). */
const saveData = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    ?.saveData === true;

/**
 * Asks the active worker to fetch the puzzles, explorer, lessons and the
 * default engines (Stockfish for analysis, Daro's WebAssembly build for the
 * first ladder rungs) in the background (see scripts/sw-template.js), so they
 * work offline without having been opened online first. Files already
 * cached are skipped, so calling it on every load is cheap.
 */
const warmOfflineData = (worker: ServiceWorker | null) => {
  if (!worker || !isOnline() || saveData()) return;
  worker.postMessage({ type: "warm" });
};

/**
 * Registers public/sw.js (generated at build time by scripts/generate-sw.mjs)
 * with the base path as scope. Resolves to true once a worker is active,
 * which means the app shell has been cached and the app works offline.
 * Then starts the background download of the offline data. Never throws.
 */
export const registerServiceWorker = async (): Promise<boolean> => {
  if (!isServiceWorkerEnabled()) return false;
  try {
    const scope = assetPath("/");
    const registration = await navigator.serviceWorker.register(
      assetPath("/sw.js"),
      { scope }
    );
    const active =
      registration.active ?? (await navigator.serviceWorker.ready).active;
    warmOfflineData(active);
    return !!active;
  } catch (error) {
    console.error("Service worker registration failed", error);
    return false;
  }
};
