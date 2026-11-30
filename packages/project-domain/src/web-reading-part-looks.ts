import type { WebReadingRevealPartStyle } from "./web-player-reading-objects";

/** Independent local starting values; other overrides remain available for further editing. */
export const WEB_READING_PART_LOOKS = [
  { name: "柔光疏排", icon: "✦", hint: "暖金辉光 · 宽字距", value: { fontScale: 115, letterSpacing: .08, color: "#f9ebc6", stroke: null, shadow: { x: 0, y: 0, blur: 12, color: "#ffd58a", opacity: 70 } } },
  { name: "霓虹注释", icon: "◈", hint: "冷光描边 · 轻疏字距", value: { letterSpacing: .06, color: "#a7deff", stroke: { width: .6, color: "#243148" }, shadow: { x: 0, y: 0, blur: 12, color: "#a7deff", opacity: 80 } } },
  { name: "胶片字幕", icon: "▤", hint: "宋体底色 · 紧实投影", value: { font: "serif", fontScale: 105, letterSpacing: .04, color: "#fff1d6", background: "#302b36", stroke: { width: .4, color: "#241b2a" }, shadow: { x: 1, y: 2, blur: 3, color: "#090b18", opacity: 85 } } },
  { name: "轻墨小字", icon: "〰", hint: "小号宋体 · 清简装饰", value: { font: "serif", fontScale: 90, letterSpacing: .02, color: "#b9bac9", background: "transparent", stroke: null, shadow: null } }
] as const satisfies readonly { name: string; icon: string; hint: string; value: WebReadingRevealPartStyle }[];
