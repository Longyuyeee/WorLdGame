// @vitest-environment node
import {expect,it} from 'vitest';
import {createProjectTemplate,loadProject,saveProject} from '@world-studio/project-domain';
import {readStoryMotion,storyMotionParameters,sampleStoryMotionTrack,type StoryMotionClip} from '@world-studio/story-language';
import {CHARACTER_TRACK_INSPIRATIONS,characterTrackInspirationClip} from './character-track-recipe-catalog';
import {composeCharacterTrackRecipe,newCharacterTrackRecipeSettings,captureCharacterTrackRecipeSource,validateCharacterTrackRecipe,exportCharacterTrackRecipe,importCharacterTrackRecipe,readCharacterTrackRecipes,writeCharacterTrackRecipes,type CharacterTrackRecipe,type CharacterTrackRecipeSettings} from './character-track-recipes';
import {exportMotionPreset,importMotionPreset,validateMotionPreset,BUILTIN_MOTION_PRESETS} from './motion-presets';
const p=(at:number,value:number)=>({at,value,easing:'linear' as const});
const target:StoryMotionClip={kind:'nod',duration:587,strength:1,easing:'linear',repeat:2,shape:{x:4,y:3,rotation:5,scale:1.03,pivotX:40,pivotY:80,tracks:{x:[p(0,0),p(25,10),p(60,-3),p(100,0)],y:[p(0,0),p(30,4),p(100,0)],rotation:[p(0,0),p(20,-6),p(55,4),p(80,-2),p(100,0)],scale:[p(0,1),p(45,1.1),p(100,1)]}}};
const source=()=>characterTrackInspirationClip('happy-hop');
const recipe=():CharacterTrackRecipe=>({name:'我的弹跳回应',sourceName:'开心蓄力弹跳',source:source(),settings:newCharacterTrackRecipeSettings()});
it('ships eight distinct editable visual sources, compiles every unit and round-trips normal motion presets',()=>{
 expect(CHARACTER_TRACK_INSPIRATIONS).toHaveLength(8);expect(new Set(CHARACTER_TRACK_INSPIRATIONS.map(p=>p.name)).size).toBe(8);
 for(const inspiration of CHARACTER_TRACK_INSPIRATIONS)for(const unit of ['px','stage','character'] as const){const motion=characterTrackInspirationClip(inspiration.id,unit),preset={name:inspiration.name,target:'character' as const,motion};expect(validateMotionPreset(preset)).toBe(true);expect(readStoryMotion('show','show',storyMotionParameters(motion))).toEqual(motion);expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);expect(BUILTIN_MOTION_PRESETS.some(p=>p.name===inspiration.name)).toBe(true);}
});
it('changes only selected unlocked axes, tunes each amplitude independently and preserves the local phase settings',()=>{
 const settings={...newCharacterTrackRecipeSettings(),axes:['x','rotation','scale'] as const,amount:{x:150,y:200,rotation:50,scale:200},mirrorX:true};
 const before=JSON.stringify(target),s=source(),result=composeCharacterTrackRecipe(target,s,settings,['scale']);
 expect(result.kind).toBe('nod');expect(result.duration).toBe(587);expect(result.repeat).toBe(2);expect(result.shape!.pivotX).toBe(40);expect(result.shape!.tracks!.y).toEqual(target.shape!.tracks!.y);expect(result.shape!.tracks!.scale).toEqual(target.shape!.tracks!.scale);
 expect(result.shape!.tracks!.x[2]!.value).toBe(-15);expect(result.shape!.tracks!.rotation[2]!.value).toBe(-4.5);expect(JSON.stringify(target)).toBe(before);expect(source()).toEqual(s);
});
it('samples only pose values at the original times and optionally preserves target easing',()=>{
 const s=source(),settings:CharacterTrackRecipeSettings={...newCharacterTrackRecipeSettings(),mode:'values',axes:['rotation'],easing:'keep',amount:{x:100,y:100,rotation:150,scale:100}};
 const r=composeCharacterTrackRecipe(target,s,settings),a=target.shape!.tracks!.rotation,b=r.shape!.tracks!.rotation;
 expect(b.map(p=>p.at)).toEqual(a.map(p=>p.at));expect(b.map(p=>p.easing)).toEqual(a.map(p=>p.easing));expect(b[2]!.value).toBe(Number((sampleStoryMotionTrack(s.shape!.tracks!.rotation,55)*1.5).toFixed(3)));expect(r.shape!.tracks!.x).toEqual(target.shape!.tracks!.x);
});
it('adapts source rhythm by point order while keeping target node count, values and unticked dimensions',()=>{
 const s=source(),settings:CharacterTrackRecipeSettings={...newCharacterTrackRecipeSettings(),mode:'timing',axes:['rotation'],easing:'keep',mirrorX:true,amount:{x:0,y:0,rotation:250,scale:0}},r=composeCharacterTrackRecipe(target,s,settings);
 expect(r.shape!.tracks!.rotation.map(p=>p.value)).toEqual(target.shape!.tracks!.rotation.map(p=>p.value));expect(r.shape!.tracks!.rotation.map(p=>p.at)).toEqual([0,20,43,66,100]);expect(r.shape!.tracks!.x).toEqual(target.shape!.tracks!.x);
});
it('rebuilds fixed-source variants without compounding speed or amplitude after adoption',()=>{
 const settings:CharacterTrackRecipeSettings={...newCharacterTrackRecipeSettings(),duration:'source',speed:125,repeat:true,amount:{x:200,y:200,rotation:200,scale:200},mirrorY:true},s=source(),first=composeCharacterTrackRecipe(target,s,settings),again=composeCharacterTrackRecipe(first,s,settings);
 expect(first).toEqual(again);expect(first.duration).toBe(760);expect(first.repeat).toBe(1);expect(first.shape!.tracks!.y[2]!.value).toBe(68);expect(first.shape!.tracks!.scale[2]!.value).toBe(1.15);
 expect(composeCharacterTrackRecipe(target,s,{...settings,duration:'keep'}).duration).toBe(587);
});
it('guards unit mismatches, unsupported axes, limits and all-locked targets atomically',()=>{
 const s=characterTrackInspirationClip('happy-hop','stage'),defaults=newCharacterTrackRecipeSettings();expect(()=>composeCharacterTrackRecipe(target,s,defaults)).toThrow(/单位/);expect(()=>composeCharacterTrackRecipe(target,s,{...defaults,axes:['rotation']})).not.toThrow();expect(composeCharacterTrackRecipe(target,s,{...defaults,reinterpretUnit:true}).shape!.unit).toBeUndefined();expect(()=>composeCharacterTrackRecipe(target,source(),defaults,['x','y','rotation','scale'])).toThrow(/锁定/);
 expect(()=>composeCharacterTrackRecipe(target,source(),{...defaults,axes:[]})).toThrow();expect(()=>composeCharacterTrackRecipe(target,source(),{...defaults,amount:{...defaults.amount,x:251}})).toThrow();expect(()=>composeCharacterTrackRecipe(target,{...source(),duration:5000},{...defaults,duration:'source',speed:25})).toThrow(/时长/);
});
it('captures a single authored clip without enclosing stage metadata and leaves the saved source immutable',()=>{
 const current={...target,handoff:'phases',composition:{sequence:'together',idleDelay:0,reactionDelay:0}},captured=captureCharacterTrackRecipeSource(current);
 expect(captured).not.toHaveProperty('handoff');expect(captured).not.toHaveProperty('composition');expect(captured.shape).toEqual(target.shape);expect(captured.shape).not.toBe(target.shape);expect(validateCharacterTrackRecipe({...recipe(),source:captured})).toBe(true);
});
it('saves source and controls as strict portable recipes and preserves other project fields through a normal project round-trip',()=>{
 const r={...recipe(),settings:{...newCharacterTrackRecipeSettings(),axes:['rotation'] as const,mirrorX:true,speed:140,duration:'source' as const}},file=exportCharacterTrackRecipe(r);expect(importCharacterTrackRecipe(file)).toEqual(r);
 const base=createProjectTemplate('配方','018f08d8-71a1-7bc2-a627-2f4a843ee150'),project={...base,ui:{...base.ui,preservedFields:{...base.ui.preservedFields,existing:'keep'}}},saved=writeCharacterTrackRecipes(project,[r]);expect(saved.scripts).toBe(project.scripts);expect(saved.ui.preservedFields!.existing).toBe('keep');expect(readCharacterTrackRecipes(loadProject(saveProject(saved)))).toEqual([r]);expect(readCharacterTrackRecipes(saved)[0]).not.toBe(r);
 const extra=JSON.parse(file);extra.recipe.settings.execute='bad';expect(()=>importCharacterTrackRecipe(JSON.stringify(extra))).toThrow(/格式/);expect(()=>importCharacterTrackRecipe(file+' '.repeat(65536))).toThrow(/64KB/);expect(()=>writeCharacterTrackRecipes(project,[r,r])).toThrow();expect(()=>readCharacterTrackRecipes({...saved,ui:{...saved.ui,preservedFields:{characterTrackRecipes:'bad'}}})).toThrow();
});
