import { webReadingProfileWeight, type WebReadingSegmentWeightPoint as Point, type WebReadingProfileInterpolation as Interpolation } from "@world-studio/project-domain";

/** Visual samples only; step modes include vertical edges instead of drawing misleading diagonals. */
export function readingProfileCurvePolyline(profile: readonly Point[], interpolation: Interpolation = "linear") {
  if (interpolation === "linear") return profile.map(point => `${point.at},${200 - point.weight}`).join(" ");
  const samples: Point[] = profile.length ? [{ ...profile[0]! }] : [];
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1]!, b = profile[i]!;
    if (interpolation === "step-end") samples.push({ at: b.at, weight: a.weight }, { ...b });
    else if (interpolation === "step-start") samples.push({ at: a.at, weight: b.weight }, { ...b });
    else for (let j = 1; j <= 16; j++) { const at = a.at + (b.at - a.at) * j / 16; samples.push({ at, weight: webReadingProfileWeight(profile, at, interpolation) }); }
  }
  return samples.map(point => `${point.at},${200 - point.weight}`).join(" ");
}

export const READING_PROFILE_PRESETS = { focus: { name: "聚焦停顿", interpolation: "smooth" }, double: { name: "双拍强调", interpolation: "ease-out" }, tail: { name: "尾部切换", interpolation: "step-end" }, breath: { name: "轻重呼吸", interpolation: "smooth" } } as const;
export function buildReadingProfilePreset(kind: keyof typeof READING_PROFILE_PRESETS, strength: number, position: number, interpolation: Interpolation = READING_PROFILE_PRESETS[kind]?.interpolation) {
  if (!Object.hasOwn(READING_PROFILE_PRESETS, kind) || !Number.isInteger(strength) || strength < 0 || strength > 100 || !Number.isInteger(position) || position < 10 || position > 90 || !["linear", "smooth", "ease-in", "ease-out", "step-end", "step-start"].includes(interpolation)) throw Error("请选择有效预设；强度为0～100%，强调位置为10～90%的整数。");
  const at = position * 10, half = Math.round(at / 2), later = Math.round((at + 1000) / 2), raw: readonly Point[] = kind === "focus" ? [{ at: 0, weight: 80 }, { at, weight: 190 }, { at: 1000, weight: 80 }] : kind === "double" ? [{ at: 0, weight: 70 }, { at: half, weight: 160 }, { at, weight: 80 }, { at: later, weight: 190 }, { at: 1000, weight: 80 }] : kind === "tail" ? [{ at: 0, weight: 70 }, { at, weight: 100 }, { at: 1000, weight: 190 }] : [{ at: 0, weight: 90 }, { at: half, weight: 160 }, { at, weight: 80 }, { at: later, weight: 160 }, { at: 1000, weight: 90 }];
  return { profile: raw.map(point => ({ at: point.at, weight: Math.round(100 + (point.weight - 100) * strength / 100) })), ...(interpolation !== "linear" ? { profileInterpolation: interpolation } : {}) };
}
