import { describe, expect, it } from "vitest";
import { SAMPLE_ACHIEVEMENT } from "../src/shared/sample";
import type { AchievementResult } from "../src/shared/types";
import { validateAchievement } from "../src/shared/validate";

function failure(result: AchievementResult): string {
  if (result.ok) throw new Error("expected a validation error");
  return result.message;
}

describe("validateAchievement", () => {
  it("accepts the maximum Japanese lengths", () => {
    const result = validateAchievement({
      ...SAMPLE_ACHIEVEMENT,
      title: "あ".repeat(30),
      description: "あ".repeat(80),
    });
    expect(result.ok).toBe(true);
  });

  it("rejects overflow, newlines, emoji, and markup-sized control cases", () => {
    expect(validateAchievement({ ...SAMPLE_ACHIEVEMENT, title: "あ".repeat(31) }).ok).toBe(false);
    expect(failure(validateAchievement({ ...SAMPLE_ACHIEVEMENT, description: "" }))).toContain("説明");
    expect(failure(validateAchievement({ ...SAMPLE_ACHIEVEMENT, title: "一行\n二行" }))).toContain("制御");
    expect(failure(validateAchievement({ ...SAMPLE_ACHIEVEMENT, title: "達成😀" }))).toContain("未対応");
    expect(failure(validateAchievement({ ...SAMPLE_ACHIEVEMENT, title: "   " }))).toContain("タイトル");
  });
});
