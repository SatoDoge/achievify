import { initWasm, Resvg } from "@resvg/resvg-wasm";
import wasmModule from "@resvg/resvg-wasm/index_bg.wasm";
import { FONT_ASSET_PATH, FONT_FAMILY, RENDERER_VERSION } from "../shared/limits";
import type { Env } from "./env";

let wasmReady: Promise<void> | undefined;
let fontBytes: Uint8Array | undefined;

async function ensureWasm(): Promise<void> {
  if (!wasmReady) {
    wasmReady = initWasm(wasmModule).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "";
      if (!/already/i.test(message)) {
        wasmReady = undefined;
        throw error;
      }
    });
  }
  await wasmReady;
}

async function loadFont(env: Env, origin: string): Promise<Uint8Array> {
  if (fontBytes) return fontBytes;
  const response = await env.ASSETS.fetch(new Request(new URL(FONT_ASSET_PATH, origin)));
  if (!response.ok) throw new Error("font unavailable");
  const bytes = new Uint8Array(await response.arrayBuffer());
  fontBytes = bytes;
  return bytes;
}

export async function rasterizeSvg(svg: string, env: Env, origin: string): Promise<Uint8Array> {
  await ensureWasm();
  const font = await loadFont(env, origin);
  const renderer = new Resvg(svg, {
    font: {
      fontBuffers: [font.slice()],
      defaultFontFamily: FONT_FAMILY,
      sansSerifFamily: FONT_FAMILY,
      loadSystemFonts: false,
    },
    textRendering: 1,
    shapeRendering: 2,
  });
  try {
    const image = renderer.render();
    try {
      const png = image.asPng();
      const copy = new Uint8Array(png.byteLength);
      copy.set(png);
      return copy;
    } finally {
      image.free();
    }
  } finally {
    renderer.free();
  }
}

export function cacheKeyFor(canonicalData: string, origin: string): Request {
  const url = new URL(`/og/v1/${canonicalData}.png`, origin);
  url.searchParams.set("rv", RENDERER_VERSION);
  return new Request(url.toString(), { method: "GET" });
}
