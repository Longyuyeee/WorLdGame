import { expect, it } from "vitest";
import { createProjectTemplate, exportProjectBinaryZip, importProjectBinaryZip, layeredPortraitOf, loadProject, saveProject, type LayeredPortrait } from "@world-studio/project-domain";
import { createBlobDigest } from "@world-studio/project-persistence";
import { exportCharacterBundle, prepareCharacterBundle, readCharacterBundle } from "./character-bundle";
import type { MotionPreset } from "./motion-presets";

const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j4WQAAAAASUVORK5CYII="), value => value.charCodeAt(0));
const digest = createBlobDigest(png);
const a = (assetId: string) => ({ assetId, kind: "character", displayName: assetId, source: { digest, mimeType: "image/png", byteLength: png.length } });
const reader = { read: async () => png };
const layer = { layerId: "shape_body", assetId: "actor", role: "body", x: 50, y: 50, width: 100, anchorX: 50, anchorY: 50, opacity: 100, visible: true } as const;
const face: LayeredPortrait = {
  schemaVersion: 1, bodyAssetId: "actor", layers: [layer, { ...layer, assetId: "mouth", layerId: "shape_mouth", role: "mouth" }],
  performance: { fadeMs: 230, mouth: { layerId: "shape_mouth", imageAssetId: "mouth_open", speakerId: "source_voice", source: "text", cadenceMs: 125, sensitivity: 55 } },
};
const motion: MotionPreset = { name: "点头", target: "character", motion: { kind: "nod", duration: 600, repeat: 1, easing: "linear", strength: 1 } };
const ids = () => { let n = 0; return () => `character_pack_${++n}`; };

async function fixture() {
  const base = createProjectTemplate("来源", "character-pack-source");
  const project = { ...base, assets: { ...base.assets, assets: [
    a("actor"), a("mouth"), a("mouth_open"), { ...a("portrait"), assetIndexMetadata: { layeredPortrait: face } },
  ] } };
  return exportCharacterBundle(project, reader, "月台演出", "portrait", motion);
}

it("selects only the stage action even when the other component's blob was removed", async () => {
  const files = importProjectBinaryZip(await fixture());
  const damaged = exportProjectBinaryZip({ "character.json": files["character.json"]! });
  const destination = createProjectTemplate("目标", "character-pack-target");
  const bundle = readCharacterBundle(damaged);
  const take = await prepareCharacterBundle(bundle, destination, reader, { appearance: false, performance: false, motion: true, speaker: "" }, ids());
  expect(take.motion).toEqual(motion);
  expect(take.inputs).toEqual([]);
  await expect(prepareCharacterBundle(bundle, destination, reader, { appearance: true, performance: false, motion: false, speaker: "" }, ids()))
    .rejects.toThrow("缺失");
});

it("uses existing image bytes and remaps mouth cues to a target project character or keeps only the static layers", async () => {
  const base = createProjectTemplate("目标", "character-pack-target");
  const target = { ...base, characters: { ...base.characters, characters: [{ id: "target_voice", displayName: "目标角色" }] }, assets: { ...base.assets, assets: [a("imported_base")] } };
  const bundle = readCharacterBundle(await fixture());
  expect(bundle.look?.layered?.performance?.mouth?.speakerId).toBe("bundle_speaker");
  const take = await prepareCharacterBundle(bundle, target, reader, { appearance: true, performance: true, motion: false, speaker: "target_voice" }, ids());
  expect(take.inputs).toHaveLength(1);
  expect(take.reused).toBe(3);
  expect(take.motion).toBeUndefined();
  const reopened = loadProject(saveProject(take.project));
  const imported = layeredPortraitOf(reopened.assets.assets.find(row => row.assetId === take.assetId)!);
  expect(imported?.bodyAssetId).toBe("imported_base");
  expect(imported?.performance?.mouth).toMatchObject({ speakerId: "target_voice", imageAssetId: "imported_base" });
  const still = await prepareCharacterBundle(bundle, target, reader, { appearance: true, performance: false, motion: false, speaker: "" }, ids());
  expect(layeredPortraitOf(still.project.assets.assets.find(row => row.assetId === still.assetId)!)?.performance).toBeUndefined();
});

it("takes mouth motion and expression fade independently and omits unused mouth assets", async () => {
  const base = createProjectTemplate("目标", "character-pack-target");
  const target = { ...base, characters: { ...base.characters, characters: [{ id: "target_voice", displayName: "目标角色" }] } };
  const bundle = readCharacterBundle(await fixture());
  const choices = { appearance: true, performance: true, motion: false };
  const mouth = await prepareCharacterBundle(bundle, target, reader,
    { ...choices, performanceParts: ["mouth"], speaker: "target_voice" }, ids());
  const portrait = (plan: typeof mouth) => layeredPortraitOf(plan.project.assets.assets.find(row => row.assetId === plan.assetId)!);
  expect(mouth.fade).toBeUndefined();
  expect(portrait(mouth)?.performance).toMatchObject({ fadeMs: 0, mouth: { speakerId: "target_voice", cadenceMs: 125 } });
  expect(mouth.inputs.map(input => input.displayName)).toContain("mouth_open");

  const fade = await prepareCharacterBundle(bundle, target, reader,
    { ...choices, performanceParts: ["fade"], speaker: "unused_source_speaker" }, ids());
  expect(fade.fade).toBe(230);
  expect(portrait(fade)?.performance).toEqual({ fadeMs: 230 });
  expect(fade.inputs.map(input => input.displayName)).not.toContain("mouth_open");
});
