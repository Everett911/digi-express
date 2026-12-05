import { describe, expect, it } from "vite-plus/test";
import { estimatedCostUsd, formatCostUsd } from "./pricing";

describe("estimatedCostUsd", () => {
  it("a known model: input + output at its price per million", () => {
    expect(estimatedCostUsd("gemini-3.5-flash", 69, 575)).toBeCloseTo(0.002208, 6);
  });
  it("an unknown model returns null, not a fake $0", () => {
    expect(estimatedCostUsd("not-a-real-model", 69, 575)).toBe(null);
  });
  it("0 tokens cost exactly 0", () => {
    expect(estimatedCostUsd("gemini-3.5-flash", 0, 0)).toBe(0);
  });
});

describe("formatCostUsd", () => {
  it("a small cost keeps up to 4 decimal places", () => {
    expect(formatCostUsd(0.0039585)).toBe("$0.004");
  });
  it("null shows a dash, not a fake $0", () => {
    expect(formatCostUsd(null)).toBe("—");
  });
  it("0 shows $0.00", () => {
    expect(formatCostUsd(0)).toBe("$0.00");
  });
  it("a normal cost shows 2 decimal places", () => {
    expect(formatCostUsd(12.5)).toBe("$12.50");
  });
});
