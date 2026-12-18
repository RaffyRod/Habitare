import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/v": "http://127.0.0.1:8787",
      "/api": "http://127.0.0.1:8787",
      "/health": "http://127.0.0.1:8787",
    },
    watch: {
      ignored: ["**/design/mocks/**", "**/.validate-print/**"],
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: true,
    include: ["src/**/*.test.{ts,tsx}", "server/src/**/*.test.ts"],
  },
});
