import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  LessonLoadError,
  catalogueUrl,
  clearLessonCache,
  loadCatalogue,
  loadLesson,
  lessonUrl,
} from "./loaders";
import { fixtureLesson } from "./testFixtures";
import { CATALOGUE_FORMAT } from "./types";

const ok = (body: unknown) =>
  Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });

const catalogue = {
  format: CATALOGUE_FORMAT,
  schemaVersion: 1,
  courses: [],
};

beforeEach(() => clearLessonCache());

describe("lesson loaders", () => {
  it("builds URLs under /lessons", () => {
    expect(catalogueUrl()).toBe("/lessons/catalogue.json");
    expect(lessonUrl("test-course.basics")).toBe(
      "/lessons/test-course/basics.json"
    );
  });

  it("loads, validates and caches the catalogue", async () => {
    const f = vi.fn(() => ok(catalogue));
    expect(await loadCatalogue(f)).toEqual(catalogue);
    await loadCatalogue(f);
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledWith("/lessons/catalogue.json");
  });

  it("rejects an invalid catalogue and retries later", async () => {
    const bad = vi.fn(() => ok({ format: "x" }));
    await expect(loadCatalogue(bad)).rejects.toBeInstanceOf(LessonLoadError);
    await new Promise((r) => setTimeout(r, 0));
    const good = vi.fn(() => ok(catalogue));
    expect(await loadCatalogue(good)).toEqual(catalogue);
  });

  it("loads a lesson and checks its id", async () => {
    const lesson = fixtureLesson();
    const f = vi.fn(() => ok(lesson));
    expect((await loadLesson(lesson.id, f)).id).toBe(lesson.id);
    await loadLesson(lesson.id, f);
    expect(f).toHaveBeenCalledTimes(1);
    await expect(loadLesson("test-course.other", f)).rejects.toThrow(
      /expected test-course.other/
    );
  });

  it("reports missing files, bad JSON and network errors", async () => {
    await expect(
      loadLesson("a.b", () =>
        Promise.resolve({
          ok: false,
          status: 404,
          json: () => Promise.resolve(null),
        })
      )
    ).rejects.toThrow(/not found \(404\)/);
    await expect(
      loadLesson("a.c", () =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.reject(new Error("x")),
        })
      )
    ).rejects.toThrow(/not valid JSON/);
    await expect(
      loadLesson("a.d", () => Promise.reject(new Error("offline")))
    ).rejects.toThrow(/Could not load/);
    const invalid = await loadLesson("a.e", () => ok({})).catch(
      (e: LessonLoadError) => e
    );
    expect(invalid).toBeInstanceOf(LessonLoadError);
    expect((invalid as LessonLoadError).details.length).toBeGreaterThan(0);
  });
});
