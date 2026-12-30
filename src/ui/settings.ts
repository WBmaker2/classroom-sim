// 설정 모달: 글자 크기·테마·모션 줄이기·소리 없음 안내·데이터 전체 삭제·면책.

import { store } from "../app/store.ts";
import { DISCLAIMER } from "../data/content.ts";
import { h } from "./dom.ts";
import { iconInfo, iconTrash } from "./icons.ts";
import { confirmTwice, openModal } from "./modal.ts";

export function openSettingsModal(): void {
  openModal({
    title: "설정",
    size: "md",
    body: (close) => {
      const settings = store.getSettings();

      const fontSizeGroup = h(
        "fieldset",
        { class: "choice-group" },
        h("legend", {}, "글자 크기"),
        h(
          "div",
          { class: "segmented" },
          [
            { value: "md", label: "보통" },
            { value: "lg", label: "크게" },
          ].map((item) =>
            h(
              "label",
              { class: "segment" },
              h("input", {
                type: "radio",
                name: "settings-font-size",
                value: item.value,
                checked: settings.fontSize === item.value,
                onChange: () => store.updateSettings({ fontSize: item.value as "md" | "lg" }),
              }),
              h("span", {}, item.label),
            ),
          ),
        ),
      );

      const themeGroup = h(
        "fieldset",
        { class: "choice-group" },
        h("legend", {}, "테마"),
        h(
          "div",
          { class: "segmented" },
          [
            { value: "light", label: "밝게" },
            { value: "dark", label: "어둡게" },
          ].map((item) =>
            h(
              "label",
              { class: "segment" },
              h("input", {
                type: "radio",
                name: "settings-theme",
                value: item.value,
                checked: settings.theme === item.value,
                onChange: () => store.updateSettings({ theme: item.value as "light" | "dark" }),
              }),
              h("span", {}, item.label),
            ),
          ),
        ),
      );

      const motionRow = h(
        "label",
        { class: "toggle-row" },
        h("span", { class: "toggle-copy" }, h("strong", {}, "모션 줄이기"), h("span", {}, "지표 막대와 화면 전환을 부드러운 움직임 없이 보여 줘요.")),
        h("input", {
          type: "checkbox",
          name: "settings-reduced-motion",
          checked: settings.reducedMotion,
          onChange: (event: Event) => store.updateSettings({ reducedMotion: (event.currentTarget as HTMLInputElement).checked }),
        }),
      );

      const soundRow = h(
        "div",
        { class: "info-row" },
        h("span", { class: "info-row-icon" }, iconInfo()),
        h("div", {}, h("strong", {}, "소리 없음"), h("p", {}, "이 앱은 알림음이나 배경 음악을 사용하지 않아요. 조용한 교실에서도 그대로 쓸 수 있어요.")),
      );

      const deleteButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-danger-soft",
          onClick: async () => {
            const confirmed = await confirmTwice({
              title: "저장된 데이터를 모두 삭제할까요?",
              message: "진행 중인 학급, 지난 운영 기록, 설정이 이 기기에서 모두 사라져요.",
              confirmLabel: "삭제할게요",
              secondTitle: "정말 모두 삭제할까요?",
              secondMessage: "삭제한 데이터는 되돌릴 수 없어요. 지금 화면의 학급도 처음 상태로 돌아가요.",
              finalLabel: "데이터 전체 삭제",
            });
            if (!confirmed) return;
            store.clearAllData();
            close();
            const alreadyHome = window.location.hash === "#/home" || window.location.hash === "";
            if (alreadyHome) {
              window.dispatchEvent(new Event("classroom-sim:refresh"));
            } else {
              window.location.hash = "#/home";
            }
          },
        },
        iconTrash(),
        h("span", {}, "데이터 전체 삭제"),
      );

      return h(
        "div",
        { class: "settings" },
        h("p", { class: "settings-lead" }, "바꾸는 즉시 적용되고 이 기기에 저장돼요."),
        h("div", { class: "settings-grid" }, fontSizeGroup, themeGroup),
        motionRow,
        soundRow,
        h(
          "section",
          { class: "settings-danger" },
          h("h3", {}, "데이터 관리"),
          h("p", {}, "기록은 서버로 보내지 않고 이 브라우저에만 저장해요. 실제 학생 이름이나 학교 정보는 적지 마세요."),
          deleteButton,
        ),
        h(
          "section",
          { class: "settings-about" },
          h("h3", {}, "안내"),
          h("p", {}, DISCLAIMER),
          h("p", { class: "settings-version" }, "가상 학급 경영 시뮬레이터 v1.0.0 · 오프라인 PWA · 외부 요청 없음"),
        ),
      );
    },
  });
}
