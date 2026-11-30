import { describe, expect, it } from "vitest";
import { createAssetIndex } from "@world-studio/project-persistence";
import { describeDirection } from "./direction-description";

const index = createAssetIndex();
const direction = (command: "background" | "show" | "audio" | "textbox", summary: string) => ({ kind: "direction" as const, id: "cue", command, summary });
describe("author-readable direction summaries", () => {
  it("shows the full reaction-relative exit timing and authored direction",()=>{
    const result=describeDirection(direction("show","action=show motion=breathe motionLoop=true motionReaction=nod motionReactionDuration=500ms motionReactionRepeat=2 motionExit=slide-out motionExitDirection=left motionExitDuration=900ms motionExitAfter=after-reaction motionExitDelay=200ms"),index);
    expect(result).toContain("人物组合演出");expect(result).toContain("向左移出 · 从1200ms退场 900ms");
  });
  it("describes preserving a performance and reaction-only handoffs without claiming a stop",()=>{
    const kept=describeDirection(direction("show","action=show motion=none motionHandoff=keep portraitFade=450ms"),index);
    expect(kept).toContain("保留正在播放的表现");expect(kept).toContain("表情淡变 450ms");expect(kept).not.toContain("停止动效");
    expect(describeDirection(direction("show","action=show motion=none motionReaction=nod motionHandoff=reaction"),index)).toContain("保留持续表现 · 更新轻轻点头");
  });
  it("names the authored combination without calling a static idle layer a stop",()=>{
    expect(describeDirection(direction("show","action=show motion=none motionEnter=rise-in motionReaction=nod"),index)).toContain("组合演出 · 轻步入场＋轻轻点头");
  });
  it("names new character reactions and their continuous scope", () => {
    for (const [motion,label] of [["sway","轻轻摇摆"],["float","悬浮起伏"],["shake","紧张轻颤"],["nod","轻轻点头"]]) {
      expect(describeDirection(direction("show", `action=show motion=${motion}`), index)).toContain(label);
    }
    expect(describeDirection(direction("show", "action=show motion=sway motionLoop=true"), index)).toContain("持续循环");
  });
  it("marks unresolved media rather than displaying a technical asset id as its name", () => {
    expect(describeDirection(direction("background", "asset=missing_background transition=fade duration=300ms"), index)).toBe("切换背景 · 素材未找到 · 淡入淡出 300ms");
  });
  it("keeps the selected audio channel and volume understandable", () => {
    expect(describeDirection(direction("audio", "action=play bus=bgm volume=0.35"), index)).toBe("播放背景音乐 · 音量 35%");
  });
  it("does not summarize ambiguous or legacy arguments as a confirmed action", () => {
    for (const summary of ["action=hide action=show", "someone enters from left"]) expect(describeDirection(direction("show", summary), index)).toContain("待检查");
  });
  it("uses the actual textbox reset action", () => {
    expect(describeDirection(direction("textbox", "action=reset"), index)).toBe("恢复默认对白框");
  });
});

it("identifies authored background composition and color in the collapsed story summary",()=>{
  expect(describeDirection(direction("background","asset=courtyard backgroundX=15 backgroundBrightness=65"),index)).toContain("自定背景构图 · 背景调色");
  expect(describeDirection(direction("background","asset=courtyard backgroundX=0 backgroundBrightness=100"),index)).not.toContain("背景调色");
  expect(describeDirection(direction("background","asset=courtyard backgroundMotionEnabled=true backgroundCompositionDuration=4000ms backgroundColorDuration=2000ms backgroundColorDelay=1000ms"),index)).toContain("背景外观变化 4000ms");
});
