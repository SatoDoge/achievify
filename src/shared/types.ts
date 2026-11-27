export const RARITIES = ["normal", "rare", "epic", "legendary"] as const;
export const THEMES = ["dark"] as const;

export type Rarity = (typeof RARITIES)[number];
export type Theme = (typeof THEMES)[number];

export interface Achievement {
  v: 1;
  title: string;
  description: string;
  icon: string;
  rarity: Rarity;
  theme: Theme;
}

export type AchievementField = "title" | "description" | "icon" | "rarity" | "data";

export type AchievementResult =
  | { ok: true; achievement: Achievement }
  | { ok: false; message: string; field?: AchievementField };
