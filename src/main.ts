import "./styles/main.css";
import "./styles/print.css";
import { registerSW } from "virtual:pwa-register";
import { startRouter } from "./app/router.ts";

startRouter();

// 오프라인 PWA: 첫 방문 뒤 앱 셸과 콘텐츠를 캐시한다. 외부 요청은 없다.
// 새 서비스 워커가 준비되면 배너로 업데이트 여부를 묻는다(수업 중 조용한 교체 방지).
if ("serviceWorker" in navigator) {
  const banner = document.getElementById("update-banner");
  const applyButton = document.getElementById("update-apply");
  const dismissButton = document.getElementById("update-dismiss");
  try {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        if (banner) banner.hidden = false;
      },
    });
    applyButton?.addEventListener("click", () => {
      void updateSW(true);
    });
    dismissButton?.addEventListener("click", () => {
      if (banner) banner.hidden = true;
    });
  } catch (error) {
    console.warn("서비스 워커를 등록하지 못했습니다.", error);
  }
}
