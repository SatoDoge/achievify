import type { Rarity } from "./types";
import { RARITIES } from "./types";

export interface RarityStyle {
  label: string;
  accent: string;
  glow: string;
}

export const RARITY_STYLE: Record<Rarity, RarityStyle> = {
  normal: { label: "通常", accent: "#9eb0c8", glow: "#ffe6a8" },
  rare: { label: "レア", accent: "#5ddec8", glow: "#9cf3e2" },
  epic: { label: "エピック", accent: "#c9a6ff", glow: "#ddccff" },
  legendary: { label: "レジェンダリー", accent: "#ffd36a", glow: "#ffd36a" },
};

export function isRarity(value: string): value is Rarity {
  return (RARITIES as readonly string[]).includes(value);
}
