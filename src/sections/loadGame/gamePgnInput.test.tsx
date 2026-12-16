// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mount, setValue } from "./testUtils";
import type { Mounted } from "./testUtils";
import GamePgnInput from "./gamePgnInput";

let mounted: Mounted | undefined;
afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

const area = (c: HTMLElement) =>
  c.querySelector<HTMLTextAreaElement>('textarea[aria-label="PGN text"]')!;

describe("GamePgnInput", () => {
  it("has no helper text without an error", async () => {
    mounted = await mount(<GamePgnInput pgn="" setPgn={vi.fn()} />);
    expect(mounted.container.querySelector('[role="alert"]')).toBeNull();
    expect(area(mounted.container).getAttribute("spellcheck")).toBe("false");
    expect(area(mounted.container).placeholder).toBe(
      '[White "You"]\n[Black "Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 ...'
    );
  });

  it("shows the error as an alert helper text", async () => {
    mounted = await mount(
      <GamePgnInput pgn="x" setPgn={vi.fn()} error="Bad." />
    );
    expect(mounted.container.querySelector('[role="alert"]')?.textContent).toBe(
      "Bad."
    );
    expect(area(mounted.container).getAttribute("aria-invalid")).toBe("true");
  });

  it("reports every change", async () => {
    const setPgn = vi.fn();
    mounted = await mount(<GamePgnInput pgn="" setPgn={setPgn} />);
    await setValue(area(mounted.container), "1. e4");
    expect(setPgn).toHaveBeenCalledWith("1. e4");
  });

  it("a chosen file replaces the content and can be chosen again", async () => {
    const setPgn = vi.fn();
    mounted = await mount(<GamePgnInput pgn="old" setPgn={setPgn} />);
    const input =
      mounted.container.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input.accept).toBe(".pgn");
    const file = {
      text: async () => "1. d4 d5 *",
    } as unknown as File;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(setPgn).toHaveBeenCalledWith("1. d4 d5 *");
    expect(input.value).toBe("");
  });

  it("a file that cannot be read does nothing", async () => {
    const setPgn = vi.fn();
    mounted = await mount(<GamePgnInput pgn="old" setPgn={setPgn} />);
    const input =
      mounted.container.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [
        {
          text: async () => {
            throw new Error("x");
          },
        },
      ],
    });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(setPgn).not.toHaveBeenCalled();
  });
});
