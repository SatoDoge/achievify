import { COVERED_CHARACTERS } from "./coverage";

let covered: Set<string> | undefined;

function coveredCharacters(): Set<string> {
  if (!covered) {
    covered = new Set();
    for (const char of COVERED_CHARACTERS) covered.add(char);
  }
  return covered;
}

export function unsupportedCharacter(text: string): string | "control" | null {
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f || code === 0x2028 || code === 0x2029) return "control";
    if (!coveredCharacters().has(char)) return char;
  }
  return null;
}
