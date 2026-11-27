import { LIMITS, TEXT } from "./limits";

export function codePointLength(value: string): number {
  let count = 0;
  for (const _ of value) count += 1;
  return count;
}

function isFullWidth(code: number): boolean {
  return (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2329 && code <= 0x232a) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe10 && code <= 0xfe19) ||
    (code >= 0xfe30 && code <= 0xfe6f) ||
    (code >= 0xff01 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x20000 && code <= 0x3fffd)
  );
}

export function charWidth(char: string, fontSize: number): number {
  const code = char.codePointAt(0) ?? 0;
  if (code === 0x20) return fontSize * TEXT.spaceWidth;
  if (isFullWidth(code)) return fontSize * TEXT.fullWidth;
  return fontSize * TEXT.latinWidth;
}

export function wrapText(
  text: string,
  fontSize: number,
  maxWidth: number,
  maxLines: number,
): { lines: string[]; overflow: boolean } {
  const lines: string[] = [];
  let line = "";
  let width = 0;

  for (const char of text) {
    const next = charWidth(char, fontSize);
    if (line && width + next > maxWidth) {
      lines.push(line);
      if (lines.length >= maxLines) return { lines, overflow: true };
      line = char;
      width = next;
      continue;
    }
    line += char;
    width += next;
  }

  if (line) lines.push(line);
  return { lines, overflow: false };
}

export function titleFontSize(title: string): number {
  const length = codePointLength(title);
  if (length <= 12) return 58;
  if (length <= 18) return 50;
  return TEXT.titleSize;
}

export function descriptionFontSize(description: string): number {
  const length = codePointLength(description);
  if (length <= 16) return 40;
  if (length <= 40) return 32;
  return TEXT.descriptionSize;
}

export function wrapAchievement(title: string, description: string): {
  titleLines: string[];
  descriptionLines: string[];
  titleOverflow: boolean;
  descriptionOverflow: boolean;
} {
  const titleWrap = wrapText(title, titleFontSize(title), TEXT.maxWidth, LIMITS.titleLines);
  const descriptionWrap = wrapText(
    description,
    descriptionFontSize(description),
    TEXT.maxWidth,
    LIMITS.descriptionLines,
  );
  return {
    titleLines: titleWrap.lines,
    descriptionLines: descriptionWrap.lines,
    titleOverflow: titleWrap.overflow,
    descriptionOverflow: descriptionWrap.overflow,
  };
}
