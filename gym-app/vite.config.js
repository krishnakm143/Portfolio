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
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Next Rep",
        short_name: "Next Rep",
        description: "Today's workout, your next weight, food and a weekly photo check",
        lang: "en",
        display: "standalone",
        orientation: "portrait",
        background_color: "#000000",
        theme_color: "#000000",
        icons: [
          {src: "icon-192.png", sizes: "192x192", type: "image/png"},
          {src: "icon-512.png", sizes: "512x512", type: "image/png"},
          {src: "icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable"}
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,webp,bin}"],
        navigateFallbackDenylist: [/^\/api\//]
      }
    })
  ],
  build: {outDir: "build"},
  // Tests have no .test suffix: the portfolio's own test run at the repository root would pick them up.
  test: {include: ["tests/*.{js,jsx}"], exclude: ["tests/setup.js"], setupFiles: "./tests/setup.js"}
});
