// 설정 모달: 글자 크기·테마·모션 줄이기·고대비·소리 없음 안내·백업 내보내기/가져오기·데이터 전체 삭제·면책.

import { store } from "../app/store.ts";
import { DISCLAIMER } from "../data/content.ts";
import { formatByteSize, getBackupReminder } from "../domain/storage-status.ts";
import { h } from "./dom.ts";
import { iconInfo, iconTrash } from "./icons.ts";
import { confirmTwice, openConfirmDialog, openModal } from "./modal.ts";

function downloadJson(filename: string, text: string): void {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function compactDate(date: Date): string {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}

function formatBackupMoment(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const datePart = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
  const timePart = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return `${datePart} ${timePart}`;
}

export function openSettingsModal(): void {
  openModal({
    title: "설정",
    size: "md",
    body: (close) => {
      const settings = store.getSettings();
      const statusBox = h("p", { class: "pack-status", role: "status" });
      const errorBox = h("ul", { class: "pack-errors", role: "alert", hidden: true });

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

      const spacingRow = h(
        "label",
        { class: "toggle-row" },
        h(
          "span",
          { class: "toggle-copy" },
          h("strong", {}, "읽기 편한 간격"),
          h("span", {}, "줄 간격·자간·단어 간격을 넓혀 긴 글을 읽기 쉽게 보여 줘요."),
        ),
        h("input", {
          type: "checkbox",
          name: "settings-readable-spacing",
          checked: settings.readableSpacing,
          onChange: (event: Event) => store.updateSettings({ readableSpacing: (event.currentTarget as HTMLInputElement).checked }),
        }),
      );

      const contrastRow = h(
        "label",
        { class: "toggle-row" },
        h(
          "span",
          { class: "toggle-copy" },
          h("strong", {}, "고대비·색약 친화"),
          h("span", {}, "테두리와 글자 대비를 높이고, 그래프는 색뿐 아니라 점선·라벨·수치로 구분해요."),
        ),
        h("input", {
          type: "checkbox",
          name: "settings-contrast",
          checked: settings.contrast === "high",
          onChange: (event: Event) => store.updateSettings({ contrast: (event.currentTarget as HTMLInputElement).checked ? "high" : "default" }),
        }),
      );

      const soundRow = h(
        "div",
        { class: "info-row" },
        h("span", { class: "info-row-icon" }, iconInfo()),
        h("div", {}, h("strong", {}, "소리 없음"), h("p", {}, "이 앱은 알림음이나 배경 음악을 사용하지 않아요. 조용한 교실에서도 그대로 쓸 수 있어요.")),
      );

      const backupStatusBox = h("div", { class: "backup-status-card", "aria-live": "polite" });
      const renderBackupStatus = (): void => {
        const info = store.getBackupInfo();
        const reminder = getBackupReminder(info.lastBackupAt, new Date());
        backupStatusBox.replaceChildren(
          h(
            "p",
            { class: "backup-usage" },
            h("span", {}, "이 기기 저장 용량 "),
            h("strong", {}, formatByteSize(info.usageBytes)),
          ),
          h(
            "p",
            { class: "backup-last" },
            info.lastBackupAt ? `마지막 백업: ${formatBackupMoment(info.lastBackupAt)}` : "마지막 백업: 아직 없음",
          ),
          h("p", { class: `backup-reminder${reminder.stale ? " is-stale" : ""}` }, reminder.message),
        );
      };
      renderBackupStatus();

      const exportButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary",
          onClick: () => {
            errorBox.hidden = true;
            const now = new Date();
            const filename = `classroom-sim-backup-${compactDate(now)}.json`;
            const backup = store.exportBackup();
            downloadJson(filename, JSON.stringify(backup, null, 2));
            statusBox.textContent = `‘${filename}’ 파일로 내보냈어요. 이 파일에는 진행 상태·지난 운영·설정·사용자 팩이 담겨요.`;
            renderBackupStatus();
          },
        },
        "백업 내보내기",
      );

      const importInput = h("input", {
        id: "settings-import-file",
        type: "file",
        accept: "application/json,.json",
        class: "sr-only",
        "aria-label": "백업 파일 선택",
      }) as HTMLInputElement;

      importInput.addEventListener("change", async () => {
        errorBox.hidden = true;
        errorBox.replaceChildren();
        statusBox.textContent = "";
        const file = importInput.files?.[0];
        importInput.value = "";
        if (!file) return;
        if (file.size > 3_000_000) {
          errorBox.hidden = false;
          errorBox.replaceChildren(h("li", {}, "백업 파일이 너무 커요. 3MB 이하의 백업 JSON 파일을 골라 주세요."));
          return;
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(await file.text());
        } catch {
          errorBox.hidden = false;
          errorBox.replaceChildren(h("li", {}, "백업 파일을 읽지 못했어요. JSON 파일이 손상되지 않았는지 확인해 주세요."));
          return;
        }
        const confirmed = await openConfirmDialog({
          title: "백업을 가져올까요?",
          message: "지금 이 기기에 있는 진행 상태·지난 운영·설정·사용자 팩이 백업 파일의 내용으로 바뀌어요.",
          detail: "가져온 뒤에는 되돌릴 수 없어요. 필요한 기록은 먼저 ‘백업 내보내기’로 저장해 두세요.",
          confirmLabel: "백업 가져오기",
          cancelLabel: "취소",
          danger: true,
        });
        if (!confirmed) return;
        const result = store.importBackup(parsed);
        if (!result.ok) {
          errorBox.hidden = false;
          errorBox.replaceChildren(...result.errors.slice(0, 12).map((message) => h("li", {}, message)));
          statusBox.textContent = "백업을 가져오지 못했어요. 파일 내용을 확인해 주세요.";
          return;
        }
        close();
        window.dispatchEvent(new Event("classroom-sim:refresh"));
      });

      const importButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary",
          onClick: () => importInput.click(),
        },
        "백업 가져오기",
      );

      const deleteButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-danger-soft",
          onClick: async () => {
            const confirmed = await confirmTwice({
              title: "저장된 데이터를 모두 삭제할까요?",
              message: "진행 중인 학급, 지난 운영 기록, 설정, 사용자 팩이 이 기기에서 모두 사라져요.",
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
        contrastRow,
        spacingRow,
        soundRow,
        h(
          "section",
          { class: "settings-danger" },
          h("h3", {}, "데이터 관리"),
          h("p", {}, "기록은 서버로 보내지 않고 이 브라우저에만 저장해요. 실제 학생 이름이나 학교 정보는 적지 마세요."),
          h("p", {}, "백업 파일에는 진행 상태·지난 운영·설정·사용자 팩이 담기며, 파일은 이 기기에만 내려받아요."),
          backupStatusBox,
          h("div", { class: "backup-actions" }, exportButton, importButton, importInput),
          errorBox,
          statusBox,
          deleteButton,
        ),
        h(
          "section",
          { class: "settings-about" },
          h("h3", {}, "안내"),
          h("p", {}, DISCLAIMER),
          h("p", { class: "settings-version" }, "가상 학급 경영 시뮬레이터 v1.2.0 · 오프라인 PWA · 외부 요청 없음"),
        ),
      );
    },
  });
}
