// @vitest-environment node
import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { loadProject, migrateS0Project, withoutWebAuthoringMetadata, type S0Project } from "@world-studio/project-domain";
import branching from "../../../fixtures/projects/branching/project.s0.json";
import { applyTrial, observationSheet, parseTrial, playerArchive, readTrial, trialPlan } from "./first-trial";

const plan = trialPlan(" 找到船。 ", "开始\n\n 观察者专用 ");
const project = loadProject(migrateS0Project(branching as S0Project).files);

describe("首次试玩材料", () => {
  it("validates a portable plan without carrying over project identifiers", () => {
    expect(parseTrial({ ...plan, schemaVersion: 1, projectId: "other" })).toEqual({ goal: "找到船。", steps: ["开始","观察者专用"] });
    expect(() => parseTrial({ ...plan, schemaVersion: 2 })).toThrow();
    expect(() => trialPlan(" ", "a")).toThrow();
    expect(() => trialPlan("开始", "a\n a")).toThrow();
    expect(() => trialPlan("开始", "a".repeat(61))).toThrow();
    expect(() => trialPlan("开始", Array.from({length:17},(_,i) => String(i)).join("\n"))).toThrow();
  });

  it("persists only on the author side and preserves unrelated metadata", () => {
    const input = {...project,manifest:{...project.manifest,preservedFields:{webPublication:{name:"海岸"}}}};
    const next = applyTrial(input,plan);
    expect(readTrial(next)).toEqual(plan);
    expect(withoutWebAuthoringMetadata(next)).toEqual(input);
    expect(applyTrial(next,null)).toEqual(input);
    expect(readTrial(project)).toBeNull();
  });

  it("escapes embedded text in the offline record, even with replacement tokens", () => {
    const name = "</script><img onerror=alert(1)>$&";
    const html = observationSheet({name, version:"1", digest:"demo", plan, game:new Blob()});
    expect(html).not.toContain(name);
    expect(JSON.parse(html.match(/id="trial" type="application\/json">([^<]+)<\/script>/)![1]!).name).toBe(name);
  });

  it("ships the exact game and only the public brief in the ZIP", async () => {
    const bytes = new TextEncoder().encode("正式游戏");
    const trial = {name:"海岸", version:"1", digest:"demo", plan, game: new Blob([bytes])};
    const result = await playerArchive(trial, "海岸.html", new AbortController().signal);
    const raw = await result.arrayBuffer();
    const files = unzipSync(new Uint8Array(raw));
    expect(Object.keys(files).sort()).toEqual(["先读我.txt","海岸.html"]);
    expect(files["海岸.html"]).toEqual(bytes);
    expect(strFromU8(files["先读我.txt"]!)).toContain(plan.goal);
    expect(strFromU8(files["先读我.txt"]!)).not.toContain("观察者专用");
  });
});
