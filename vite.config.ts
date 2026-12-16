import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    cloudflare(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["apple-touch-icon-180x180.png", "favicon.ico"],
      manifest: {
        name: "Bonsai Lapse",
        short_name: "BonsaiLapse",
        description: "盆栽の成長を記録してタイムラプスにするアプリ",
        lang: "ja",
        display: "standalone",
        orientation: "portrait",
        background_color: "#f6f6f3",
        theme_color: "#f6f6f3",
        icons: [
          { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          {
            src: "maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // API・Access ログイン入口・Access のコールバック(/cdn-cgi/access/authorized
        // など)は Service Worker を通さない。/cdn-cgi/ をキャッシュした index.html で
        // 返してしまうと、ログイン後に CF_Authorization Cookie がセットされず
        // 何度ログインしても API が失敗し続ける
        navigateFallbackDenylist: [/^\/api\//, /^\/login/, /^\/cdn-cgi\//],
      },
    }),
  ],
});
