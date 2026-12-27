import { describe, expect, it } from "vitest";
import { gainOf, soundOfMove } from "./sounds";
import { renderSound, SOUND_TAKES, type SoundName } from "./soundSynth";

const NAMES: SoundName[] = [
  "move",
  "capture",
  "castle",
  "check",
  "promotion",
  "illegalMove",
  "gameEnd",
];

const RATE = 44100;

const energy = (data: Float32Array, from: number, to: number) => {
  let sum = 0;
  for (let i = Math.round(from * RATE); i < Math.round(to * RATE); i++)
    sum += data[i] ** 2;
  return sum;
};

/** Share of the energy left above `cutoff` Hz (one-pole split). */
const brightness = (data: Float32Array, cutoff: number) => {
  const a = 1 - Math.exp((-2 * Math.PI * cutoff) / RATE);
  let low = 0;
  let high = 0;
  let all = 0;
  for (const v of data) {
    low += a * (v - low);
    high += (v - low) ** 2;
    all += v ** 2;
  }
  return high / all;
};

describe("renderSound", () => {
  it("is deterministic, finite, audible and within range in every take", () => {
    for (const name of NAMES) {
      for (let take = 0; take < SOUND_TAKES; take++) {
        const a = renderSound(name, RATE, take);
        expect(a).toEqual(renderSound(name, RATE, take));
        let peak = 0;
        for (const v of a) {
          if (!Number.isFinite(v)) throw new Error(`${name} is not finite`);
          peak = Math.max(peak, Math.abs(v));
        }
        expect(peak).toBeGreaterThan(0.5);
        expect(peak).toBeLessThanOrEqual(0.9);
      }
    }
  });

  it("starts from silence and ends in silence, so nothing clicks", () => {
    for (const name of NAMES) {
      const data = renderSound(name, RATE);
      expect(Math.abs(data[0])).toBeLessThan(0.01);
      expect(Math.abs(data[data.length - 1])).toBeLessThan(0.005);
    }
  });

  it("is a short crisp tock: bright at the front, gone in a twentieth of a second", () => {
    for (let take = 0; take < SOUND_TAKES; take++) {
      const move = renderSound("move", RATE, take);
      expect(brightness(move, 1500)).toBeGreaterThan(0.12);
      expect(brightness(move, 1500)).toBeLessThan(0.5);
      expect(energy(move, 0, 0.05) / energy(move, 0, 0.12)).toBeGreaterThan(
        0.97
      );
    }
  });

  it("makes a capture sharper than a move", () => {
    expect(brightness(renderSound("capture", RATE), 1500)).toBeGreaterThan(
      brightness(renderSound("move", RATE), 1500)
    );
  });

  it("makes every sound and every take differ", () => {
    const all = NAMES.map((n) => renderSound(n, RATE));
    for (let i = 1; i < all.length; i++) expect(all[i]).not.toEqual(all[0]);
    expect(renderSound("move", RATE, 1)).not.toEqual(all[0]);
  });

  it("scales the length with the rate", () => {
    expect(renderSound("move", RATE / 2).length).toBe(
      Math.round(renderSound("move", RATE).length / 2)
    );
  });
});

describe("the sound of a move", () => {
  const of = (san: string, more: object = {}) => soundOfMove({ san, ...more });

  it("follows the rarest thing about it", () => {
    expect(of("Nf3")).toBe("move");
    expect(of("Nxe5", { captured: "p" })).toBe("capture");
    expect(of("O-O")).toBe("castle");
    expect(of("Qxf7+", { captured: "p" })).toBe("check");
    expect(of("e8=Q#", { promotion: "q" })).toBe("promotion");
  });

  it("goes silent at zero and never past full", () => {
    expect(gainOf(0)).toBe(0);
    expect(gainOf(100)).toBe(1);
    expect(gainOf(250)).toBe(1);
    expect(gainOf(50)).toBeCloseTo(0.25);
  });
});
