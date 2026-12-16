// Main-thread check, without loading anything: is Maia already downloaded?
// The UI uses it to say "108 MB download" or "available offline" before a
// Maia bot is selected.

import { isAssetCached, MAIA_CACHE_PREFIX } from "./assetCache";
import { MAIA_MODEL, maiaModelCacheName, maiaModelUrl } from "./model";

export const isMaiaCached = async (
  store: CacheStorage | undefined = typeof caches === "undefined"
    ? undefined
    : caches
): Promise<boolean> => {
  if (!store) return false;
  try {
    const model = await isAssetCached(
      { url: maiaModelUrl(), bytes: MAIA_MODEL.bytes },
      maiaModelCacheName(),
      store
    );
    if (!model) return false;
    // The runtime cache name carries the onnxruntime-web version; any
    // current runtime cache counts.
    const names = await store.keys();
    return names.some((n) => n.startsWith(`${MAIA_CACHE_PREFIX}ort-`));
  } catch {
    return false;
  }
};
