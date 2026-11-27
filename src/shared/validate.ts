import { unsupportedCharacter } from "./charset";
import { parseIconName } from "./iconify";
import { LIMITS } from "./limits";
import { isRarity } from "./rarity";
import { codePointLength, wrapAchievement } from "./text";
import type { Achievement, AchievementField, AchievementResult } from "./types";
import { THEMES } from "./types";

const KEYS = new Set(["v", "title", "description", "icon", "rarity", "theme"]);

function fail(message: string, field?: AchievementField): AchievementResult {
  return { ok: false, message, field };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkText(
  value: string,
  field: "title" | "description",
  label: string,
  max: number,
): AchievementResult | string {
  const text = value.trim();
  if (!text) return fail(`${label}を入力してください`, field);
  if (codePointLength(text) > max) return fail(`${label}は${max}文字以内にしてください`, field);
  const unsupported = unsupportedCharacter(text);
  if (unsupported === "control") return fail(`${label}に改行や制御文字は使えません`, field);
  if (unsupported) return fail(`${label}に未対応の文字「${unsupported}」があります`, field);
  return text;
}

export function validateAchievement(input: unknown): AchievementResult {
  if (!isRecord(input)) return fail("実績データの形式が正しくありません");
  for (const key of Object.keys(input)) {
    if (!KEYS.has(key)) return fail("未対応の項目が含まれています");
  }
  if (input.v !== 1) return fail("未対応のバージョンです");
  if (input.theme !== THEMES[0]) return fail("テーマの指定が正しくありません");
  if (typeof input.rarity !== "string" || !isRarity(input.rarity)) {
    return fail("レアリティの指定が正しくありません", "rarity");
  }
  if (typeof input.title !== "string" || typeof input.description !== "string" || typeof input.icon !== "string") {
    return fail("実績データの形式が正しくありません");
  }

  const title = checkText(input.title, "title", "タイトル", LIMITS.title);
  if (typeof title !== "string") return title;
  const description = checkText(input.description, "description", "説明", LIMITS.description);
  if (typeof description !== "string") return description;
  if (!parseIconName(input.icon)) return fail("未対応のアイコンです", "icon");

  const wrapped = wrapAchievement(title, description);
  if (wrapped.titleOverflow) return fail(`タイトルが${LIMITS.titleLines}行に収まりません`, "title");
  if (wrapped.descriptionOverflow) return fail(`説明が${LIMITS.descriptionLines}行に収まりません`, "description");

  const achievement: Achievement = {
    v: 1,
    title,
    description,
    icon: input.icon,
    rarity: input.rarity,
    theme: "dark",
  };
  return { ok: true, achievement };
}
