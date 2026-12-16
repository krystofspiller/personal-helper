import { defineConfig } from "oxfmt";

export default defineConfig({
  ignorePatterns: [
    "**/node_modules/**",
    "**/.vercel/**",
    "pnpm-lock.yaml",
    ".github/workflows/actions.lock",
  ],
});
