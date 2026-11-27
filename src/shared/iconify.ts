import { escapeXml } from "./escape";

export const ICONIFY_ORIGIN = "https://api.iconify.design";

export const DEFAULT_ICON_IDS = [
  "tabler:microphone",
  "tabler:music",
  "tabler:headphones",
  "tabler:book",
  "tabler:pencil",
  "tabler:school",
  "tabler:coffee",
  "tabler:beer",
  "tabler:tools-kitchen-2",
  "tabler:pizza",
  "tabler:cake",
  "tabler:device-gamepad",
  "tabler:movie",
  "tabler:camera",
  "tabler:trophy",
  "tabler:medal",
  "tabler:crown",
  "tabler:star",
  "tabler:heart",
  "tabler:sparkles",
  "tabler:flame",
  "tabler:bolt",
  "tabler:confetti",
  "tabler:gift",
  "tabler:sun",
  "tabler:moon",
  "tabler:bed",
  "tabler:alarm",
  "tabler:bike",
  "tabler:train",
  "tabler:plane",
  "tabler:map-pin",
  "tabler:mountain",
  "tabler:home",
  "tabler:briefcase",
  "tabler:code",
  "tabler:bulb",
  "tabler:message",
  "tabler:users",
  "tabler:mood-smile",
  "tabler:cat",
  "tabler:dog",
  "tabler:leaf",
  "tabler:barbell",
  "tabler:shopping-bag",
  "tabler:palette",
] as const;

const ICON_TOKEN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const TAGS = new Set(["g", "path", "circle", "rect", "ellipse", "line", "polyline", "polygon"]);
const ATTRS = new Set([
  "d",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "width",
  "height",
  "points",
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "opacity",
  "fill-opacity",
  "stroke-opacity",
  "fill-rule",
  "clip-rule",
  "transform",
]);

export interface IconGraphic {
  body: string;
  width: number;
  height: number;
}

export interface IconHit {
  id: string;
  label: string;
  icon: IconGraphic;
}

export type IconLoad = { ok: true; icon: IconGraphic } | { ok: false; reason: "rejected" | "unavailable" };

interface IconEntry {
  body?: string;
  parent?: string;
  width?: number;
  height?: number;
}

export function isMitFamilyLicense(spdx: unknown): boolean {
  return typeof spdx === "string" && (spdx === "MIT" || spdx.startsWith("MIT-"));
}

export function parseIconName(value: string): { prefix: string; name: string } | undefined {
  if (value.length < 3 || value.length > 120) return undefined;
  const split = value.indexOf(":");
  if (split <= 0 || value.includes(":", split + 1)) return undefined;
  const prefix = value.slice(0, split);
  const name = value.slice(split + 1);
  if (!ICON_TOKEN.test(prefix) || !ICON_TOKEN.test(name)) return undefined;
  return { prefix, name };
}

export function iconLabel(id: string): string {
  return id.slice(id.indexOf(":") + 1);
}

export function mitPrefixesFromCollections(payload: unknown): string[] {
  if (!isRecord(payload)) return [];
  const prefixes: string[] = [];
  for (const [prefix, info] of Object.entries(payload)) {
    if (!ICON_TOKEN.test(prefix) || !isRecord(info)) continue;
    const license = isRecord(info.license) ? info.license.spdx : undefined;
    if (isMitFamilyLicense(license)) prefixes.push(prefix);
  }
  return prefixes;
}

export function mitIconIds(payload: unknown, allowed: ReadonlySet<string>): string[] {
  if (!isRecord(payload) || !Array.isArray(payload.icons) || !isRecord(payload.collections)) return [];
  const ids: string[] = [];
  for (const id of payload.icons) {
    if (typeof id !== "string") continue;
    const parsed = parseIconName(id);
    if (!parsed || !allowed.has(parsed.prefix)) continue;
    const info = payload.collections[parsed.prefix];
    const license = isRecord(info) && isRecord(info.license) ? info.license.spdx : undefined;
    if (!isMitFamilyLicense(license)) continue;
    ids.push(id);
  }
  return ids;
}

export function graphicFromIconSet(payload: unknown, name: string): IconGraphic | undefined {
  if (!isRecord(payload)) return undefined;
  const icons = isRecord(payload.icons) ? payload.icons : {};
  const aliases = isRecord(payload.aliases) ? payload.aliases : {};
  let entry = asEntry(icons[name] ?? aliases[name]);
  for (let depth = 0; entry && !entry.body && entry.parent && depth < 4; depth += 1) {
    entry = asEntry(icons[entry.parent] ?? aliases[entry.parent]);
  }
  if (!entry?.body) return undefined;
  const body = sanitizeIconBody(entry.body);
  const width = positive(entry.width) ?? positive(payload.width);
  const height = positive(entry.height) ?? positive(payload.height);
  if (!body || !width || !height) return undefined;
  return { body, width, height };
}

export function sanitizeIconBody(source: string): string | undefined {
  if (source.length === 0 || source.length > 20_000) return undefined;
  if (/<!--|<!\[CDATA\[|<\?|<script|foreignObject|javascript:|data:|url\s*\(/iu.test(source)) return undefined;
  const chunks: string[] = [];
  const tags = /<\/?([a-zA-Z][\w:-]*)([^<>]*?)\s*(\/?)>/gu;
  let cursor = 0;
  for (const match of source.matchAll(tags)) {
    if (source.slice(cursor, match.index).trim()) return undefined;
    cursor = (match.index ?? 0) + match[0].length;
    const tag = match[1].toLowerCase();
    if (!TAGS.has(tag)) return undefined;
    if (match[0].startsWith("</")) {
      if (match[2].trim() || match[3]) return undefined;
      chunks.push(`</${tag}>`);
      continue;
    }
    const attrs = sanitizeAttributes(match[2]);
    if (attrs === undefined) return undefined;
    chunks.push(match[3] ? `<${tag}${attrs}/>` : `<${tag}${attrs}>`);
  }
  if (source.slice(cursor).trim() || chunks.length === 0) return undefined;
  return chunks.join("");
}

export function collectionsUrl(): string {
  return `${ICONIFY_ORIGIN}/collections`;
}

export function searchUrl(query: string, prefixes: string): string {
  const url = new URL(`${ICONIFY_ORIGIN}/search`);
  url.searchParams.set("query", query);
  url.searchParams.set("limit", "32");
  url.searchParams.set("prefixes", prefixes);
  return url.toString();
}

export function iconDataUrl(prefix: string, names: readonly string[]): string {
  const url = new URL(`${ICONIFY_ORIGIN}/${prefix}.json`);
  url.searchParams.set("icons", [...names].sort().join(","));
  return url.toString();
}

export function prefixGroups(prefixes: readonly string[]): string[] {
  const groups: string[] = [];
  let current = "";
  for (const prefix of prefixes) {
    const next = current ? `${current},${prefix}` : prefix;
    if (current && next.length > 1400) {
      groups.push(current);
      current = prefix;
    } else {
      current = next;
    }
  }
  if (current) groups.push(current);
  return groups;
}

export function createIconify(readJson: (url: string, signal?: AbortSignal) => Promise<unknown>) {
  let prefixes: Promise<Set<string>> | undefined;
  const graphics = new Map<string, IconGraphic>();

  function allowedPrefixes(): Promise<Set<string>> {
    prefixes ??= readJson(collectionsUrl())
      .then((payload) => new Set(mitPrefixesFromCollections(payload)))
      .catch((error: unknown) => {
        prefixes = undefined;
        throw error;
      });
    return prefixes;
  }

  async function remember(ids: readonly string[], signal?: AbortSignal): Promise<IconHit[]> {
    const allowed = await allowedPrefixes();
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    const pending = new Map<string, Set<string>>();
    const accepted: string[] = [];
    for (const id of ids) {
      const parsed = parseIconName(id);
      if (!parsed || !allowed.has(parsed.prefix)) continue;
      accepted.push(id);
      if (graphics.has(id)) continue;
      const names = pending.get(parsed.prefix) ?? new Set<string>();
      names.add(parsed.name);
      pending.set(parsed.prefix, names);
    }
    await Promise.all(
      [...pending].map(async ([prefix, names]) => {
        const payload = await readJson(iconDataUrl(prefix, [...names]), signal);
        for (const name of [...names]) {
          const graphic = graphicFromIconSet(payload, name);
          if (graphic) graphics.set(`${prefix}:${name}`, graphic);
        }
      }),
    );
    const hits: IconHit[] = [];
    for (const id of accepted) {
      const icon = graphics.get(id);
      if (!icon) continue;
      hits.push({ id, label: iconLabel(id), icon });
    }
    return hits;
  }

  return {
    async loadIcon(id: string): Promise<IconLoad> {
      const parsed = parseIconName(id);
      if (!parsed) return { ok: false, reason: "rejected" };
      try {
        const allowed = await allowedPrefixes();
        if (!allowed.has(parsed.prefix)) return { ok: false, reason: "rejected" };
        const [hit] = await remember([id]);
        return hit ? { ok: true, icon: hit.icon } : { ok: false, reason: "rejected" };
      } catch {
        return { ok: false, reason: "unavailable" };
      }
    },
    async search(query: string, signal?: AbortSignal): Promise<IconHit[]> {
      const trimmed = query.trim().slice(0, 64);
      if (!trimmed) return remember(DEFAULT_ICON_IDS, signal);
      const allowed = await allowedPrefixes();
      if (signal?.aborted) throw new DOMException("aborted", "AbortError");
      const groups = prefixGroups([...allowed]);
      const payloads = await Promise.all(groups.map((group) => readJson(searchUrl(trimmed, group), signal)));
      const found: string[] = [];
      const seen = new Set<string>();
      for (const payload of payloads) {
        for (const id of mitIconIds(payload, allowed)) {
          if (seen.has(id) || found.length >= 48) continue;
          seen.add(id);
          found.push(id);
        }
      }
      return remember(found, signal);
    },
  };
}

function sanitizeAttributes(source: string): string | undefined {
  const rendered: string[] = [];
  const attrs = /([:@A-Za-z_][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/gu;
  let cursor = 0;
  for (const match of source.matchAll(attrs)) {
    if (source.slice(cursor, match.index).trim()) return undefined;
    cursor = (match.index ?? 0) + match[0].length;
    const name = match[1].toLowerCase();
    const value = match[3] ?? match[4] ?? "";
    if (!ATTRS.has(name) || !safeAttribute(name, value)) return undefined;
    rendered.push(` ${name}="${escapeXml(value)}"`);
  }
  if (source.slice(cursor).trim()) return undefined;
  return rendered.join("");
}

function safeAttribute(name: string, value: string): boolean {
  if (value.length > 4000 || /[<>&]/.test(value)) return false;
  if (name === "d") return /^[0-9eE.+\-\s,MmLlHhVvCcSsQqTtAaZz]+$/u.test(value);
  if (name === "points" || name === "stroke-dasharray") return /^[0-9eE.+\-\s,]+$/u.test(value);
  if (name === "fill" || name === "stroke") return /^(?:none|currentColor|#[0-9A-Fa-f]{3,8}|rgba?\([0-9.%,\s]+\))$/u.test(value);
  if (name === "stroke-linecap") return /^(?:round|butt|square)$/u.test(value);
  if (name === "stroke-linejoin") return /^(?:round|miter|bevel)$/u.test(value);
  if (name === "fill-rule" || name === "clip-rule") return /^(?:evenodd|nonzero)$/u.test(value);
  if (name === "transform") {
    return /^(?:(?:translate|scale|rotate|skewX|skewY|matrix)\([0-9eE.+\-\s,]+\)\s*)+$/u.test(value);
  }
  return /^[0-9.+\-]+$/u.test(value);
}

function asEntry(value: unknown): IconEntry | undefined {
  if (!isRecord(value)) return undefined;
  return {
    body: typeof value.body === "string" ? value.body : undefined,
    parent: typeof value.parent === "string" ? value.parent : undefined,
    width: typeof value.width === "number" ? value.width : undefined,
    height: typeof value.height === "number" ? value.height : undefined,
  };
}

function positive(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1024 ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
