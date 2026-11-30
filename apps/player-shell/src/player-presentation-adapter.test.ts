import { expect, it } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { createPlayerCore, createPlayerCoreSnapshotV1, dispatchPlayerCoreIntentV1 } from "@world-studio/player-core";
import { derivePlayerStagePresentationV1 } from "./player-presentation-adapter";

it("renders named character positions like author preview, while explicit geometry takes priority", () => {
  for (const [parameters, expected] of [["position=left", 20], ["position=right", 80], ["position=center", 50], ["position=left x=35", 35]] as const) {
    const base = createProjectTemplate("Position", "018f08d8-71a1-7bc2-a627-2f4a843ee152");
    const sceneId = base.manifest.entrySceneId;
    const project = { ...base, assets: { ...base.assets, assets: [{ assetId: "xia", kind: "character" }] }, scripts: { ...base.scripts,
      [sceneId]: { ...base.scripts[sceneId]!, statements: [
        { kind: "direction" as const, id: "show_xia", command: "show", summary: `action=show asset=xia slot=main ${parameters}` },
        { kind: "narration" as const, id: "text", textId: "txt", text: "阅读停点" }, ...base.scripts[sceneId]!.statements
      ] }
    } };
    const state = dispatchPlayerCoreIntentV1(createPlayerCore(project), project, { kind: "primary" });
    const stage = derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state), [{ assetId: "xia", displayName: "小夏", mimeType: "image/png", url: "blob:xia" }]);
    expect(stage.characters).toHaveLength(1); expect(stage.characters[0]?.x).toBe(expected);
  }
});

it("uses a composed character default without changing the story asset, slot, or transform, and falls back when its image is unavailable", () => {
  const base = createProjectTemplate("Portraits", "018f08d8-71a1-7bc2-a627-2f4a843ee152"), sceneId = base.manifest.entrySceneId;
  const project = { ...base, assets: { ...base.assets, assets: [{ assetId: "xia", kind: "character" }] },
    scripts: { [sceneId]: { ...base.scripts[sceneId]!, statements: [
      { kind: "direction", id: "show_xia", command: "show", summary: "action=show asset=xia slot=main x=35 y=92 scale=1.1" },
      { kind: "narration", id: "text", textId: "txt", text: "现在看得清了。" },
      ...base.scripts[sceneId]!.statements,
    ] } } };
  const play = dispatchPlayerCoreIntentV1(createPlayerCore(project), project, { kind: "primary" });
  const snapshot = createPlayerCoreSnapshotV1(play), defaults = new Map([["xia", "xia_smile"]]);
  const body = { assetId: "xia", displayName: "小夏", mimeType: "image/png", url: "blob:xia" };
  const composed = { ...body, assetId: "xia_smile", url: "blob:xia_smile" };
  const fallback = derivePlayerStagePresentationV1(snapshot, [body], undefined, undefined, defaults);
  const result = derivePlayerStagePresentationV1(snapshot, [body, composed], undefined, undefined, defaults);
  expect(fallback.characters[0]).toMatchObject({ assetId: "xia", slot: "main", x: 35, y: 92, scale: 1.1, url: body.url });
  expect(result.characters[0]).toEqual({ ...fallback.characters[0], visualAssetId: composed.assetId, url: composed.url });
});

it("carries authored background appearance through compiled playback into the formal stage image",()=>{
  const base=createProjectTemplate("Background look", "018f08d8-71a1-7bc2-a627-2f4a843ee152"), sceneId=base.manifest.entrySceneId;
  const project={...base,assets:{...base.assets,assets:[{assetId:"courtyard",kind:"background"}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{kind:"direction",id:"bg",command:"background",summary:"action=set asset=courtyard backgroundX=15 backgroundScale=1.4 backgroundRotation=5 backgroundBrightness=65 backgroundBlur=2"},{kind:"narration",id:"line",textId:"words",text:"调色后的画面"},{kind:"end",id:"end",endingName:"完成"}]}}};
  const state=dispatchPlayerCoreIntentV1(createPlayerCore(project),project,{kind:"primary"});
  const stage=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state),[{assetId:"courtyard",displayName:"庭院",mimeType:"image/png",url:"blob:courtyard"}]);
  expect(stage.background?.appearance).toMatchObject({x:15,scale:1.4,rotation:5,brightness:65,blur:2});expect(stage.missingAssetIds).toEqual([]);
});
