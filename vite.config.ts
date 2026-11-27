import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const plugins = [];
  if (!process.env.VITEST) {
    const { cloudflare } = await import("@cloudflare/vite-plugin");
    plugins.push(cloudflare());
  }
  return {
    plugins,
    server: {
      port: 5173,
      strictPort: true,
      allowedHosts: [".trycloudflare.com"],
    },
    test: {
      environment: "node",
      include: ["tests/**/*.test.ts"],
      testTimeout: 30_000,
    },
  };
});
