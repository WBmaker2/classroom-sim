/** 전역 라이브 리전에 화면 전환·결과 요약을 알린다. */
export function announce(message: string): void {
  if (typeof document === "undefined") return;
  const region = document.getElementById("live-region");
  if (!region) return;
  region.textContent = "";
  window.setTimeout(() => {
    region.textContent = message;
  }, 30);
}
