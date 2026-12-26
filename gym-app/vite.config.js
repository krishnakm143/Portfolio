import {defineConfig} from "vitest/config";
import react from "@vitejs/plugin-react";
import {VitePWA} from "vite-plugin-pwa";
import {checkinApi} from "./server/dev.js";

export default defineConfig({
  plugins: [
    react(),
    checkinApi(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "icon-192.png"],
      manifest: {
        name: "Next Rep",
        short_name: "Next Rep",
        description: "Today's workout, your next weight, food and a weekly photo check",
        lang: "en",
        display: "standalone",
        orientation: "portrait",
        background_color: "#dfe4e8",
        theme_color: "#dfe4e8",
        icons: [
          {src: "icon-192.png", sizes: "192x192", type: "image/png"},
          {src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable"}
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        navigateFallbackDenylist: [/^\/api\//]
      }
    })
  ],
  build: {outDir: "build"},
  // Tests have no .test suffix: the portfolio's own test run at the repository root would pick them up.
  test: {include: ["tests/*.{js,jsx}"], exclude: ["tests/setup.js"], setupFiles: "./tests/setup.js"}
});
