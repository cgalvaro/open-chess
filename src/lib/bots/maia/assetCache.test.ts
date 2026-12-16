import { describe, expect, it, vi } from "vitest";
import {
  deleteOldMaiaCaches,
  isAssetCached,
  loadCachedAsset,
  MAIA_CACHE_PREFIX,
} from "./assetCache";

/** Minimal Cache Storage in memory. */
const memoryCaches = () => {
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (url: string) => store.get(url)?.clone(),
      put: async (url: string, res: Response) => {
        store.set(url, res);
      },
      delete: async (url: string) => store.delete(url),
    } as unknown as Cache;
  };
  return {
    stores,
    api: {
      open,
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    } as unknown as CacheStorage,
  };
};

const bytes = (n: number) => new Uint8Array(n).map((_, i) => i % 251);

const streamingFetch = (body: Uint8Array, chunk = 100_000) =>
  vi.fn(async () => {
    let at = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (at >= body.length) return controller.close();
        controller.enqueue(body.slice(at, at + chunk));
        at += chunk;
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { "Content-Length": String(body.length) },
    });
  }) as unknown as typeof fetch & { mock: { calls: unknown[] } };

describe("loadCachedAsset", () => {
  it("downloads with progress, caches, then serves from the cache", async () => {
    const body = bytes(1_000_000);
    const fetch = streamingFetch(body);
    const { api } = memoryCaches();
    const progress: { loaded: number; total: number; fromCache: boolean }[] =
      [];
    const spec = { url: "/maia/model.onnx", bytes: body.length };
    const a = await loadCachedAsset(spec, "c1", { fetch, caches: api }, (p) =>
      progress.push(p)
    );
    expect(a).toEqual(body);
    expect(progress[0]).toEqual({
      loaded: 0,
      total: body.length,
      fromCache: false,
    });
    expect(progress.length).toBeGreaterThan(3);
    expect(progress[progress.length - 1]).toEqual({
      loaded: body.length,
      total: body.length,
      fromCache: false,
    });
    expect(await isAssetCached(spec, "c1", api)).toBe(true);

    const cached: boolean[] = [];
    const b = await loadCachedAsset(spec, "c1", { fetch, caches: api }, (p) =>
      cached.push(p.fromCache)
    );
    expect(b).toEqual(body);
    expect(cached).toEqual([true]);
    expect(fetch.mock.calls).toHaveLength(1);
  });

  it("replaces a cached copy of the wrong size", async () => {
    const body = bytes(5000);
    const { api } = memoryCaches();
    const cache = await api.open("c1");
    await cache.put("/f", new Response(bytes(10)));
    const fetch = streamingFetch(body);
    const out = await loadCachedAsset({ url: "/f", bytes: 5000 }, "c1", {
      fetch,
      caches: api,
    });
    expect(out.byteLength).toBe(5000);
    expect(fetch.mock.calls).toHaveLength(1);
  });

  it("rejects a truncated or failed download", async () => {
    const { api } = memoryCaches();
    await expect(
      loadCachedAsset({ url: "/f", bytes: 999 }, "c1", {
        fetch: streamingFetch(bytes(10)),
        caches: api,
      })
    ).rejects.toThrow(/expected 999/);
    expect(await isAssetCached({ url: "/f" }, "c1", api)).toBe(false);
    const notFound = vi.fn(
      async () => new Response("", { status: 404 })
    ) as unknown as typeof fetch;
    await expect(
      loadCachedAsset({ url: "/g" }, "c1", { fetch: notFound, caches: api })
    ).rejects.toThrow(/404/);
  });

  it("works without Cache Storage", async () => {
    const out = await loadCachedAsset({ url: "/f" }, "c1", {
      fetch: streamingFetch(bytes(300)),
    });
    expect(out.byteLength).toBe(300);
  });

  it("deletes only old Maia caches", async () => {
    const { api, stores } = memoryCaches();
    await api.open(`${MAIA_CACHE_PREFIX}model-old`);
    await api.open(`${MAIA_CACHE_PREFIX}model-new`);
    await api.open("someone-else");
    await deleteOldMaiaCaches([`${MAIA_CACHE_PREFIX}model-new`], api);
    expect([...stores.keys()].sort()).toEqual([
      `${MAIA_CACHE_PREFIX}model-new`,
      "someone-else",
    ]);
  });
});
