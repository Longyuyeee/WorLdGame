import {expect,it} from 'vitest';
import {createProjectTemplate,saveProject,loadProject} from '@world-studio/project-domain';
import {storyMotionReactionSteps} from '@world-studio/story-language';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {newCharacterTrackRecipeSettings} from './character-track-recipes';
import {extractCharacterMotionFragment} from './character-motion-fragments';
import {castPlanDraft,rolePhaseCopyActors,castPlanWithDraft,scenePhaseCopyActors} from './group-phase-copy';
import {groupPerformanceApplication,groupPerformanceRules} from './character-group-performance';
import {exportGroupCasts,importGroupCasts,type CharacterGroupCast} from './character-group-cast';
import {mapGroupTrackRecipe,type GroupTrackRecipeTarget} from './group-track-recipes';
import {createStudioSessionFromCanonical} from './studio-session';
import {characterPoseTracks} from './character-pose-tracks';
import {commitGroupEdit,findGroupEdit,groupEditBaselines,groupEditSignature} from './character-group-editing';
import {validGroupTrackRecipeAssignment} from './group-track-recipe-settings';
const source={kind:'builtin' as const,id:'happy-hop'},settings=newCharacterTrackRecipeSettings();
function fixture(){const clip=characterTrackInspirationClip('soft-answer'),motion={kind:'breathe' as const,duration:2000,strength:1,easing:'linear' as const,repeat:1,loop:true,composition:{sequence:'together' as const,idleDelay:20,reactionDelay:73,entrance:{kind:'fade-in' as const,duration:400,strength:1,easing:'linear' as const,repeat:1},reaction:clip,reactionTail:[{clip:{...characterTrackInspirationClip('serious-nod'),duration:800,repeat:2},delay:187}]}};
 const plan:CharacterGroupCast={version:1,name:'三人回应',recipe:{name:'保持原节奏',source:motion,rules:groupPerformanceRules(motion),scope:'keep',timing:{speed:125,stagger:100,phases:['entrance','idle','reaction','exit']}},roles:[{key:'a',label:'甲',effects:{rules:{reaction:{mode:'replace',content:'all',parts:[],fragment:extractCharacterMotionFragment(motion,'reaction','甲两段')}}},timing:{offset:40,speed:200,phases:{reaction:{offset:30}}}},{key:'b',label:'乙',timing:{offset:60,speed:175,phases:{reaction:{offset:70}}}},{key:'c',label:'旁观者'}]};
 const draft=castPlanDraft(plan),actors=rolePhaseCopyActors(plan).map(a=>({...a,assetId:'art'})),target=(slot:string,segment=0):GroupTrackRecipeTarget=>({slot,assetId:'art',segment,settings});return {plan,draft,actors,target};}
it('maps different segments and axes per person, keeping other phases, gaps, timing and untouched people',()=>{
 const {draft,actors,target}=fixture(),before=structuredClone(draft),result=mapGroupTrackRecipe(draft,actors,source,[{...target('a',1),settings:{...settings,axes:['rotation'],amount:{...settings.amount,rotation:150},mirrorX:true}},{...target('b'),settings:{...settings,axes:['x','y'],amount:{...settings.amount,x:60,y:60},duration:'source',speed:125}}]);
 expect(result.issues).toEqual([]);expect(result.changed).toBe(true);expect(draft).toEqual(before);const next=result.value!;
 expect(next.recipe).toBe(draft.recipe);expect(next.slots).toBe(draft.slots);expect(next.timing).toBe(draft.timing);expect(next.effects?.c).toEqual(draft.effects?.c);
 const original=storyMotionReactionSteps(actors[0]!.fragments.reaction!.motion),steps=storyMotionReactionSteps(next.effects!.a!.rules!.reaction!.fragment!.motion);
 expect(steps[0]).toEqual(original[0]);expect(steps[1]!.delay).toBe(187);expect(steps[1]!.clip).toMatchObject({duration:800,repeat:2});expect(characterPoseTracks(steps[1]!.clip).x).toEqual(characterPoseTracks(original[1]!.clip).x);expect(characterPoseTracks(steps[1]!.clip).rotation[2]!.value).toBe(-13.5);expect(next.effects!.a!.rules!.reaction!.fragment!.delay).toBe(73);expect(result.changes[1]!.after.duration).toBe(760);
});
it('supports per-person values/timing modes without compounding and uses builtin displacement defaults in each unit',()=>{
 const {draft,actors,target}=fixture(),base=actors[0]!.fragments.reaction!,stage={...base,motion:{...base.motion,composition:{...base.motion.composition!,reaction:characterTrackInspirationClip('soft-answer','stage')}}},contexts=actors.map(a=>a.slot==='a'?{...a,fragments:{...a.fragments,reaction:stage}}:a);
 const a={...target('a'),settings:{...settings,axes:['x' as const],amount:{...settings.amount,x:150}}},first=mapGroupTrackRecipe(draft,contexts,source,[a]);expect(first.issues).toEqual([]);expect(first.changes[0]!.after.shape!.tracks!.x[2]!.value).toBe(1.5);expect(mapGroupTrackRecipe(draft,contexts,source,[a])).toEqual(first);
 const values=mapGroupTrackRecipe(draft,actors,source,[{...target('a'),settings:{...settings,mode:'values',axes:['rotation']}}]).changes[0]!,timing=mapGroupTrackRecipe(draft,actors,source,[{...target('b',1),settings:{...settings,mode:'timing',axes:['rotation']}}]).changes[0]!;
 expect(characterPoseTracks(values.after).rotation.map(p=>p.at)).toEqual(characterPoseTracks(values.before!).rotation.map(p=>p.at));expect(characterPoseTracks(timing.after).rotation.map(p=>p.value)).toEqual(characterPoseTracks(timing.before!).rotation.map(p=>p.value));
});
it('creates a new reaction for a missing/cancelled phase only when explicitly mapped and rejects borrowing absent poses',()=>{
 const {draft,actors,target}=fixture(),empty=actors.map(a=>a.slot==='b'?{...a,modes:{...a.modes,reaction:'cancel' as const},fragments:{}}:a),result=mapGroupTrackRecipe(draft,empty,source,[{...target('b'),settings:{...settings,axes:['rotation']}}]);
 expect(result.issues).toEqual([]);expect(result.changes[0]!.before).toBeUndefined();expect(result.value!.overrides.b!.reaction).toBe('replace');expect(result.value!.effects!.a).toEqual(draft.effects!.a);expect(characterPoseTracks(result.changes[0]!.after).x.every(p=>p.value===0)).toBe(true);expect(mapGroupTrackRecipe(draft,empty,source,[{...target('b'),settings:{...settings,mode:'values'}}]).value).toBeNull();
});
it('rejects mixed valid/invalid mappings atomically, stale identities, locks, segments and incompatible personal units',()=>{
 const {draft,actors,target}=fixture(),before=structuredClone(draft);
 for(const bad of [{...target('b'),assetId:'changed'},{...target('b'),segment:5},{...target('b'),settings:{...settings,axes:[]}},{...target('b'),settings:{...settings,speed:0}}])expect(mapGroupTrackRecipe(draft,actors,source,[target('a'),bad]).value).toBeNull();
 expect(mapGroupTrackRecipe(draft,actors.map(a=>a.slot==='b'?{...a,locked:true}:a),source,[target('a'),target('b')]).value).toBeNull();expect(mapGroupTrackRecipe(draft,actors,source,[target('a'),target('a')]).value).toBeNull();
 const personal={kind:'personal' as const,recipe:{name:'舞台配方',sourceName:'来源',source:characterTrackInspirationClip('happy-hop','stage'),settings}};
 expect(mapGroupTrackRecipe(draft,actors,personal,[target('a')]).issues.join()).toContain('单位');expect(mapGroupTrackRecipe(draft,actors,personal,[{...target('a'),settings:{...settings,reinterpretUnit:true}}]).value).not.toBeNull();expect(draft).toEqual(before);
});
it('snapshots strict resumable assignments and rejects malformed source, segment and tuning metadata',()=>{
 const {draft,actors,target}=fixture(),personal={kind:'personal' as const,recipe:{name:'自己的回应',sourceName:'弹跳',source:characterTrackInspirationClip('happy-hop'),settings}},result=mapGroupTrackRecipe(draft,actors,personal,[target('a',1)]).value!,assignment=result.effects!.a!.trackRecipe!;
 expect(validGroupTrackRecipeAssignment(assignment)).toBe(true);expect(assignment.source).toEqual(personal);expect(assignment.source).not.toBe(personal);expect(assignment.settings).not.toBe(settings);
 for(const invalid of [{...assignment,segment:6},{...assignment,source:{kind:'builtin',id:'missing'}},{...assignment,settings:{...settings,amount:{...settings.amount,rotation:999}}},{...assignment,unexpected:true}])expect(validGroupTrackRecipeAssignment(invalid)).toBe(false);
});
it('blocks implicit partial conversion of a legacy curved path, while allowing explicit replacement of both displacement axes',()=>{
 const {draft,actors,target}=fixture(),fragment=actors[0]!.fragments.reaction!,legacy={kind:'pulse' as const,duration:700,strength:1,easing:'linear' as const,repeat:1,shape:{x:40,y:-20,rotation:8,scale:1.1,path:{control1X:10,control1Y:-30,control2X:25,control2Y:5}}},contexts=actors.map(a=>a.slot==='a'?{...a,fragments:{reaction:{...fragment,motion:{...fragment.motion,composition:{...fragment.motion.composition!,reaction:legacy}}}}}:a);
 const blocked=mapGroupTrackRecipe(draft,contexts,source,[{...target('a'),settings:{...settings,mode:'timing',axes:['y']}}]);expect(blocked.value).toBeNull();expect(blocked.issues.join()).toContain('整体路径');expect(mapGroupTrackRecipe(draft,contexts,source,[{...target('a'),settings:{...settings,axes:['x','y']}}]).value).not.toBeNull();
});
it('applies group speed once, roundtrips cast snapshots and resumes authoring after native save/reopen',()=>{
 const {plan,draft,target}=fixture(),p=createProjectTemplate('多人配方','018f08d8-71a1-7bc2-a627-2f4a843ee155'),sceneId=p.manifest.entrySceneId,project={...p,assets:{...p.assets,assets:[{assetId:'art',kind:'character'}]},scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[...draft.slots.map((slot,i)=>({id:`show_${slot}`,kind:'direction',command:'show',summary:`asset=art action=show slot=${slot} x=${20+i*25} y=80 z=${i}`})),{id:'line',kind:'narration',textId:'words',text:'一起回应。'},{id:'end',kind:'end',endingName:'完成'}]}}};
 const rows=createStudioSessionFromCanonical(project).project.scenes[0]!.statements,baselines=groupEditBaselines(project,rows,'line',draft.slots,[]),actors=scenePhaseCopyActors(rows,'line',draft,draft.slots.map(slot=>({slot,label:slot,assetId:'art'})),[],baselines),next=mapGroupTrackRecipe(draft,actors,source,[{...target('a',1),settings:{...settings,duration:'source',speed:125}},target('b')]).value!;
 let serial=0;const result=groupPerformanceApplication(project,rows,'line',sceneId,next.slots,next.recipe,next.overrides,s=>`${s}_${++serial}`,next.timing,baselines,next.effects);
 expect(result.results[0]!.effective.composition!.reactionTail![0]!.clip.duration).toBe(380);expect(result.results[0]!.effective.composition!.reactionTail![0]!.delay).toBe(94);
 const savedCast=castPlanWithDraft(plan,next);expect(importGroupCasts(exportGroupCasts([savedCast]))[0]).toEqual(savedCast);
 const edit={version:1 as const,sceneId,statementId:'line',recipe:next.recipe,actors:baselines,overrides:next.overrides,timing:next.timing,effects:next.effects!,signature:groupEditSignature(project,result.rows,'line',baselines)},reopened=loadProject(saveProject(commitGroupEdit(project,createStudioSessionFromCanonical(project),{type:"p0-batch",commandId:"map",operations:result.operations,selectedStatementId:"line",groupPerformanceEdit:edit}).project));
 const restored=findGroupEdit(reopened,createStudioSessionFromCanonical(reopened).project.scenes[0]!.statements,sceneId,'line')!;expect(restored.effects).toEqual(next.effects);expect(restored.effects!.a!.rules!.reaction!.fragment!.motion.composition!.reactionTail![0]!.clip.duration).toBe(760);
});
