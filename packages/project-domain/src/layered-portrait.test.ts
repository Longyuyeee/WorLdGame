import { expect, it } from "vitest";
import { DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, EXTERNAL_PORTRAIT_MIME, EXTERNAL_PORTRAIT_MIMES, createProjectTemplate, externalPortraitOf, isExternalPortrait, loadProject, saveProject, type ExternalPortrait } from "./index";
import {
  isLayeredPortrait, layeredPortraitBindings, layeredPortraitDefaults, layeredPortraitOf, writeLayeredPortraitDefault, type LayeredPortrait,
} from "./layered-portrait";

const body = {
  layerId: "body", role: "body", assetId: "xia", x: 50, y: 50, width: 100, anchorX: 50, anchorY: 50, opacity: 100, visible: true,
} as const;
const eye = { ...body, layerId: "eyes", role: "eyes", assetId: "eyes_open", y: 42, width: 24 } as const;
const portrait: LayeredPortrait = { schemaVersion: 1, bodyAssetId: "xia", layers: [body, eye] };
const source = { digest: `sha256:${"0".repeat(64)}`, mimeType: "image/png", byteLength: 41 };
const image = (assetId: string) => ({ assetId, kind: "character", displayName: assetId, source });

it("round-trips two expressions sharing layer IDs, keeps both on default replacement, and can clear the default", () => {
  const base = createProjectTemplate("分层角色", "layered-portrait-project");
  const assets = [image("xia"), image("eyes_open"), ...["smile", "calm"].map(id =>
    ({ ...image(id), assetIndexMetadata: { layeredPortrait: portrait } }))];
  const project = { ...base, assets: { ...base.assets, assets } };
  const withDefault = writeLayeredPortraitDefault(project, "xia", "calm", true);
  const reopened = loadProject(saveProject(withDefault));
  expect(layeredPortraitOf(reopened.assets.assets.find(asset => asset.assetId === "smile")!)).toEqual(portrait);
  expect(layeredPortraitDefaults(layeredPortraitBindings(reopened)).get("xia")).toBe("calm");
  const withScene = writeLayeredPortraitDefault(reopened, "xia", "smile", true, base.manifest.entrySceneId);
  const sceneBindings = layeredPortraitBindings(loadProject(saveProject(withScene)));
  expect(layeredPortraitDefaults(sceneBindings, base.manifest.entrySceneId).get("xia")).toBe("smile");
  expect(layeredPortraitDefaults(sceneBindings, "another_scene").get("xia")).toBe("calm");
  const changed = writeLayeredPortraitDefault(reopened, "xia", "smile", true);
  expect(layeredPortraitDefaults(layeredPortraitBindings(changed)).get("xia")).toBe("smile");
  expect(changed.assets.assets).toBe(reopened.assets.assets);
  expect(writeLayeredPortraitDefault(changed, "xia", "calm", false)).toBe(changed);
  expect(layeredPortraitBindings(writeLayeredPortraitDefault(changed, "xia", "smile", false))).toEqual([]);
  expect(layeredPortraitBindings({ ...changed, assets: { ...changed.assets, assets: assets.filter(asset => asset.assetId !== "smile") } })).toEqual([]);
});

it("validates bounds, unique layer identities and the designated body", () => {
  expect(isLayeredPortrait(portrait)).toBe(true);
  expect(isLayeredPortrait({ ...portrait, layers: [eye] })).toBe(false);
  expect(isLayeredPortrait({ ...portrait, layers: [body, { ...eye, layerId: body.layerId }] })).toBe(false);
  expect(isLayeredPortrait({ ...portrait, layers: [body, { ...eye, x: Infinity }] })).toBe(false);
  expect(isLayeredPortrait({ ...portrait, bodyAssetId: "other" })).toBe(false);
});

it("round-trips literal Cubism parameter names and uses the external poster as a scene override", () => {
  const base = createProjectTemplate("动态立绘", "live2d-project");
  const model: ExternalPortrait = {
    schemaVersion: 1, engine: "live2d", bodyAssetId: "xia", fallbackAssetId: "xia", modelAssetId: "model_files",
    width: 360, height: 640,
    performance: { ...DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, expression: "F04", parameter: "ParamAngleX", parameterValue: 12 },
  };
  const assets = [
    image("xia"), { ...image("model"), assetIndexMetadata: { externalPortrait: model } },
    { ...image("model_files"), kind: "other", source: { ...source, mimeType: EXTERNAL_PORTRAIT_MIME } },
  ];
  const project = writeLayeredPortraitDefault({ ...base, assets: { ...base.assets, assets } }, "xia", "model", true, base.manifest.entrySceneId);
  const reopened = loadProject(saveProject(project));
  expect(externalPortraitOf(reopened.assets.assets.find(asset => asset.assetId === "model")!)).toEqual(model);
  expect(layeredPortraitDefaults(layeredPortraitBindings(reopened), base.manifest.entrySceneId).get("xia")).toBe("model");
  expect(layeredPortraitDefaults(layeredPortraitBindings(reopened)).has("xia")).toBe(false);
});

it("round-trips Spine skin names verbatim and validates the animation mix", () => {
  const base = createProjectTemplate("骨骼立绘", "spine-project");
  const model: ExternalPortrait = {
    schemaVersion: 1, engine: "spine", bodyAssetId: "xia", fallbackAssetId: "xia", modelAssetId: "spine_files",
    width: 360, height: 640,
    performance: { ...DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, idle: "Idle/Breathe", entry: "Act/Wave", skin: "Clothes/雨衣", mixMilliseconds: 280 },
  };
  const assets = [
    image("xia"), { ...image("model"), assetIndexMetadata: { externalPortrait: model } },
    { ...image("spine_files"), kind: "other", source: { ...source, mimeType: EXTERNAL_PORTRAIT_MIMES.spine } },
  ];
  const project = writeLayeredPortraitDefault({ ...base, assets: { ...base.assets, assets } }, "xia", "model", true);
  const reopened = loadProject(saveProject(project));
  expect(externalPortraitOf(reopened.assets.assets.find(asset => asset.assetId === "model")!)).toEqual(model);
  expect(layeredPortraitDefaults(layeredPortraitBindings(reopened)).get("xia")).toBe("model");
  expect(isExternalPortrait({ ...model, performance: { ...model.performance, mixMilliseconds: 1001 } })).toBe(false);
});
