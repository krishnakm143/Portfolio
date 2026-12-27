import {defineConfig} from "vitest/config";
import react from "@vitejs/plugin-react";
import {gymApi} from "./server/dev.js";

export default defineConfig({
  plugins: [react(), process.env.VITEST ? null : gymApi()],
  // The security policy allows files from this site only, so nothing may be turned into a data: address.
  build: {outDir: "build", assetsInlineLimit: 0},
  test: {
    include: ["tests/**/*.{js,jsx}"],
    exclude: ["tests/setup.js", "**/node_modules/**"],
    setupFiles: "./tests/setup.js"
  }
});
