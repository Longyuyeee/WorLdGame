import { expect, it } from "vitest";
import { DEFAULT_STAGE_EFFECT as base, stageEffectParameters, stageEffectError, readStageEffect, validStageEffect, stageEffectOpacity, stageEffectEqual, type StageEffectSettings } from "@world-studio/story-core";
import { createProjectTemplate, saveProject, loadProject } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { compileSceneResourceManifest, parseStory, projectStoryScene } from "@world-studio/story-language";
import { campusStoryProject } from "@world-studio/story-core";
import { createAssetIndex, createBlobDigest } from "@world-studio/project-persistence";
import { createPlayerCore, createPlayerCoreSnapshotV1, dispatchPlayerCoreIntentV1 } from "@world-studio/player-core";
import { derivePlayerStagePresentationV1 } from "../../player-shell/src/player-presentation-adapter";
import { derivePreviewStagePlan, loadPreviewMedia, releasePreviewMedia } from "./preview-media-runtime";
import { readStageEffectPresets, reuseStageEffect, writeStageEffectPresets } from "./stage-effect-authoring";
import { assetSourceUsages } from "./asset-repair";
const settings:StageEffectSettings={...base,enabled:true,kind:"snow",textureAssetId:"petals",duration:3000,delay:1000,fadeIn:300,fadeOut:900,handoff:"crossfade",handoffDuration:800,loop:false};
const raw=(p:StageEffectSettings)=>Object.entries(stageEffectParameters(p)).map(([k,v])=>`${k}=${v}`).join(" ");
const line={id:"line",kind:"narration" as const,textId:"words",text:"落下的花瓣"};
const direction={id:"fx",kind:"direction" as const,command:"camera" as const,summary:raw(settings)};
function fixture(){const p=createProjectTemplate("花瓣","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=p.manifest.entrySceneId;return {...p,assets:{...p.assets,assets:[{assetId:"petals",kind:"ui"}]},scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[direction,line,{id:"end",kind:"end",endingName:"完成"}]}}};}
it("round-trips imported texture and independent timing, preserves legacy behavior and rejects malformed optional parameters",()=>{
  expect(readStageEffect(stageEffectParameters(settings))).toEqual(settings);expect(stageEffectError(stageEffectParameters(settings))).toBeUndefined();expect(stageEffectEqual(base,{...base,delay:0,fadeIn:600,fadeOut:600,handoff:"replace",handoffDuration:600})).toBe(true);
  for(const bad of [{delay:-1},{delay:30001},{fadeIn:2500,fadeOut:900},{handoff:"random"},{handoffDuration:10001},{textureAssetId:"https://image"},{textureAssetId:""}])expect(validStageEffect({...settings,...bad})).toBe(false);
  expect(stageEffectError({...stageEffectParameters(settings),effectFadeIn:"300"})).toBeTruthy();
  expect(stageEffectOpacity(settings,999)).toBe(0);expect(stageEffectOpacity(settings,1150)).toBeCloseTo(.175);expect(stageEffectOpacity(settings,3550)).toBeCloseTo(.175);expect(stageEffectOpacity(settings,4000)).toBe(0);
  expect(validStageEffect({...settings,loop:true,fadeIn:10000,fadeOut:10000})).toBe(true);
});
it("keeps effect texture in narrative resource windows until stopped, including the outgoing stop window",()=>{
  const document=parseStory(`scene "花瓣" @id(texture_scene)\n@camera ${raw(settings)} @id(fx)\nnarrate "花落" @sid(line) @id(words)\n@camera ${raw({...settings,enabled:false})} @id(stop)\nnarrate "晴天" @sid(after) @id(after_words)\nend "完" @id(end)`),projected=projectStoryScene(document);if(!projected.ok)throw Error("projection");
  const result=compileSceneResourceManifest({...campusStoryProject,entrySceneId:"texture_scene",scenes:[projected.scene]},{texture_scene:document},{knownAssetIds:["petals"]});if(!result.ok)throw Error(JSON.stringify(result));
  const timeline=result.compilation.timelines[0]!.statements;expect(timeline.find(s=>s.statementId==="line")!.requiredAssetIds).toContain("petals");expect(timeline.find(s=>s.statementId==="stop")!.requiredAssetIds).toContain("petals");expect(timeline.find(s=>s.statementId==="after")!.requiredAssetIds).not.toContain("petals");
  const missing=compileSceneResourceManifest({...campusStoryProject,entrySceneId:"texture_scene",scenes:[projected.scene]},{texture_scene:document},{knownAssetIds:[]});expect(missing.ok).toBe(false);
});
it("resolves native and editor texture media, reports wrong type, releases URLs, and saves exact settings for reuse",async()=>{
  const p=fixture(),project=loadProject(saveProject(writeStageEffectPresets(p,[{name:"花瓣",settings}])));expect(readStageEffectPresets(project)[0]!.settings).toEqual(settings);expect(compileProject(project).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
  expect(compileProject({...p,assets:{...p.assets,assets:[]}}).diagnostics.some(d=>d.code==="MISSING_ASSET")).toBe(true);
  const state=dispatchPlayerCoreIntentV1(createPlayerCore(project),project,{kind:"primary"}),snapshot=createPlayerCoreSnapshotV1(state),source={assetId:"petals",displayName:"花瓣",mimeType:"image/png",url:"blob:petals"};
  expect(derivePlayerStagePresentationV1(snapshot,[source]).stageEffects[0]?.texture?.url).toBe(source.url);expect(derivePlayerStagePresentationV1(snapshot,[{...source,mimeType:"audio/wav"}]).missingAssetIds).toContain("petals");
  const bytes=new Uint8Array([1,2,3]),digest=createBlobDigest(bytes),entry={assetId:"petals",displayName:"花瓣",kind:"ui" as const,source:{digest,byteLength:3,mimeType:"image/png"},tags:[]},plan=derivePreviewStagePlan([direction,line],1),revoked:string[]=[],factory={create:()=>"blob:texture",revoke:(url:string)=>revoked.push(url)};
  const media=await loadPreviewMedia(plan,{...createAssetIndex(),assets:[entry]},{read:async()=>bytes},factory,new AbortController().signal);expect(media.stageEffects?.[0]?.texture?.url).toBe("blob:texture");expect(media.errors).toEqual([]);releasePreviewMedia(media,factory);expect(revoked).toEqual(["blob:texture"]);
  const bad=await loadPreviewMedia(plan,{...createAssetIndex(),assets:[{...entry,source:{...entry.source,mimeType:"audio/wav"}}]},{read:async()=>bytes},factory,new AbortController().signal);expect(bad.errors.join()).toContain("incompatible with texture");expect(bad.stageEffects?.[0]?.texture).toBeUndefined();
  const current={...base,layer:3 as const,textureAssetId:"other",delay:99,handoff:"replace" as const},preset={name:"花瓣",settings};expect(reuseStageEffect(current,preset,"texture")).toMatchObject({textureAssetId:"petals",delay:99,handoff:"replace",layer:3});expect(reuseStageEffect(current,preset,"handoff")).toMatchObject({textureAssetId:"other",handoff:"crossfade",handoffDuration:800,delay:99});expect(reuseStageEffect(current,{name:"内置",settings:base},"texture").textureAssetId).toBeUndefined();
  expect(assetSourceUsages({...campusStoryProject,scenes:[{...campusStoryProject.scenes[0]!,statements:[direction,line]}]})[0]).toMatchObject({assetId:"petals",parameter:"effectTextureAssetId"});
});
