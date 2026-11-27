import { escapeXml } from "./escape";
import type { IconGraphic } from "./iconify";
import { FONT_FAMILY, OGP_HEIGHT, OGP_WIDTH } from "./limits";
import { RARITY_STYLE } from "./rarity";
import { descriptionFontSize, titleFontSize, wrapAchievement } from "./text";
import type { Achievement } from "./types";

const STEAM_WIDTH = 1024;
const STEAM_HEIGHT = 249;
const BAND_HEIGHT = Math.round((OGP_WIDTH * STEAM_HEIGHT) / STEAM_WIDTH);
const BAND_Y = Math.round((OGP_HEIGHT - BAND_HEIGHT) / 2);
const ICON = { x: 64, y: BAND_Y + Math.round((BAND_HEIGHT - 155) / 2), size: 155 };
const TEXT_X = ICON.x + ICON.size + 42;

function renderIcon(icon: IconGraphic, box: { x: number; y: number; size: number }): string {
  const scale = (box.size / Math.max(icon.width, icon.height)) * 0.62;
  const width = icon.width * scale;
  const height = icon.height * scale;
  const x = box.x + (box.size - width) / 2;
  const y = box.y + (box.size - height) / 2;
  const body = icon.body.replaceAll("currentColor", "#ffffff");
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${round(scale)})" color="#ffffff">${body}</g>`;
}

function tspans(lines: string[], x: number, first: number, step: number): string {
  return lines
    .map((line, index) => `<tspan x="${x}" y="${round(first + index * step)}">${escapeXml(line)}</tspan>`)
    .join("");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function textOrigin(titleLines: string[], descriptionLines: string[], titleSize: number, descriptionSize: number): {
  title: number;
  description: number;
  titleStep: number;
  descriptionStep: number;
} {
  const titleStep = titleSize * 1.12;
  const descriptionStep = descriptionSize * 1.28;
  const titleBlock = titleSize + Math.max(0, titleLines.length - 1) * titleStep;
  const descriptionBlock = descriptionSize + Math.max(0, descriptionLines.length - 1) * descriptionStep;
  const gap = 8;
  const content = titleBlock + gap + descriptionBlock;
  const top = ICON.y + (ICON.size - content) / 2;
  return {
    title: top + titleSize * 0.86,
    description: top + titleBlock + gap + descriptionSize * 0.86,
    titleStep,
    descriptionStep,
  };
}

export function renderAchievementSvg(achievement: Achievement, icon: IconGraphic): string {
  const glow = RARITY_STYLE[achievement.rarity].glow;
  const wrapped = wrapAchievement(achievement.title, achievement.description);
  const titleSize = titleFontSize(achievement.title);
  const descriptionSize = descriptionFontSize(achievement.description);
  const block = textOrigin(wrapped.titleLines, wrapped.descriptionLines, titleSize, descriptionSize);
  const font = `'${FONT_FAMILY}', sans-serif`;
  const frame = 4;
  const groove = 6;
  const panel = 8;
  const inner = {
    x: ICON.x + panel,
    y: ICON.y + panel,
    size: ICON.size - panel * 2,
  };
  const bloomPad = 36;
  const bandBottom = BAND_Y + BAND_HEIGHT;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OGP_WIDTH}" height="${OGP_HEIGHT}" viewBox="0 0 ${OGP_WIDTH} ${OGP_HEIGHT}">
  <title>${escapeXml(`実績解除：${achievement.title}`)}</title>
  <defs>
    <clipPath id="achievify-band">
      <rect x="0" y="${BAND_Y}" width="${OGP_WIDTH}" height="${BAND_HEIGHT}"/>
    </clipPath>
    <radialGradient id="achievify-field" cx="78%" cy="50%" r="46%">
      <stop offset="0%" stop-color="#232a36"/>
      <stop offset="100%" stop-color="#141820"/>
    </radialGradient>
    <linearGradient id="achievify-metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fffdf6"/>
      <stop offset="20%" stop-color="#f4e4b4"/>
      <stop offset="46%" stop-color="#cbb67e"/>
      <stop offset="74%" stop-color="#8d7848"/>
      <stop offset="100%" stop-color="#f8edd2"/>
    </linearGradient>
    <linearGradient id="achievify-panel" x1="0.1" y1="0" x2="0.95" y2="1">
      <stop offset="0%" stop-color="#4eb4c8"/>
      <stop offset="46%" stop-color="#1c7690"/>
      <stop offset="100%" stop-color="#0b4254"/>
    </linearGradient>
    <filter id="achievify-bloom" filterUnits="userSpaceOnUse" x="${ICON.x - bloomPad}" y="${Math.max(BAND_Y, ICON.y - bloomPad)}" width="${ICON.size + bloomPad * 2}" height="${Math.min(bandBottom, ICON.y + ICON.size + bloomPad) - Math.max(BAND_Y, ICON.y - bloomPad)}">
      <feGaussianBlur stdDeviation="12"/>
    </filter>
    <filter id="achievify-rim" filterUnits="userSpaceOnUse" x="${ICON.x - 10}" y="${ICON.y - 10}" width="${ICON.size + 20}" height="${ICON.size + 20}">
      <feGaussianBlur stdDeviation="4"/>
    </filter>
  </defs>
  <g clip-path="url(#achievify-band)">
    <rect x="0" y="${BAND_Y}" width="${OGP_WIDTH}" height="${BAND_HEIGHT}" fill="#141820"/>
    <rect x="0" y="${BAND_Y}" width="${OGP_WIDTH}" height="${BAND_HEIGHT}" fill="url(#achievify-field)"/>
    <circle cx="1080" cy="${round(BAND_Y + BAND_HEIGHT / 2)}" r="158" fill="#2a3342" opacity="0.28"/>
    <rect x="${ICON.x}" y="${ICON.y}" width="${ICON.size}" height="${ICON.size}" fill="${glow}" filter="url(#achievify-bloom)" opacity="0.95"/>
    <rect x="${ICON.x + 4}" y="${ICON.y + 4}" width="${ICON.size - 8}" height="${ICON.size - 8}" fill="#fff6d0" filter="url(#achievify-rim)" opacity="0.9"/>
    <rect x="${ICON.x}" y="${ICON.y}" width="${ICON.size}" height="${ICON.size}" fill="url(#achievify-metal)"/>
    <rect x="${ICON.x + frame}" y="${ICON.y + frame}" width="${ICON.size - frame * 2}" height="${ICON.size - frame * 2}" fill="#3a3428"/>
    <rect x="${ICON.x + groove}" y="${ICON.y + groove}" width="${ICON.size - groove * 2}" height="${ICON.size - groove * 2}" fill="url(#achievify-panel)"/>
    <rect x="${ICON.x + groove}" y="${ICON.y + groove}" width="${ICON.size - groove * 2}" height="${(ICON.size - groove * 2) * 0.22}" fill="#ffffff" opacity="0.14"/>
    ${renderIcon(icon, inner)}
    <text xml:space="preserve" font-family="${font}" font-size="${titleSize}" fill="#ffffff" stroke="#ffffff" stroke-width="${round(titleSize * 0.04)}" paint-order="stroke fill" stroke-linejoin="round">${tspans(wrapped.titleLines, TEXT_X, block.title, block.titleStep)}</text>
    <text xml:space="preserve" font-family="${font}" font-size="${descriptionSize}" fill="#d5dae1">${tspans(wrapped.descriptionLines, TEXT_X, block.description, block.descriptionStep)}</text>
  </g>
</svg>`;
}
