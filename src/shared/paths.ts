import type { Achievement } from "./types";

export function viewPath(data: string): string {
  return `/a/${data}`;
}

export function imagePath(data: string): string {
  return `/og/v1/${data}.png`;
}

export function editorPath(data: string): string {
  return `/?d=${encodeURIComponent(data)}`;
}

export function xIntentUrl(
  achievement: Pick<Achievement, "title" | "description">,
  pageUrl: string,
): string {
  const intent = new URL("https://twitter.com/intent/tweet");
  intent.searchParams.set("text", `${achievement.title}\n${achievement.description}`);
  intent.searchParams.set("url", pageUrl);
  return intent.toString();
}
