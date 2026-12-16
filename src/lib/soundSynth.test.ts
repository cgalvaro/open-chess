import { describe, expect, it } from "vitest";
import { renderSound, type SoundName } from "./soundSynth";

const NAMES: SoundName[] = ["move", "capture", "illegalMove", "gameEnd"];

describe("renderSound", () => {
  it("is deterministic, finite, audible and within range", () => {
    for (const name of NAMES) {
      const a = renderSound(name, 44100);
      const b = renderSound(name, 44100);
      expect(a).toEqual(b);
      let peak = 0;
      for (const v of a) {
        expect(Number.isFinite(v)).toBe(true);
        peak = Math.max(peak, Math.abs(v));
      }
      expect(peak).toBeGreaterThan(0.5);
      expect(peak).toBeLessThanOrEqual(0.9);
    }
  });

  it("is short, and ends quiet (no click at the end)", () => {
    for (const name of NAMES) {
      const data = renderSound(name, 48000);
      expect(data.length).toBeGreaterThan(48000 * 0.05);
      expect(data.length).toBeLessThan(48000 * 0.3);
      expect(Math.abs(data[data.length - 1])).toBeLessThan(0.05);
    }
  });

  it("makes the three sounds differ and scales length with the rate", () => {
    const [m, c, i] = NAMES.map((n) => renderSound(n, 44100));
    expect(m).not.toEqual(c);
    expect(c.length).toBeGreaterThan(m.length);
    expect(i.length).toBeGreaterThan(c.length);
    expect(renderSound("move", 22050).length).toBe(Math.round(m.length / 2));
  });
});
