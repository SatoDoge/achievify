import { deflateSync, inflateSync } from "fflate";
import { LIMITS } from "./limits";
import type { Achievement, AchievementResult } from "./types";
import { RARITIES } from "./types";
import { validateAchievement } from "./validate";

const RAW = 0x02;
const PACKED = 0x03;
const MAX_PAYLOAD = 1 + 1 + 255 + 1 + 255 + 1 + 255;

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const DECODE = new Uint8Array(128);
DECODE.fill(255);
for (let index = 0; index < ALPHABET.length; index += 1) {
  DECODE[ALPHABET.charCodeAt(index)] = index;
}
DECODE["-".charCodeAt(0)] = DECODE["+".charCodeAt(0)];
DECODE["_".charCodeAt(0)] = DECODE["/".charCodeAt(0)];

export function bytesToBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index] ?? 0;
    const b = index + 1 < bytes.length ? bytes[index + 1] : 0;
    const c = index + 2 < bytes.length ? bytes[index + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += ALPHABET[(triple >> 18) & 63];
    out += ALPHABET[(triple >> 12) & 63];
    out += index + 1 < bytes.length ? ALPHABET[(triple >> 6) & 63] : "=";
    out += index + 2 < bytes.length ? ALPHABET[triple & 63] : "=";
  }
  return out.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

export function base64UrlToBytes(input: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/u.test(input) || input.length % 4 === 1) {
    throw new Error("invalid base64url");
  }
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  const value = `${input}${pad}`;
  const out = new Uint8Array((value.length / 4) * 3 - (value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0));
  let offset = 0;
  for (let index = 0; index < value.length; index += 4) {
    const a = decodeChar(value[index]);
    const b = decodeChar(value[index + 1]);
    const c = value[index + 2] === "=" ? 0 : decodeChar(value[index + 2]);
    const d = value[index + 3] === "=" ? 0 : decodeChar(value[index + 3]);
    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    out[offset] = (triple >> 16) & 255;
    offset += 1;
    if (value[index + 2] !== "=") {
      out[offset] = (triple >> 8) & 255;
      offset += 1;
    }
    if (value[index + 3] !== "=") {
      out[offset] = triple & 255;
      offset += 1;
    }
  }
  return out;
}

function decodeChar(char: string | undefined): number {
  const code = char?.charCodeAt(0) ?? 255;
  const value = code < DECODE.length ? DECODE[code] : 255;
  if (value === 255) throw new Error("invalid base64url");
  return value;
}

export function encodeJson(value: unknown): string {
  return bytesToBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

export function encodeAchievement(achievement: Achievement): string {
  const payload = packAchievement(achievement);
  const compressed = deflateSync(payload, { level: 9 });
  const body = compressed.length < payload.length ? join(PACKED, compressed) : join(RAW, payload);
  return bytesToBase64Url(body);
}

export function decodeAchievement(data: string): AchievementResult {
  if (data.length === 0) return { ok: false, message: "URLデータがありません", field: "data" };
  if (data.length > LIMITS.data) return { ok: false, message: "URLデータが長すぎます", field: "data" };
  let bytes: Uint8Array;
  try {
    bytes = base64UrlToBytes(data);
  } catch {
    return { ok: false, message: "URLデータの形式が正しくありません", field: "data" };
  }
  if (bytes.length === 0) return { ok: false, message: "URLデータの形式が正しくありません", field: "data" };
  if (bytes[0] === 0x7b) return decodeLegacyJson(bytes);
  const payload = unpackBytes(bytes);
  if (!payload) return { ok: false, message: "URLデータの内容を読み取れません", field: "data" };
  return validateAchievement(payload);
}

function packAchievement(achievement: Achievement): Uint8Array {
  const title = new TextEncoder().encode(achievement.title);
  const description = new TextEncoder().encode(achievement.description);
  const icon = new TextEncoder().encode(achievement.icon);
  const rarity = RARITIES.indexOf(achievement.rarity);
  const out = new Uint8Array(4 + title.length + description.length + icon.length);
  let offset = 0;
  out[offset++] = rarity;
  offset = writeField(out, offset, title);
  offset = writeField(out, offset, description);
  writeField(out, offset, icon);
  return out;
}

function writeField(out: Uint8Array, offset: number, bytes: Uint8Array): number {
  out[offset] = bytes.length;
  out.set(bytes, offset + 1);
  return offset + 1 + bytes.length;
}

function join(marker: number, bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length + 1);
  out[0] = marker;
  out.set(bytes, 1);
  return out;
}

function unpackBytes(bytes: Uint8Array): unknown {
  try {
    if (bytes[0] === RAW) return unpackPayload(bytes.subarray(1));
    if (bytes[0] !== PACKED) return undefined;
    const inflated = inflateSync(bytes.subarray(1), { out: new Uint8Array(MAX_PAYLOAD) });
    if (inflated.length > MAX_PAYLOAD) return undefined;
    return unpackPayload(inflated);
  } catch {
    return undefined;
  }
}

function unpackPayload(bytes: Uint8Array): unknown {
  let offset = 0;
  const rarity = bytes[offset++];
  if (rarity === undefined || rarity >= RARITIES.length) return undefined;
  const title = readField(bytes, offset);
  if (!title) return undefined;
  const description = readField(bytes, title.next);
  if (!description) return undefined;
  const icon = readField(bytes, description.next);
  if (!icon || icon.next !== bytes.length) return undefined;
  return {
    v: 1,
    title: title.text,
    description: description.text,
    icon: icon.text,
    rarity: RARITIES[rarity],
    theme: "dark",
  };
}

function readField(bytes: Uint8Array, offset: number): { text: string; next: number } | undefined {
  const length = bytes[offset];
  if (length === undefined) return undefined;
  const start = offset + 1;
  const end = start + length;
  if (end > bytes.length) return undefined;
  try {
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes.subarray(start, end));
    return { text, next: end };
  } catch {
    return undefined;
  }
}

function decodeLegacyJson(bytes: Uint8Array): AchievementResult {
  try {
    const json = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes);
    return validateAchievement(JSON.parse(json));
  } catch {
    return { ok: false, message: "URLデータの内容を読み取れません", field: "data" };
  }
}
