import { describe, expect, it } from "vitest";
import { ownerOrientation, ownerSide } from "./orientation";

const linked = (name: string | undefined) =>
  name?.trim().toLowerCase() === "daro_plays";
const unlinked = () => false;

describe("ownerSide", () => {
  it("finds the owner by a linked username, whatever the case", () => {
    expect(ownerSide("Magnus", "Daro_Plays", linked)).toBe("black");
    expect(ownerSide("daro_plays", "Magnus", linked)).toBe("white");
  });

  it("keeps recognising You for owners without a linked account", () => {
    expect(ownerSide("Pip", "You", unlinked)).toBe("black");
    expect(ownerSide("You", "Pip", unlinked)).toBe("white");
  });

  it("is undecided when no name or both names match", () => {
    expect(ownerSide("A", "B", linked)).toBeUndefined();
    expect(ownerSide("You", "You", unlinked)).toBeUndefined();
    expect(ownerSide(undefined, undefined, linked)).toBeUndefined();
  });
});

describe("ownerOrientation", () => {
  it("puts Black at the bottom only when the owner had Black", () => {
    expect(ownerOrientation("Magnus", "daro_plays", linked)).toBe(false);
    expect(ownerOrientation("daro_plays", "Magnus", linked)).toBe(true);
    expect(ownerOrientation("A", "B", linked)).toBe(true);
  });
});
