import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages 하위 경로 배포 때는 VITE_BASE=/classroom-sim/ 처럼 넘긴다.
const base = process.env.VITE_BASE ?? "/";

// 빌드 산출물에는 설계 문서의 엄격한 CSP를 그대로 넣는다.
// 개발 서버에서는 Vite가 CSS를 <style>로 주입하고 HMR 웹소켓을 쓰므로 그 부분만 완화한다.
const PROD_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
const DEV_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws:; base-uri 'none'; form-action 'none'";

function injectCsp(): Plugin {
  return {
    name: "classroom-sim-inject-csp",
    transformIndexHtml(html, ctx) {
      const policy = ctx.server ? DEV_CSP : PROD_CSP;
      return html.replace("<!--CSP-->", `<meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    },
  };
}

export default defineConfig({
  base,
  plugins: [
    injectCsp(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      includeAssets: ["icons/favicon.svg", "icons/apple-touch-icon.png"],
      manifest: {
        name: "가상 학급 경영 시뮬레이터",
        short_name: "학급 경영",
        description:
          "4주(20일) 동안 가상 학급의 자리·모둠·규칙·갈등·행사를 결정하고 8명의 가상 학생과 참여·안전·공정·책임의 변화를 돌아보는 교실 경영 시뮬레이션",
        lang: "ko",
        dir: "ltr",
        start_url: ".",
        scope: ".",
        display: "standalone",
        orientation: "any",
        background_color: "#e4e9db",
        theme_color: "#263a2e",
        categories: ["education", "games"],
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,webmanifest}"],
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  build: {
    target: "es2022",
    sourcemap: false,
  },
});
