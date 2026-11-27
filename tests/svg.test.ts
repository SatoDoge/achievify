import { describe, expect, it } from "vitest";
import { encodeAchievement } from "../src/shared/codec";
import { OGP_HEIGHT, OGP_WIDTH } from "../src/shared/limits";
import { SAMPLE_ACHIEVEMENT } from "../src/shared/sample";
import type { IconGraphic } from "../src/shared/iconify";
import { renderAchievementSvg } from "../src/shared/svg";
import type { Achievement } from "../src/shared/types";
import { renderViewPage } from "../src/worker/page";

const icon: IconGraphic = {
  body: '<path d="M12 19v3"/>',
  width: 24,
  height: 24,
};

const hostile: Achievement = {
  ...SAMPLE_ACHIEVEMENT,
  title: `</title><script>`,
  description: `A&B <ok> "hi"`,
};

describe("svg", () => {
  it("draws the sample inside a fixed OGP canvas and escapes markup", () => {
    const svg = renderAchievementSvg(SAMPLE_ACHIEVEMENT, icon);
    expect(svg).toContain(`width="${OGP_WIDTH}"`);
    expect(svg).toContain(`height="${OGP_HEIGHT}"`);
    expect(svg).toContain('fill="#141820"');
    const text = svg.replace(/<[^>]+>/gu, "");
    expect(text).toContain("時空の歪み");
    expect(text).toContain("デューティー比を120%にするプログラムを実装した");
    expect(svg).toContain("実績解除");
    expect(svg).toContain("M12 19v3");

    const attacked = renderAchievementSvg(hostile, icon);
    expect(attacked).not.toMatch(/<script/iu);
    expect(attacked).toContain("&lt;/title&gt;&lt;script&gt;");
    expect(attacked).toContain("A&amp;B &lt;ok&gt;");
    expect(attacked).not.toContain("<ok>");
  });

  it("uses the rarity glow without printing the rarity name", () => {
    const svg = renderAchievementSvg({ ...SAMPLE_ACHIEVEMENT, rarity: "legendary" }, icon);
    expect(svg).toContain("#ffd36a");
    expect(svg).not.toContain("レジェンダリー");
  });
});

describe("view html", () => {
  it("emits crawler-visible OGP tags without executable markup", () => {
    const data = encodeAchievement(hostile);
    const html = renderViewPage({
      achievement: hostile,
      svg: renderAchievementSvg(hostile, icon),
      pageUrl: `https://achievement.example/a/${data}`,
      imageUrl: `https://achievement.example/og/v1/${data}.png`,
      data,
    });
    expect(html).toContain('property="og:title" content="&lt;/title&gt;&lt;script&gt;"');
    expect(html).toContain('content="summary_large_image"');
    expect(html).toContain(`content="https://achievement.example/og/v1/${data}.png"`);
    expect(html).toContain("利用者が作成した内容です。");
    expect(html).not.toMatch(/<script/iu);
    expect(html.match(/<title>([^<]*)<\/title>/u)?.[1]).toContain("&lt;/title&gt;");
    expect(html).toContain(`href="/?d=${data}"`);
  });
});
