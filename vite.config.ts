import { generateNotices } from "./scripts/notices";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [{ name: "flowstep-notices", configResolved: generateNotices }],
  base: "./",
  build: { target: "es2022", sourcemap: false },
  server: { host: "0.0.0.0", port: 5173, strictPort: true },
  test: { include: ["src/**/*.test.ts", "scripts/**/*.test.ts"] },
});
