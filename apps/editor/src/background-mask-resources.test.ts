import { expect, it } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { compileSceneResourceManifest, parseStory, projectStoryScene } from "@world-studio/story-language";
import { campusStoryProject } from "@world-studio/story-core";
import { createAssetIndex, createBlobDigest } from "@world-studio/project-persistence";
import { createPlayerCore, createPlayerCoreSnapshotV1, dispatchPlayerCoreIntentV1 } from "@world-studio/player-core";
import { derivePlayerStagePresentationV1 } from "../../player-shell/src/player-presentation-adapter";
import { derivePreviewStagePlan, loadPreviewMedia, releasePreviewMedia } from "./preview-media-runtime";
it("retains the outgoing background and imported mask in the clear resource window", () => {
  const document = parseStory('scene "遮罩" @id(mask_scene)\n@background asset=day @id(bg)\nnarrate "旧图" @sid(before) @id(words)\n@background action=clear transition=mask transitionAsset=mask_texture duration=800ms @id(clear)\nend "完成" @id(end)');
  const projected = projectStoryScene(document); if (!projected.ok) throw Error("projection");
  const result = compileSceneResourceManifest({ ...campusStoryProject, entrySceneId: "mask_scene", scenes: [projected.scene] }, { mask_scene: document }, { knownAssetIds: ["day", "mask_texture"] });
  if (!result.ok) throw Error(JSON.stringify(result));
  expect(result.compilation.timelines[0]!.statements.find(s => s.statementId === "clear")!.requiredAssetIds).toEqual(expect.arrayContaining(["day", "mask_texture"]));
});
it("loads an image from UI assets as the clear mask, rejects audio and releases its blob URL", async () => {
  const plan = derivePreviewStagePlan([{ kind: "direction", id: "bg", command: "background", summary: "asset=day" }, { kind: "direction", id: "clear", command: "background", summary: "action=clear transition=mask transitionAsset=texture duration=800ms transitionMaskSoftness=30" }], 1);
  expect(plan.previousBackground?.backgroundEffect?.maskAssetId).toBe("texture");
  const bytes = new Uint8Array([1,2,3]), digest = createBlobDigest(bytes), asset = (assetId: string, kind: "background" | "ui" | "audio", mimeType: string) => ({ assetId, kind, displayName: assetId, source: { digest, byteLength: bytes.length, mimeType }, tags: [] });
  const revoked: string[] = [], factory = { create: (_: Uint8Array, mime: string) => `blob:${mime}:${revoked.length}`, revoke: (url: string) => revoked.push(url) };
  const media = await loadPreviewMedia(plan, { ...createAssetIndex(), assets: [asset("day", "background", "image/png"), asset("texture", "ui", "image/png")] }, { read: async () => bytes }, factory, new AbortController().signal);
  expect(media.errors).toEqual([]); expect(media.backgroundMask?.assetId).toBe("texture"); releasePreviewMedia(media, factory); expect(revoked.length).toBeGreaterThan(0);
  const bad = await loadPreviewMedia(plan, { ...createAssetIndex(), assets: [asset("day", "background", "image/png"), asset("texture", "audio", "audio/wav")] }, { read: async () => bytes }, factory, new AbortController().signal);
  expect(bad.backgroundMask).toBeUndefined(); expect(bad.errors.join()).toContain("incompatible with mask"); releasePreviewMedia(bad, factory);
});
it("resolves the formal player's mask for a clear cue and reports a missing/wrong-type mask", () => {
  const p = createProjectTemplate("mask", "018f08d8-71a1-7bc2-a627-2f4a843ee150"), sceneId = p.manifest.entrySceneId;
  const project = { ...p, assets: { ...p.assets, assets: [{ assetId: "texture", kind: "ui" }] }, scripts: { [sceneId]: { schemaVersion: 1 as const, sceneId, statements: [{ id: "clear", kind: "direction", command: "background", summary: "action=clear transition=mask transitionAsset=texture duration=800ms" }, { id: "line", kind: "narration", textId: "words", text: "已清除" }, { id: "end", kind: "end", endingName: "完成" }] } } };
  const state = dispatchPlayerCoreIntentV1(createPlayerCore(project), project, { kind: "primary" }), snapshot = createPlayerCoreSnapshotV1(state);
  const source = { assetId: "texture", displayName: "texture", mimeType: "image/png", url: "blob:mask" };
  expect(derivePlayerStagePresentationV1(snapshot, [source]).backgroundCue?.mask?.url).toBe("blob:mask");
  expect(derivePlayerStagePresentationV1(snapshot, []).missingAssetIds).toContain("texture");
  expect(derivePlayerStagePresentationV1(snapshot, [{ ...source, mimeType: "audio/wav" }]).missingAssetIds).toContain("texture");
});
