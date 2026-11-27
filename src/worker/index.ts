import { decodeAchievement, encodeAchievement } from "../shared/codec";
import type { IconGraphic } from "../shared/iconify";
import { LIMITS } from "../shared/limits";
import { imagePath, viewPath } from "../shared/paths";
import { renderAchievementSvg } from "../shared/svg";
import type { Achievement } from "../shared/types";
import type { Env } from "./env";
import { publicOrigin } from "./env";
import { cacheKeyFor, rasterizeSvg } from "./image";
import { loadIcon } from "./icons";
import { renderErrorPage, renderViewPage } from "./page";

function text(status: number, message: string): Response {
  return new Response(`${message}\n`, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function html(status: number, body: string): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": status === 200 ? "public, max-age=300" : "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function readData(pathname: string, pattern: RegExp): string | Response {
  const match = pathname.match(pattern);
  if (!match) return text(404, "Not Found");
  const data = match[1] ?? "";
  if (data.length > LIMITS.data || !/^[A-Za-z0-9_-]+$/u.test(data)) {
    return text(400, "URLデータの形式が正しくありません");
  }
  return data;
}

async function iconFor(achievement: Achievement): Promise<IconGraphic | Response> {
  const loaded = await loadIcon(achievement.icon);
  if (loaded.ok) return loaded.icon;
  if (loaded.reason === "unavailable") {
    console.error("icon load failed");
    return text(503, "画像を生成できませんでした");
  }
  return text(400, "未対応のアイコンです");
}

async function handleImage(request: Request, env: Env, ctx: ExecutionContext, data: string): Promise<Response> {
  const decoded = decodeAchievement(data);
  if (!decoded.ok) return text(400, decoded.message);

  const origin = publicOrigin(request, env);
  const cacheKey = cacheKeyFor(encodeAchievement(decoded.achievement), origin);
  const cache = caches.default;
  const hit = await cache.match(cacheKey);
  if (hit) {
    const headers = new Headers(hit.headers);
    headers.set("x-achievify-cache", "HIT");
    return new Response(hit.body, { status: hit.status, headers });
  }

  const icon = await iconFor(decoded.achievement);
  if (icon instanceof Response) return icon;

  let png: Uint8Array;
  try {
    png = await rasterizeSvg(renderAchievementSvg(decoded.achievement, icon), env, origin);
  } catch {
    console.error("png generation failed");
    return text(503, "画像を生成できませんでした");
  }

  const response = new Response(png, {
    headers: {
      "content-type": "image/png",
      "cache-control": "public, max-age=604800",
      "x-content-type-options": "nosniff",
      "x-achievify-cache": "MISS",
    },
  });
  ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => undefined));
  return response;
}

async function handleView(request: Request, env: Env, data: string): Promise<Response> {
  const decoded = decodeAchievement(data);
  if (!decoded.ok) return html(400, renderErrorPage(decoded.message));
  const loaded = await loadIcon(decoded.achievement.icon);
  if (!loaded.ok) {
    if (loaded.reason === "unavailable") {
      console.error("icon load failed");
      return html(503, renderErrorPage("アイコンを読み込めませんでした。時間をおいて再度お試しください。"));
    }
    return html(400, renderErrorPage("未対応のアイコンです"));
  }
  const origin = publicOrigin(request, env);
  const pageUrl = `${origin}${viewPath(data)}`;
  const imageUrl = `${origin}${imagePath(data)}`;
  return html(
    200,
    renderViewPage({
      achievement: decoded.achievement,
      svg: renderAchievementSvg(decoded.achievement, loaded.icon),
      pageUrl,
      imageUrl,
      data,
    }),
  );
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const dynamic = pathname.startsWith("/a/") || pathname.startsWith("/og/");
    if (dynamic && request.method !== "GET" && request.method !== "HEAD") {
      return text(405, "Method Not Allowed");
    }

    if (pathname.startsWith("/og/")) {
      const data = readData(pathname, /^\/og\/v1\/([^/]+)\.png$/u);
      if (data instanceof Response) return data.status === 404 ? text(404, "Not Found") : data;
      return handleImage(request, env, ctx, data);
    }

    if (pathname.startsWith("/a/")) {
      const data = readData(pathname, /^\/a\/([^/]+)$/u);
      if (data instanceof Response) {
        return data.status === 400 ? html(400, renderErrorPage("URLデータの形式が正しくありません")) : text(404, "Not Found");
      }
      return handleView(request, env, data);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
