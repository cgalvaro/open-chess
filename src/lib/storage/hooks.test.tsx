// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useRecord, useRecords } from "./hooks";
import { defineCollection } from "./collections";
import { putMany } from "./records";
import { resetStorageForTests } from "./testing";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

type Card = { front: string };
const cards = defineCollection<Card>("srsCards");

let container: HTMLDivElement;
let root: Root;

const waitFor = async (check: () => boolean) => {
  for (let i = 0; i < 50; i++) {
    if (check()) return;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
  throw new Error(`Timed out; DOM is: ${container.textContent}`);
};

function List() {
  const { records, loading } = useRecords(cards);
  if (loading) return <p>loading</p>;
  return <p>{records.map((r) => r.data.front).join(",") || "empty"}</p>;
}

function One({ id }: { id: string }) {
  const { data, loading } = useRecord(cards, id);
  return <p>{loading ? "loading" : (data?.front ?? "none")}</p>;
}

beforeEach(async () => {
  await resetStorageForTests();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  act(() => root.unmount());
  container.remove();
  await resetStorageForTests();
});

describe("storage hooks", () => {
  it("useRecords re-renders on local writes, deletes and synced records", async () => {
    act(() => root.render(<List />));
    await waitFor(() => container.textContent === "empty");

    const a = await act(() => cards.put("a", { front: "e4" }));
    await waitFor(() => container.textContent === "e4");

    await act(() =>
      putMany([
        {
          collection: "srsCards",
          id: "b",
          data: { front: "d4" },
          updatedAt: new Date().toISOString(),
          deviceId: "other",
        },
      ])
    );
    await waitFor(() => container.textContent === "e4,d4");

    await act(() => cards.remove(a.id));
    await waitFor(() => container.textContent === "d4");
    expect(container.textContent).toBe("d4");
  });

  it("useRecord follows one record", async () => {
    act(() => root.render(<One id="x" />));
    await waitFor(() => container.textContent === "none");
    await act(() => cards.put("x", { front: "Nf3" }));
    await waitFor(() => container.textContent === "Nf3");
    await act(() => cards.put("y", { front: "c4" }));
    await act(() => cards.put("x", { front: "g3" }));
    await waitFor(() => container.textContent === "g3");
    expect(container.textContent).toBe("g3");
  });
});
