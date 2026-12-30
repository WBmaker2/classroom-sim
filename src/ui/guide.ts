// 수업 가이드 모달: 40분 흐름, 토론 질문 6개, 반성 카드 인쇄 안내.

import { DISCLAIMER } from "../data/content.ts";
import { h } from "./dom.ts";
import { openModal } from "./modal.ts";

export const CLASS_GUIDE_FLOW: { time: string; title: string; detail: string }[] = [
  { time: "0~5분", title: "안내와 시드 정하기", detail: "가상 학급이라는 점을 알리고, 학급 별칭과 시드를 정해 모두 같은 학급으로 시작할 수 있게 해요." },
  { time: "5~20분", title: "개인 플레이", detail: "4주(20일)를 혼자 운영해요. 선택 전 예상 한 줄을 적으면 결과 뒤에 스스로 생각을 비교해 볼 수 있어요." },
  { time: "20~30분", title: "반성 카드 작성", detail: "주간 반성과 최종 성찰을 적고, 결산 화면에서 반성 카드를 A4로 인쇄해요." },
  { time: "30~38분", title: "모둠 토론", detail: "같은 시드로 다른 선택을 한 친구의 결과를 나란히 놓고, 왜 달라졌는지 이야기해요." },
  { time: "38~40분", title: "정리", detail: "정답이 하나가 아니었다는 점, 누가 더 편하고 누가 불편했는지 나누며 마무리해요." },
];

export const DISCUSSION_QUESTIONS: string[] = [
  "우리 반의 첫 규칙은 누구의 목소리를 가장 많이 담았나요?",
  "자리 배치에서 공정함과 편안함은 어떻게 충돌했나요?",
  "모둠을 친한 친구끼리 만들 때와 섞을 때, 각각 누가 이득을 보고 누가 불편을 봤나요?",
  "예산처럼 한정된 자원을 나눌 때 무엇을 먼저 챙겨야 할까요?",
  "같은 시드로 다른 선택을 한 친구와 결과가 왜 달라졌나요?",
  "다음 학급에서 우리 반이 바꿔 볼 점은 무엇인가요?",
];

export function openGuideModal(): void {
  const body = h(
    "div",
    { class: "guide" },
    h(
      "p",
      { class: "guide-lead" },
      "수업 운영 모드에서 40분 타이머, 토론 질문 카드 6장, 모둠 역할 카드 인쇄, 같은 시드로 시작하는 QR 코드, 카드별 교사용 해설을 함께 쓸 수 있어요.",
    ),
    h(
      "section",
      { class: "guide-section" },
      h("h3", {}, "40분 수업 흐름"),
      h(
        "ol",
        { class: "guide-flow" },
        CLASS_GUIDE_FLOW.map((step) =>
          h(
            "li",
            { class: "guide-step" },
            h("span", { class: "guide-time" }, step.time),
            h("div", {}, h("strong", {}, step.title), h("p", {}, step.detail)),
          ),
        ),
      ),
    ),
    h(
      "section",
      { class: "guide-section" },
      h("h3", {}, "모둠 토론 질문 6개"),
      h(
        "ol",
        { class: "guide-questions" },
        DISCUSSION_QUESTIONS.map((question) => h("li", {}, question)),
      ),
    ),
    h(
      "section",
      { class: "guide-section" },
      h("h3", {}, "반성 카드 인쇄 안내"),
      h(
        "ul",
        { class: "guide-list" },
        h("li", {}, "4주를 마친 뒤 결산 화면에서 ‘반성 카드 인쇄’를 누르면 A4 2장 미리보기가 열려요."),
        h("li", {}, "인쇄 버튼을 누르거나 브라우저의 인쇄 대화상자에서 ‘머리글과 바닥글’을 끄면 깔끔하게 나와요."),
        h("li", {}, "흑백 인쇄에서도 그래프의 점선·라벨·수치 표로 지표 변화를 읽을 수 있어요."),
        h("li", {}, "학생의 선택과 메모는 서버로 보내지지 않으며, 이 기기의 브라우저에만 저장돼요."),
      ),
    ),
    h("p", { class: "guide-disclaimer" }, DISCLAIMER),
  );

  openModal({
    title: "수업 가이드",
    size: "lg",
    initialFocus: "close",
    body,
  });
}
