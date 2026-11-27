import { describe, expect, it } from "vitest";
import { base64UrlToBytes, bytesToBase64Url, decodeAchievement, encodeAchievement, encodeJson } from "../src/shared/codec";
import { SAMPLE_ACHIEVEMENT } from "../src/shared/sample";
import type { AchievementResult } from "../src/shared/types";

function failure(result: AchievementResult): string {
  if (result.ok) throw new Error("expected a validation error");
  return result.message;
}

describe("base64url", () => {
  it("round-trips Japanese and symbols without using btoa on the string", () => {
    const samples = ["あ", "THE 大学生", "A&B <ok>", "達成！ 100%", "—…"];
    for (const sample of samples) {
      const bytes = new TextEncoder().encode(sample);
      const encoded = bytesToBase64Url(bytes);
      expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/u);
      expect(new TextDecoder().decode(base64UrlToBytes(encoded))).toBe(sample);
    }
    expect(bytesToBase64Url(new TextEncoder().encode("あ"))).toBe("44GC");
  });

  it("rejects standard base64 characters and bad lengths", () => {
    expect(() => base64UrlToBytes("++++")).toThrow();
    expect(() => base64UrlToBytes("a/bc")).toThrow();
    expect(() => base64UrlToBytes("abcde")).toThrow();
  });
});

describe("achievement codec", () => {
  it("round-trips the sample and keeps the original payload stable", () => {
    const data = encodeAchievement(SAMPLE_ACHIEVEMENT);
    const legacy = encodeJson({
      v: 1,
      title: SAMPLE_ACHIEVEMENT.title,
      description: SAMPLE_ACHIEVEMENT.description,
      icon: SAMPLE_ACHIEVEMENT.icon,
      rarity: SAMPLE_ACHIEVEMENT.rarity,
      theme: SAMPLE_ACHIEVEMENT.theme,
    });
    expect(data.length).toBeLessThan(legacy.length);
    expect(data.length).toBeLessThanOrEqual(2048);
    const decoded = decodeAchievement(data);
    expect(decoded).toEqual({ ok: true, achievement: SAMPLE_ACHIEVEMENT });
    const edited = decodeAchievement(data);
    if (!edited.ok) throw new Error(edited.message);
    const next = encodeAchievement({ ...edited.achievement, title: "別の夜" });
    expect(next).not.toBe(data);
    expect(decodeAchievement(data).ok && decodeAchievement(data)).toMatchObject({
      ok: true,
      achievement: SAMPLE_ACHIEVEMENT,
    });
  });

  it("trims surrounding whitespace and rejects bad payloads", () => {
    const padded = encodeJson({ ...SAMPLE_ACHIEVEMENT, title: "  THE 大学生  " });
    expect(decodeAchievement(padded)).toMatchObject({
      ok: true,
      achievement: expect.objectContaining({ title: "THE 大学生" }),
    });
    expect(decodeAchievement("a".repeat(2049)).ok).toBe(false);
    expect(decodeAchievement("!!!!").ok).toBe(false);
    expect(decodeAchievement(encodeJson([])).ok).toBe(false);
    expect(decodeAchievement(encodeJson("{")).ok).toBe(false);
    expect(failure(decodeAchievement(encodeJson({ ...SAMPLE_ACHIEVEMENT, v: 2 })))).toContain("バージョン");
    expect(failure(decodeAchievement(encodeJson({ ...SAMPLE_ACHIEVEMENT, icon: "steam" })))).toContain("アイコン");
    expect(decodeAchievement(encodeJson({ ...SAMPLE_ACHIEVEMENT, rarity: "mythic" })).ok).toBe(false);
    expect(decodeAchievement(encodeJson({ ...SAMPLE_ACHIEVEMENT, theme: "light" })).ok).toBe(false);
    expect(failure(decodeAchievement(encodeJson({ ...SAMPLE_ACHIEVEMENT, secret: "x" })))).toContain("項目");
  });

  it("keeps a long achievement much shorter than the JSON form", () => {
    const achievement = {
      ...SAMPLE_ACHIEVEMENT,
      title: "あ".repeat(30),
      description: "あ".repeat(80),
      icon: "coolicons:cat-duotone-sharp",
      rarity: "legendary" as const,
    };
    const packed = encodeAchievement(achievement);
    const legacy = encodeJson({
      v: 1,
      title: achievement.title,
      description: achievement.description,
      icon: achievement.icon,
      rarity: achievement.rarity,
      theme: "dark",
    });
    expect(decodeAchievement(packed)).toEqual({ ok: true, achievement });
    expect(packed.length).toBeLessThan(legacy.length / 3);
  });
});
