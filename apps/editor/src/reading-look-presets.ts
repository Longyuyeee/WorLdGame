import type { WebReadingObject, WebReadingObjectTarget } from "@world-studio/project-domain";

export const readingLooks = [
  { id: "moonlight", name: "月夜玻璃", background: "#22243e", color: "#f6efff", borderColor: "#a48bd9", hover: "#43365f" },
  { id: "paper", name: "纸笺批注", background: "#fff3df", color: "#45312c", borderColor: "#b68a70", hover: "#f2d8bc" },
  { id: "mint", name: "薄荷轻语", background: "#163e3b", color: "#ddfff4", borderColor: "#6cd7b6", hover: "#28675e" },
] as const;

export function applyReadingLook(object: WebReadingObject, target: WebReadingObjectTarget, look: typeof readingLooks[number]): WebReadingObject {
  return { ...object, appearance: {
    ...object.appearance,
    normal: { ...object.appearance?.normal, color: look.color, background: look.background, borderColor: look.borderColor, borderWidth: 1, radius: target === "name" ? 8 : 16 },
    ...(target === "choice" ? {
      hover: { ...object.appearance?.hover, background: look.hover },
      selected: { ...object.appearance?.selected, borderColor: look.borderColor, borderWidth: 2 },
    } : {}),
  } };
}
