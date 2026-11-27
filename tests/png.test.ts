import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { FONT_FAMILY, OGP_HEIGHT, OGP_WIDTH } from "../src/shared/limits";
import { SAMPLE_ACHIEVEMENT } from "../src/shared/sample";
import { renderAchievementSvg } from "../src/shared/svg";

beforeAll(async () => {
  const wasm = await readFile(new URL("../node_modules/@resvg/resvg-wasm/index_bg.wasm", import.meta.url));
  await initWasm(wasm);
});

describe("png", () => {
  it("rasterizes a wide transparent achievement card", async () => {
    const font = new Uint8Array(await readFile(new URL("../public/fonts/NotoSansJP-Regular.ttf", import.meta.url)));
    const started = performance.now();
    const renderer = new Resvg(
      renderAchievementSvg(SAMPLE_ACHIEVEMENT, {
        body: '<path d="M12 19v3"/>',
        width: 24,
        height: 24,
      }),
      {
        font: {
          fontBuffers: [font],
          defaultFontFamily: FONT_FAMILY,
          sansSerifFamily: FONT_FAMILY,
          loadSystemFonts: false,
        },
      },
    );
    const image = renderer.render();
    const png = image.asPng();
    const elapsed = performance.now() - started;
    expect(png[0]).toBe(0x89);
    expect(png[1]).toBe(0x50);
    expect(image.width).toBe(OGP_WIDTH);
    expect(image.height).toBe(OGP_HEIGHT);
    expect(image.pixels[3]).toBe(0);
    const band = (315 * image.width + 600) * 4;
    expect(image.pixels[band + 3]).toBe(255);
    expect(png.byteLength).toBeGreaterThan(5_000);
    let ink = 0;
    const pixels = image.pixels;
    for (let index = 0; index < pixels.length; index += 16) {
      if (pixels[index] > 180) ink += 1;
    }
    expect(ink).toBeGreaterThan(100);
    console.info(`sample png ${Math.round(elapsed)}ms ${png.byteLength} bytes`);
    image.free();
    renderer.free();
  });
});
