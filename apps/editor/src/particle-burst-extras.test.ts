import {expect,it} from 'vitest';
import {DEFAULT_STAGE_EFFECT,DEFAULT_STAGE_PARTICLE_BURST_EXTRAS as extra,DEFAULT_STAGE_PARTICLE_BURST_LOOK as look,DEFAULT_STAGE_PARTICLE_BURST_STYLE as style,createStageParticleSampler,readStageParticleBursts,stageParticleBurstsText,stageEffectParameters,readStageEffect,stageEffectTextureIds,stageEffectRenderedTextureIds,validStageEffect,validStageParticleBurstExtras,campusStoryProject,type StageEffectSettings,type StageParticleBurst} from '@world-studio/story-core';
import {createProjectTemplate,loadProject,saveProject} from '@world-studio/project-domain';
import {compileProject,compileProjectIncremental} from '@world-studio/project-compiler';
import {parseStory,projectStoryScene,compileSceneResourceManifest} from '@world-studio/story-language';
import {createAssetIndex,createBlobDigest} from '@world-studio/project-persistence';
import {createPlayerCore,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1} from '@world-studio/player-core';
import {derivePlayerStagePresentationV1} from '../../player-shell/src/player-presentation-adapter';
import {loadPreviewMedia,derivePreviewStagePlan,releasePreviewMedia} from './preview-media-runtime';
import {readStageEffectPresets,writeStageEffectPresets} from './stage-effect-authoring';
import {borrowParticleBurst} from './particle-bursts';
import {assetSourceUsages} from './asset-repair';
import {projectAssetUsages} from './project-asset-usages';
const rows:StageParticleBurst[]=[{at:0,count:2,enabled:true,look,style,extras:{...extra,textureMode:'image',textureAssetId:'stars',rotationOverride:true,rotationEnabled:true,alignDirection:false,rotation:30,spinMin:60,spinMax:60,windOverride:true,windEnabled:true,windX:-4,windY:2}},{at:500,count:2,enabled:true,extras:{...extra,textureMode:'builtin',textureAssetId:'leaves',windOverride:true,windEnabled:false}}];
const fx:StageEffectSettings={...DEFAULT_STAGE_EFFECT,enabled:true,kind:'snow',fade:0,particleMotion:'custom',particleEmission:'sequence',particleBursts:stageParticleBurstsText(rows),particleTravelDuration:2000,particleSpeedMin:100,particleSpeedMax:100,particleMaxAlive:120,particleDistance:0,particleWindEnabled:true,particleWindX:8,particleWindY:0,textureAssetId:'petals'};
const raw=(p:StageEffectSettings)=>Object.entries(stageEffectParameters(p)).map(([k,v])=>`${k}=${v}`).join(' ');
const direction={id:'fx',kind:'direction' as const,command:'camera' as const,summary:raw(fx)},line={id:'line',kind:'narration' as const,textId:'words',text:'星叶交错'};
function fixture(){const p=createProjectTemplate('分次星叶','018f08d8-71a1-7bc2-a627-2f4a843ee150'),sceneId=p.manifest.entrySceneId;return {...p,assets:{...p.assets,assets:['stars','leaves','petals'].map(assetId=>({assetId,kind:'ui'}))},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[direction,line,{id:'end',kind:'end',endingName:'完成'}]}}};}
it('preserves old compact rows and roundtrips retained texture, rotation and wind while rejecting invalid latent values',()=>{
 for(const text of ['0,2,1','0,2,1,1,90,0,0,0,0,20,10','0,2,1,0,0,0,0,0,0,20,10,0,#ffffff,multiply,0,100,0,100,0,100,0,8500',fx.particleBursts!])expect(stageParticleBurstsText(readStageParticleBursts(text)!)).toBe(text);
 expect(readStageEffect(stageEffectParameters(fx))).toEqual(fx);expect(stageEffectTextureIds(fx)).toEqual(['petals','stars','leaves']);expect(stageEffectRenderedTextureIds(fx)).toEqual(['stars']);
 for(const patch of [{textureMode:'other'},{textureMode:'image',textureAssetId:''},{textureAssetId:'https://evil'},{rotation:181},{rotationMin:20,rotationMax:10},{spinMin:-721},{spinMax:721},{windX:-101},{windY:101},{gust:101},{gustPeriod:499}])expect(validStageEffect({...fx,particleEmission:'legacy',particleBursts:stageParticleBurstsText([{...rows[0]!,extras:{...extra,...patch} as typeof extra}])})).toBe(false);
 expect(validStageParticleBurstExtras({...extra,windOverride:1 as unknown as boolean})).toBe(false);
 const tokens=fx.particleBursts!.split('/')[0]!.split(',');tokens[24]='true';expect(readStageParticleBursts(tokens.join(','))).toBeNull();
});
it('samples independent rotation and integrated wind, honors explicit off, and restores inheritance without changing other cohorts',()=>{
 const sample=createStageParticleSampler(fx),born=sample(0,0),later=sample(0,500);expect(born.rotation).toBe(30);expect(later.rotation).toBe(60);expect(later.x-born.x).toBeCloseTo(-20);expect(later.y-born.y).toBeCloseTo(5.625);expect(later.textureAssetId).toBe('stars');
 const still=sample(2,500),stillLater=sample(2,1000);expect(stillLater.x).toBe(still.x);expect(stillLater.y).toBe(still.y);expect(stillLater.textureAssetId).toBeUndefined();
 const inherited=createStageParticleSampler({...fx,particleBursts:stageParticleBurstsText(rows.map((r,i)=>i===1?{...r,extras:{...r.extras!,windOverride:false}}:r))});expect(inherited(0,500)).toEqual(later);expect(inherited(2,1000).x-inherited(2,500).x).toBeCloseTo(40);
 const gust=createStageParticleSampler({...fx,particleBursts:stageParticleBurstsText([{...rows[0]!,extras:{...rows[0]!.extras!,gust:70,gustPeriod:1500}}])}),before=gust(0,900);gust(0,1900);expect(gust(0,900)).toEqual(before);
});
it('borrows only texture, rotation or wind including retained switches while preserving the target time and other dimensions',()=>{
 const target={...rows[1]!,extras:{...rows[1]!.extras!,rotation:100,windX:7}},source=rows[0]!,list=[source,target];
 expect(borrowParticleBurst(list,source,1,'texture')[1]).toEqual({...target,extras:{...target.extras,textureMode:'image',textureAssetId:'stars'}});
 const rotation=borrowParticleBurst(list,source,1,'rotation');expect(rotation[0]).toBe(source);expect(rotation[1]).toMatchObject({at:500,count:2,extras:{textureMode:'builtin',textureAssetId:'leaves',rotation:30,spinMin:60,windX:7,windEnabled:false}});
 expect(borrowParticleBurst(list,source,1,'wind')[1]).toMatchObject({at:500,extras:{textureMode:'builtin',rotation:100,windOverride:true,windEnabled:true,windX:-4,windY:2}});expect(borrowParticleBurst(list,source,1,'all')[1]).toEqual({...source,at:500});
});
it('saves exact extras and schemes and invalidates a missing-asset compiler cache when a retained image is restored',()=>{
 const project=loadProject(saveProject(writeStageEffectPresets(fixture(),[{name:'分次星风',settings:fx}])));expect(readStageEffectPresets(project)[0]!.settings).toEqual(fx);expect(compileProject(project).diagnostics.filter(d=>d.severity==='error')).toEqual([]);
 const missing={...project,assets:{...project.assets,assets:project.assets.assets.filter(a=>a.assetId!=='leaves')}},one=compileProjectIncremental(missing);expect(one.diagnostics.some(d=>d.code==='MISSING_ASSET')).toBe(true);const two=compileProjectIncremental(project,{previousCache:one.cache});expect(two.diagnostics.filter(d=>d.severity==='error')).toEqual([]);
 const state=dispatchPlayerCoreIntentV1(createPlayerCore(project),project,{kind:'primary'}),view=derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state),[{assetId:'stars',displayName:'星',mimeType:'image/svg+xml',url:'blob:stars'}]);expect(view.stageEffects[0]!.settings).toEqual(fx);expect(view.stageEffects[0]!.textures).toEqual([{assetId:'stars',url:'blob:stars'}]);expect(view.missingAssetIds).not.toContain('petals');expect(view.missingAssetIds).not.toContain('leaves');
 expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state),[]).missingAssetIds).toContain('stars');
});
it('keeps all rendered cohort images through narrative, replacement and stop resource windows, then releases them',()=>{
 const imageRows=rows.map((r,i)=>({...r,extras:{...r.extras!,textureMode:'image' as const,textureAssetId:i?'leaves':'stars'}})),settings={...fx,particleBursts:stageParticleBurstsText(imageRows)},document=parseStory(`scene "星叶" @id(texture_scene)\n@camera ${raw(settings)} @id(fx)\nnarrate "重叠" @sid(line) @id(words)\n@camera ${raw({...fx,textureAssetId:"petals",particleBursts:"0,2,1"})} @id(replace)\nnarrate "余辉" @sid(replaced) @id(replaced_words)\n@camera ${raw({...DEFAULT_STAGE_EFFECT,layer:1,enabled:false})} @id(stop)\nnarrate "静夜" @sid(after) @id(after_words)\nend "完" @id(end)`),projected=projectStoryScene(document);if(!projected.ok)throw Error('projection');
 const result=compileSceneResourceManifest({...campusStoryProject,entrySceneId:'texture_scene',scenes:[projected.scene]},{texture_scene:document},{knownAssetIds:['petals','stars','leaves']});if(!result.ok)throw Error(JSON.stringify(result));const t=result.compilation.timelines[0]!.statements;
 for(const id of ['line','replace'])expect(t.find(s=>s.statementId===id)!.requiredAssetIds).toEqual(expect.arrayContaining(['stars','leaves']));expect(t.find(s=>s.statementId==='line')!.requiredAssetIds).not.toContain('petals');expect(t.find(s=>s.statementId==='replaced')!.requiredAssetIds).toEqual(['petals']);expect(t.find(s=>s.statementId==='stop')!.requiredAssetIds).toEqual(['petals']);expect(t.find(s=>s.statementId==='after')!.requiredAssetIds).not.toContain('petals');expect(t.find(s=>s.statementId==='after')!.requiredAssetIds).not.toContain('stars');expect(t.find(s=>s.statementId==='after')!.requiredAssetIds).not.toContain('leaves');
});
it('loads only rendered images in editor media, releases each URL and indexes distinct retained references for source navigation',async()=>{
 const bytes=new Uint8Array([1,2,3]),digest=createBlobDigest(bytes),entry={assetId:'stars',displayName:'星',kind:'ui' as const,source:{digest,byteLength:3,mimeType:'image/svg+xml'},tags:[]},plan=derivePreviewStagePlan([direction,line],1),revoked:string[]=[],factory={create:()=> 'blob:stars',revoke:(url:string)=>revoked.push(url)},media=await loadPreviewMedia(plan,{...createAssetIndex(),assets:[entry]},{read:async()=>bytes},factory,new AbortController().signal);
 expect(media.stageEffects?.[0]?.textures).toEqual([{assetId:'stars',url:'blob:stars'}]);expect(media.errors).toEqual([]);releasePreviewMedia(media,factory);expect(revoked).toEqual(['blob:stars']);
 const bad=await loadPreviewMedia(plan,{...createAssetIndex(),assets:[{...entry,source:{...entry.source,mimeType:'audio/wav'}}]},{read:async()=>bytes},factory,new AbortController().signal);expect(bad.errors.join()).toContain('incompatible with texture');
 const story={...campusStoryProject,scenes:[{...campusStoryProject.scenes[0]!,statements:[direction,line]}]},usages=assetSourceUsages(story);expect(usages.map(u=>u.assetId)).toEqual(['stars','leaves','petals']);const indexed=projectAssetUsages(story,fixture());expect(new Set(indexed.map(u=>u.key)).size).toBe(indexed.length);expect(indexed.filter(u=>u.label.includes('分次特效图片'))).toHaveLength(2);
});
