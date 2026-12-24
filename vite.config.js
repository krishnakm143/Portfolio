import {defineConfig} from "vitest/config";
import react from "@vitejs/plugin-react";

// Netlify sets URL to the site's own address, so link previews follow a rename at the next build.
const siteUrl = process.env.URL ?? "https://beamish-cascaron-0a2f87.netlify.app";

export default defineConfig({
  plugins: [react(), {name: "site-url", transformIndexHtml: html => html.replaceAll("%SITE_URL%", siteUrl)}],
  build: {outDir: "build"},
  test: {environment: "jsdom", setupFiles: "./src/test-setup.js"}
});
