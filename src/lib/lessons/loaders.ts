// Fetches the catalogue and single lessons from public/lessons through
// assetPath, validates them, and caches them for the page's lifetime.
import { assetPath } from "@/lib/assetPath";
import type { Catalogue, Lesson } from "./types";
import { lessonFilePath, validateCatalogue, validateLesson } from "./validate";

export const LESSONS_BASE = "/lessons";
export const catalogueUrl = (): string =>
  assetPath(`${LESSONS_BASE}/catalogue.json`);
export const lessonUrl = (lessonId: string): string =>
  assetPath(`${LESSONS_BASE}/${lessonFilePath(lessonId)}`);

export class LessonLoadError extends Error {
  constructor(
    message: string,
    readonly details: string[] = []
  ) {
    super(message);
    this.name = "LessonLoadError";
  }
}

type FetchLike = (
  url: string
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

const defaultFetch: FetchLike = (url) => fetch(url);

let catalogueCache: Promise<Catalogue> | null = null;
const lessonCache = new Map<string, Promise<Lesson>>();

const getJson = async (url: string, fetchImpl: FetchLike): Promise<unknown> => {
  let res;
  try {
    res = await fetchImpl(url);
  } catch {
    throw new LessonLoadError(
      "Could not load the lesson files. Check the connection and try again."
    );
  }
  if (!res.ok)
    throw new LessonLoadError(`Lesson file not found (${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new LessonLoadError("The lesson file is not valid JSON.");
  }
};

export const loadCatalogue = (
  fetchImpl: FetchLike = defaultFetch
): Promise<Catalogue> => {
  if (!catalogueCache) {
    catalogueCache = getJson(catalogueUrl(), fetchImpl).then((raw) => {
      const r = validateCatalogue(raw);
      if (!r.ok)
        throw new LessonLoadError("The lesson catalogue is invalid.", r.errors);
      return r.value;
    });
    catalogueCache.catch(() => {
      catalogueCache = null;
    });
  }
  return catalogueCache;
};

export const loadLesson = (
  lessonId: string,
  fetchImpl: FetchLike = defaultFetch
): Promise<Lesson> => {
  let p = lessonCache.get(lessonId);
  if (!p) {
    p = getJson(lessonUrl(lessonId), fetchImpl).then((raw) => {
      const r = validateLesson(raw);
      if (!r.ok)
        throw new LessonLoadError(`Lesson ${lessonId} is invalid.`, r.errors);
      if (r.value.id !== lessonId) {
        throw new LessonLoadError(
          `Lesson file holds ${r.value.id}, expected ${lessonId}.`
        );
      }
      return r.value;
    });
    lessonCache.set(lessonId, p);
    p.catch(() => lessonCache.delete(lessonId));
  }
  return p;
};

/** Clears the in-memory caches (tests). */
export const clearLessonCache = () => {
  catalogueCache = null;
  lessonCache.clear();
};
