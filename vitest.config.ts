import { defineConfig } from "vitest/config";
import path from "path";

// Deliberately separate from vite.config.ts: that config sets `root` to client/,
// which would hide the server/ and shared/ tests from the runner.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  test: {
    environment: "node",
    include: ["server/**/*.test.ts", "shared/**/*.test.ts", "client/src/**/*.test.{ts,tsx}"],
    // No global setup, no DB, no network. Tests that need those are integration
    // tests and belong behind an explicit opt-in — see .claude/rules/evidence-standard.md.
  },
});
