import { describe, expect, it } from "vite-plus/test";
import { reciprocalRankFusion } from "./rrf";

describe("reciprocalRankFusion", () => {
  it("an id found by both lists comes first", () => {
    expect(
      reciprocalRankFusion([
        ["a", "b"],
        ["b", "c"],
      ]),
    ).toEqual(["b", "a", "c"]);
  });
  it("one empty list keeps the other list's order", () => {
    expect(reciprocalRankFusion([[], ["x", "y", "z"]])).toEqual(["x", "y", "z"]);
  });
  it("two empty lists give an empty result", () => {
    expect(reciprocalRankFusion([[], []])).toEqual([]);
  });
});
