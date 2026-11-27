import { createIconify, type IconLoad } from "../shared/iconify";

async function readJson(url: string): Promise<unknown> {
  const cache = caches.default;
  const request = new Request(url);
  const hit = await cache.match(request);
  if (hit) return hit.json();
  const response = await fetch(request, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error("iconify");
  const stored = new Response(await response.arrayBuffer(), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=86400",
    },
  });
  await cache.put(request, stored.clone());
  return stored.json();
}

const icons = createIconify(readJson);

export function loadIcon(id: string): Promise<IconLoad> {
  return icons.loadIcon(id);
}
