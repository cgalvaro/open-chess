// Downloads a large static file once, with progress, and keeps it in the
// Cache Storage API so it works offline afterwards. Used for the Maia model
// and the ONNX Runtime WebAssembly binary. Works in a worker and in tests
// (with fake fetch and caches passed in).

export interface AssetSpec {
  url: string;
  /**
   * Exact size in bytes when known; a cached copy of another size is
   * replaced. Without it any complete download is accepted.
   */
  bytes?: number;
}

export interface AssetProgress {
  loaded: number;
  total: number;
  fromCache: boolean;
}

export interface AssetCacheDeps {
  fetch: typeof fetch;
  caches?: CacheStorage;
}

export const MAIA_CACHE_PREFIX = "chessdaro-maia-";

const readWithProgress = async (
  response: Response,
  expected: number | undefined,
  onProgress?: (loaded: number, total: number) => void
): Promise<Uint8Array> => {
  const header = Number(response.headers.get("Content-Length") ?? 0);
  const compressed = Boolean(response.headers.get("Content-Encoding"));
  const total = expected ?? (compressed ? 0 : header);
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    onProgress?.(buffer.byteLength, total || buffer.byteLength);
    return check(buffer, expected, response.url);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  let lastReport = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (loaded - lastReport >= 256 * 1024) {
      lastReport = loaded;
      onProgress?.(loaded, total);
    }
  }
  const out = new Uint8Array(loaded);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  onProgress?.(loaded, total || loaded);
  return check(out, expected, response.url);
};

const check = (
  bytes: Uint8Array,
  expected: number | undefined,
  url: string
): Uint8Array => {
  if (expected !== undefined && bytes.byteLength !== expected) {
    throw new Error(
      `Download of ${url || "file"} has ${bytes.byteLength} bytes, expected ${expected}`
    );
  }
  if (bytes.byteLength === 0) throw new Error(`Empty download: ${url}`);
  return bytes;
};

/**
 * Returns the file's bytes: from the cache when a complete copy is there,
 * otherwise downloaded (reporting progress) and then stored. A failed store
 * (quota, private mode) is not an error: the bytes are still returned.
 */
export const loadCachedAsset = async (
  spec: AssetSpec,
  cacheName: string,
  deps: AssetCacheDeps,
  onProgress?: (progress: AssetProgress) => void
): Promise<Uint8Array> => {
  const cache = deps.caches ? await deps.caches.open(cacheName) : undefined;
  const cached = await cache?.match(spec.url);
  if (cached) {
    const buffer = new Uint8Array(await cached.arrayBuffer());
    const size = buffer.byteLength;
    if (size > 0 && (spec.bytes === undefined || size === spec.bytes)) {
      onProgress?.({ loaded: size, total: size, fromCache: true });
      return buffer;
    }
    await cache?.delete(spec.url);
  }
  onProgress?.({ loaded: 0, total: spec.bytes ?? 0, fromCache: false });
  const response = await deps.fetch(spec.url, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`Download failed (${response.status}): ${spec.url}`);
  }
  const bytes = await readWithProgress(response, spec.bytes, (loaded, total) =>
    onProgress?.({ loaded, total, fromCache: false })
  );
  try {
    await cache?.put(
      spec.url,
      new Response(bytes, {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Length": String(bytes.byteLength),
        },
      })
    );
  } catch {
    // Not stored: it will be downloaded again next time.
  }
  return bytes;
};

/** Deletes Maia caches other than the current ones. */
export const deleteOldMaiaCaches = async (
  current: string[],
  caches?: CacheStorage
): Promise<void> => {
  if (!caches) return;
  for (const name of await caches.keys()) {
    if (name.startsWith(MAIA_CACHE_PREFIX) && !current.includes(name)) {
      await caches.delete(name);
    }
  }
};

/** True when a complete copy of the file is cached. */
export const isAssetCached = async (
  spec: AssetSpec,
  cacheName: string,
  caches?: CacheStorage
): Promise<boolean> => {
  if (!caches) return false;
  const cache = await caches.open(cacheName);
  const hit = await cache.match(spec.url);
  if (!hit) return false;
  const length = Number(hit.headers.get("Content-Length") ?? 0);
  return length > 0 && (spec.bytes === undefined || length === spec.bytes);
};
