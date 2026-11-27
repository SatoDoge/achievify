import { describe, expect, it } from "vitest";
import {
  createIconify,
  graphicFromIconSet,
  isMitFamilyLicense,
  mitIconIds,
  mitPrefixesFromCollections,
  parseIconName,
  sanitizeIconBody,
} from "../src/shared/iconify";
import { validateAchievement } from "../src/shared/validate";
import { SAMPLE_ACHIEVEMENT } from "../src/shared/sample";

const mic = `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M12 19v3"/><rect width="6" height="13" x="9" y="2" rx="3"/></g>`;

describe("iconify licenses", () => {
  it("keeps MIT-family SPDX identifiers and drops the rest", () => {
    expect(isMitFamilyLicense("MIT")).toBe(true);
    expect(isMitFamilyLicense("MIT-0")).toBe(true);
    expect(isMitFamilyLicense("ISC")).toBe(false);
    expect(isMitFamilyLicense("Apache-2.0")).toBe(false);
    expect(isMitFamilyLicense("CC-BY-4.0")).toBe(false);
    expect(isMitFamilyLicense("BSD-3-Clause")).toBe(false);

    const prefixes = mitPrefixesFromCollections({
      tabler: { license: { spdx: "MIT" } },
      lucide: { license: { spdx: "ISC" } },
      mdi: { license: { spdx: "Apache-2.0" } },
      "not a prefix": { license: { spdx: "MIT" } },
    });
    expect(prefixes).toEqual(["tabler"]);
  });

  it("hides non-MIT icons even when a search payload includes them", () => {
    const ids = mitIconIds(
      {
        icons: ["tabler:cat", "mdi:cat", "lucide:cat", "nope"],
        collections: {
          tabler: { license: { spdx: "MIT" } },
          mdi: { license: { spdx: "Apache-2.0" } },
          lucide: { license: { spdx: "ISC" } },
        },
      },
      new Set(["tabler", "mdi", "lucide"]),
    );
    expect(ids).toEqual(["tabler:cat"]);
  });
});

describe("iconify graphics", () => {
  it("accepts prefix:name and sanitizes icon bodies", () => {
    expect(parseIconName("tabler:microphone")).toEqual({ prefix: "tabler", name: "microphone" });
    expect(parseIconName("mic")).toBeUndefined();
    expect(parseIconName("mdi:home")).toEqual({ prefix: "mdi", name: "home" });
    expect(parseIconName("../x:y")).toBeUndefined();
    expect(sanitizeIconBody(mic)).toContain('d="M12 19v3"');
    expect(sanitizeIconBody(`${mic}<script>alert(1)</script>`)).toBeUndefined();
    expect(sanitizeIconBody('<path d="M0 0" fill="url(#paint)"/>')).toBeUndefined();
    expect(
      graphicFromIconSet({ width: 24, height: 24, icons: { microphone: { body: mic } } }, "microphone")?.body,
    ).toContain("currentColor");
  });

  it("loads only icons whose set is MIT", async () => {
    const client = createIconify(async (url) => {
      if (url.endsWith("/collections")) {
        return {
          tabler: { license: { spdx: "MIT" } },
          mdi: { license: { spdx: "Apache-2.0" } },
        };
      }
      if (url.includes("/tabler.json")) {
        return { width: 24, height: 24, icons: { microphone: { body: mic } } };
      }
      return { width: 24, height: 24, icons: { home: { body: mic } } };
    });
    expect((await client.loadIcon("tabler:microphone")).ok).toBe(true);
    expect(await client.loadIcon("mdi:home")).toEqual({ ok: false, reason: "rejected" });
    expect(validateAchievement({ ...SAMPLE_ACHIEVEMENT, icon: "tabler:microphone" }).ok).toBe(true);
    expect(validateAchievement({ ...SAMPLE_ACHIEVEMENT, icon: "mic" }).ok).toBe(false);
  });
});
