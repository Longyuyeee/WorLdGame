import type { JsonObject } from "./types";

export const systemLabels = {
  save: "保存进度", load: "读取进度", history: "剧情历史",
  preferences: "玩家设置", more: "更多操作", title: "回到标题",
} as const;
export type SystemAction = keyof typeof systemLabels;
export const systemActions = Object.keys(systemLabels) as SystemAction[];

export interface SystemMenuConfig extends JsonObject {
  readonly heading: string;
  readonly resume: string;
  readonly entries: readonly (JsonObject & { action: SystemAction; label: string })[];
  readonly columns: 2 | 3;
  readonly anchor: "left" | "center" | "right";
  readonly panel: string;
  readonly accent: string;
  readonly excerpt: boolean;
}

export const defaultSystemMenu: SystemMenuConfig = {
  heading: "暂停菜单", resume: "返回故事", columns: 3, anchor: "center",
  panel: "#102338", accent: "#ffda91", excerpt: true,
  entries: systemActions.map(action => ({action, label: systemLabels[action]})),
};

function text(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= 12 && !/[\r\n]/.test(value);
}
const color = (v: unknown) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

export function isSystemMenu(value: unknown): value is SystemMenuConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  if (Object.keys(row).length !== Object.keys(defaultSystemMenu).length ||
      !text(row.heading) || !text(row.resume) || !color(row.panel) || !color(row.accent) ||
      (row.columns !== 2 && row.columns !== 3) || typeof row.excerpt !== "boolean" ||
      !["left","center","right"].some(anchor => row.anchor === anchor) ||
      !Array.isArray(row.entries) || row.entries.length !== systemActions.length) return false;
  const labels = new Set([row.resume.trim()]);
  const remaining = new Set(systemActions);
  return row.entries.every(entry => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) || Object.keys(entry).length !== 2 ||
        !remaining.delete(entry.action) || !text(entry.label) || labels.has(entry.label.trim())) return false;
    labels.add(entry.label.trim());
    return true;
  });
}
