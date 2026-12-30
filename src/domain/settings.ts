import type { AppSettings } from "./types.ts";

export const DEFAULT_SETTINGS: AppSettings = {
  fontSize: "md",
  theme: "light",
  reducedMotion: false,
  contrast: "default",
};

export const STORAGE_KEYS = {
  state: "classroom-sim:v1:state",
  runs: "classroom-sim:v1:runs",
  settings: "classroom-sim:v1:settings",
  packs: "classroom-sim:v1:packs",
} as const;

export const MAX_SEED = 999999;
export const DEFAULT_CLASS_NAME = "우리 반";
export const MAX_RUNS = 3;
