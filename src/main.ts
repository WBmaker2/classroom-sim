import "./styles/main.css";
import "./styles/print.css";
import { registerSW } from "virtual:pwa-register";
import { startRouter } from "./app/router.ts";

startRouter();

// 오프라인 PWA: 첫 방문 뒤 앱 셸과 콘텐츠를 캐시한다. 외부 요청은 없다.
if ("serviceWorker" in navigator) {
  try {
    registerSW({ immediate: true });
  } catch (error) {
    console.warn("서비스 워커를 등록하지 못했습니다.", error);
  }
}
