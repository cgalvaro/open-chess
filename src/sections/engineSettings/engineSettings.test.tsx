// @vitest-environment jsdom
import { createStore } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ENGINE, ENGINE_LABELS } from "@/constants";
import { getRecommendedWorkersNb } from "@/lib/uci";
import {
  engineDepthAtom,
  engineMultiPvAtom,
  engineNameAtom,
} from "../analysis/states";
import {
  allByRole,
  byRole,
  click,
  mount,
  queryByRole,
  settle,
  type Mounted,
} from "../analysis/panelTestUtils";
import EngineSettings from "../settings/engine";
import EngineSettingsDialog from "./engineSettingsDialog";
import ArrowOptions from "./arrowOptions";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: Record<string, unknown>) => (
    <a href={href as string} {...rest}>
      {children as never}
    </a>
  ),
}));

let view: Mounted | undefined;
beforeEach(() => window.localStorage.clear());
afterEach(async () => {
  await view?.unmount();
  view = undefined;
});

const SHORT = ENGINE_LABELS[DEFAULT_ENGINE].small;
const SIZE = ENGINE_LABELS[DEFAULT_ENGINE].sizeMb;

const HELP = {
  "Search depth":
    "Deeper is more accurate and slower. 14 to 18 suits most reviews.",
  "Engine lines": "How many candidate moves the engine shows.",
  "Engine workers": `More workers review games faster if your device can take it. Suggested for this device: ${getRecommendedWorkersNb()}.`,
};
const CLOUD_HELP =
  "Off by default. When on, the positions you analyse are sent to lichess.org to reuse deeper evaluations.";

const openDialog = async (store = createStore()) => {
  const onClose = vi.fn();
  view = await mount(<EngineSettingsDialog open onClose={onClose} />, store);
  await settle();
  return { store, onClose };
};

describe("EngineSettingsDialog", () => {
  it("is a named dialog with its title and the Done button", async () => {
    const { onClose } = await openDialog();
    byRole(document.body, "dialog", "Engine settings");
    await click(byRole(document.body, "button", "Done"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("lists the engine select, its note and the three groups", async () => {
    await openDialog();
    byRole(document.body, "combobox", /Engine/);
    expect(document.body.textContent).toContain(
      `${SHORT} is the bundled engine. It is stored on this device (${SIZE} MB) and works offline.`
    );
    const groups = Array.from(
      document.body.querySelectorAll("fieldset:not([aria-hidden]) > legend")
    ).map((l) => l.textContent);
    expect(groups).toEqual(["Search", "On the board", "Online"]);
    // Each slider is named by its visible label (DS-5), and has an info button.
    expect(allByRole(document.body, "slider")).toHaveLength(3);
    for (const label of Object.keys(HELP)) {
      byRole(document.body, "slider", label);
      expect(document.body.textContent).toContain(label);
      byRole(document.body, "button", `About ${label}`);
    }
    byRole(document.body, "checkbox", "Arrow for the engine's best move");
    byRole(document.body, "checkbox", "Quality badge on the played move");
    byRole(document.body, "checkbox", "Lichess cloud evaluations");
    expect(document.body.textContent).toContain(CLOUD_HELP);
    expect(document.body.textContent).toContain(
      "Board colours and the piece set are in Settings."
    );
    const link = byRole(document.body, "link", "Settings");
    expect(link.getAttribute("href")).toBe("/settings");
  });

  it("has no piece-set or board-hue control", async () => {
    await openDialog();
    expect(queryByRole(document.body, "slider", /hue/i)).toBeUndefined();
    expect(allByRole(document.body, "combobox")).toHaveLength(1);
    expect(allByRole(document.body, "radiogroup")).toHaveLength(0);
    expect(allByRole(document.body, "slider")).toHaveLength(3);
  });

  it("shows each slider's help in its info popover", async () => {
    await openDialog();
    for (const [label, help] of Object.entries(HELP)) {
      await click(byRole(document.body, "button", `About ${label}`));
      expect(document.body.textContent).toContain(help);
    }
  });

  it("repairs an unknown stored engine name and writes the keys", async () => {
    window.localStorage.setItem("engine-name", JSON.stringify("old_engine"));
    window.localStorage.setItem("engine-depth", "20");
    const { store } = await openDialog();
    await settle();
    expect(store.get(engineNameAtom)).toBe(DEFAULT_ENGINE);
    expect(window.localStorage.getItem("engine-name")).toBe(
      JSON.stringify(DEFAULT_ENGINE)
    );
    expect(store.get(engineDepthAtom)).toBe(20);
    expect(window.localStorage.getItem("engine-depth")).toBe("20");
    expect(window.localStorage.getItem("engine-multi-pv")).toBe("3");
  });
});

describe("ArrowOptions", () => {
  it("writes its two keys as JSON booleans", async () => {
    view = await mount(<ArrowOptions />);
    await settle();
    expect(window.localStorage.getItem("show-arrow-best-move")).toBe("true");
    expect(window.localStorage.getItem("show-icon-player-move")).toBe("true");
    await click(
      byRole(view.container, "checkbox", "Arrow for the engine's best move")
    );
    expect(window.localStorage.getItem("show-arrow-best-move")).toBe("false");
    await click(
      byRole(view.container, "checkbox", "Quality badge on the played move")
    );
    expect(window.localStorage.getItem("show-icon-player-move")).toBe("false");
  });

  it("reads stored values once after mount", async () => {
    window.localStorage.setItem("show-arrow-best-move", "false");
    view = await mount(<ArrowOptions />);
    await settle();
    expect(
      (
        byRole(
          view.container,
          "checkbox",
          "Arrow for the engine's best move"
        ) as HTMLInputElement
      ).checked
    ).toBe(false);
  });
});

describe("Engine section of Settings", () => {
  it("is the Engine section with six rows and the exact texts", async () => {
    view = await mount(<EngineSettings />);
    await settle();
    expect(view.container.querySelector("section#engine")).not.toBeNull();
    byRole(view.container, "heading", "Engine");
    const text = view.container.textContent ?? "";
    for (const label of [
      "Analysis engine",
      "Search depth",
      "Engine lines",
      "Engine workers",
      "Lichess cloud evaluations",
      "Chess.com avatars",
    ]) {
      expect(text).toContain(label);
    }
    expect(text).toContain(
      `${SHORT} is the engine for reviews, analysis and the Stockfish bot. It is stored on this device (about ${SIZE} MB) and works offline.`
    );
    expect(text).toContain(
      "Off by default. When on, opening a chess.com game asks chess.com for both players' profile pictures."
    );
    byRole(view.container, "combobox", "Analysis engine");
    for (const label of Object.keys(HELP))
      byRole(view.container, "slider", label);
    byRole(view.container, "checkbox", "Lichess cloud evaluations");
    byRole(view.container, "checkbox", "Chess.com avatars");
  });

  it("uses the same labels and help texts as the dialog (DS-5)", async () => {
    view = await mount(<EngineSettings />);
    await settle();
    const settings = view.container.textContent ?? "";
    for (const [label, help] of Object.entries(HELP)) {
      expect(settings).toContain(label);
      expect(settings).toContain(help);
    }
    expect(settings).toContain(CLOUD_HELP);
    await view.unmount();

    await openDialog();
    const dialog = document.body.textContent ?? "";
    for (const label of Object.keys(HELP)) {
      expect(dialog).toContain(label);
      await click(byRole(document.body, "button", `About ${label}`));
    }
    const after = document.body.textContent ?? "";
    for (const help of Object.values(HELP)) expect(after).toContain(help);
    expect(after).toContain(CLOUD_HELP);
  });

  it("repairs an unknown stored engine name", async () => {
    window.localStorage.setItem("engine-name", JSON.stringify("gone"));
    const store = createStore();
    view = await mount(<EngineSettings />, store);
    await settle();
    expect(store.get(engineNameAtom)).toBe(DEFAULT_ENGINE);
    expect(window.localStorage.getItem("engine-name")).toBe(
      JSON.stringify(DEFAULT_ENGINE)
    );
  });

  it("shares keys and atoms with the dialog", async () => {
    const store = createStore();
    store.set(engineDepthAtom, 22);
    store.set(engineMultiPvAtom, 5);
    view = await mount(<EngineSettings />, store);
    await settle();
    expect(window.localStorage.getItem("engine-depth")).toBe("22");
    expect(window.localStorage.getItem("engine-multi-pv")).toBe("5");
    expect(
      (byRole(view.container, "slider", "Search depth") as HTMLInputElement)
        .value
    ).toBe("22");
  });

  it("switches the two online options", async () => {
    view = await mount(<EngineSettings />);
    await settle();
    await click(
      byRole(view.container, "checkbox", "Lichess cloud evaluations")
    );
    expect(window.localStorage.getItem("useLichessCloudEval")).toBe("true");
    await click(byRole(view.container, "checkbox", "Chess.com avatars"));
    expect(window.localStorage.getItem("fetchChessComAvatars")).toBe("true");
  });
});
