export interface Env {
  ASSETS: Fetcher;
  PUBLIC_ORIGIN?: string;
}

export function publicOrigin(request: Request, env: Env): string {
  const configured = env.PUBLIC_ORIGIN?.trim().replace(/\/$/u, "");
  if (configured && /^https?:\/\/[^/\s]+$/u.test(configured)) return configured;
  return new URL(request.url).origin;
}
