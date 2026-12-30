// 저장 공간·마지막 백업 안내 문구를 만드는 순수 함수. 설정 모달에서 쓴다.

export type BackupReminder = {
  /** 마지막 백업 후 지난 날짜(올림). 백업 기록이 없으면 null. */
  days: number | null;
  stale: boolean;
  message: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function formatByteSize(bytes: number): string {
  const value = Number.isFinite(bytes) ? Math.max(0, bytes) : 0;
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

/** 마지막 백업 시각을 기준으로 7일 이상 지났는지 알려 준다. */
export function getBackupReminder(lastBackupIso: string | null, now: Date = new Date(), staleDays = 7): BackupReminder {
  if (!lastBackupIso) {
    return {
      days: null,
      stale: true,
      message: "아직 백업하지 않았어요. 기기를 바꾸기 전에 백업해 두세요.",
    };
  }
  const last = new Date(lastBackupIso).getTime();
  if (Number.isNaN(last)) {
    return {
      days: null,
      stale: true,
      message: "마지막 백업 시각을 읽지 못했어요. 새로 백업해 두세요.",
    };
  }
  const elapsed = Math.max(0, now.getTime() - last);
  const days = Math.floor(elapsed / DAY_MS);
  if (days >= staleDays) {
    return {
      days,
      stale: true,
      message: `마지막 백업은 ${days}일 전이에요. ${staleDays}일이 지났으니 새로 백업해 두세요.`,
    };
  }
  return {
    days,
    stale: false,
    message: days === 0 ? "오늘 백업했어요." : `마지막 백업은 ${days}일 전이에요.`,
  };
}
