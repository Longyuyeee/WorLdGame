import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,applyWebReadingLooks,defaultWebLayoutMotionCue as cue,isWebReadingLineValue,isWebReadingEnsemblePresets,loadProject,saveProject,readWebPlayerAppearance,resolveWebReadingSpeakerSkin,resolveWebReadingPerformanceSkin,remapWebPlayerSkinReferences,webPlayerSkinFontReferences,webReadingLinePerformance,type WebPlayerSkin} from '@world-studio/project-domain';
import {readingLineFixture,readingLineScope} from './reading-line-fixture';
import {READING_LINE_PARTS,applyReadingLineDraft,prepareReadingLineDraft,setReadingLineInheritance} from './reading-line-performance';
import {applyReadingSpeakerDraft,prepareReadingSpeakerDraft} from './reading-speaker-performance';
import {applyReadingEnsemblePreset,captureReadingEnsemble,updateReadingEnsemblePreset,applyReadingEnsembleStages} from './reading-ensemble';
import {readingBatchSource,applyReadingLineBatch} from './reading-line-batch';
const setup=()=>{const project=readingLineFixture();return {project,scope:readingLineScope(project),skin:readWebPlayerAppearance(project)!.skin!};};
it('validates scoped looks and all native phases, rejects malformed properties and retains the existing bounded value contract',()=>{
 expect(isWebReadingLineValue({looks:{text:{normal:{font:'serif',fontSize:26,color:'#45312c'}},dialogue:null}})).toBe(true);
 expect(isWebReadingLineValue({tracks:[{target:'dialogue',phases:{entrance:cue('entrance','rise'),exit:cue('exit','fade-out')}}]})).toBe(true);
 expect(isWebReadingEnsemblePresets([{id:'readingensemble_fonts',name:'字体',tracks:[],looks:{text:{normal:{font:'sans'}}}}])).toBe(true);
 for(const value of [{looks:{}},{looks:[]},{looks:{choice:{normal:{font:'serif'}}}},{looks:{text:{normal:{fontSize:999}}}},{looks:{text:{normal:{font:'url:evil'}}}},{looks:{name:{hover:{color:'#ffffff'}}}},{tracks:[{target:'text',phases:{entrance:cue('entrance','rise')}}]}])expect(isWebReadingLineValue(value)).toBe(false);
});
it('keeps global, speaker and line looks independent, restores inheritance and round-trips without changing story or other text',()=>{
 const {project,skin,scope}=setup(),speakerDraft=prepareReadingSpeakerDraft(applyWebReadingLooks(skin,{text:{normal:{font:'serif',color:'#222233'}}}),skin,'reader_a'),speaker=applyReadingSpeakerDraft(skin,speakerDraft,'reader_a'),inherited=resolveWebReadingSpeakerSkin(speaker,'reader_a'),edited=applyReadingEnsembleStages(applyWebReadingLooks(inherited,{text:{normal:{font:'sans',fontSize:28}},dialogue:{normal:{background:'#fff3df',radius:18}}}),[{target:'dialogue',phase:'entrance',cue:{...cue('entrance','rise'),duration:650}}]),draft=prepareReadingLineDraft(edited,inherited,scope),adopted=applyReadingLineDraft(speaker,draft,scope);
 expect(adopted.readingObjects).toEqual(skin.readingObjects);expect(resolveWebReadingPerformanceSkin(adopted,scope,'reader_a').readingObjects?.text?.appearance?.normal).toMatchObject({font:'sans',fontSize:28});expect(resolveWebReadingPerformanceSkin(adopted,{...scope,textId:'other'},'reader_a').readingObjects?.text?.appearance?.normal?.font).toBe('serif');
 const part=READING_LINE_PARTS.find(p=>p.id==='text:appearance')!,restored=setReadingLineInheritance(resolveWebReadingPerformanceSkin(adopted,scope,"reader_a"),inherited,scope,part,true);expect(restored.readingObjects?.text?.appearance?.normal?.font).toBe('serif');
 const after=applyWebPlayerAppearance(project,{...readWebPlayerAppearance(project)!,skin:adopted}),reopened=loadProject(saveProject(after));expect(readWebPlayerAppearance(reopened)?.skin).toEqual(adopted);expect(reopened.scripts).toEqual(project.scripts);expect(webReadingLinePerformance(adopted,scope)?.value.tracks?.[0]?.phases.entrance?.duration).toBe(650);
});
it('captures selected look categories, reveal and stages, updates only selected snapshot categories and selectively reuses',()=>{
 const {skin}=setup(),source=applyWebReadingLooks(skin,{text:{normal:{font:'serif',fontSize:26}},dialogue:{normal:{background:'#fff3df'}}}),preset=captureReadingEnsemble(source,['dialogue'],['entrance'],'readingensemble_combined','纸笺慢读',true,true,['reveal'],undefined,['text','dialogue']),next=applyReadingEnsemblePreset(skin,preset,[],[],{lookTargets:['text']});
 expect(next.readingObjects?.text?.appearance?.normal?.font).toBe('serif');expect(next.readingObjects?.text?.reveal).toEqual(skin.readingObjects?.text?.reveal);expect(next.readingObjects?.dialogue).toEqual(skin.readingObjects?.dialogue);
 const patch=captureReadingEnsemble(applyWebReadingLooks(source,{name:{normal:{font:'sans'}}}),[],[],'readingensemble_combined','新名字',false,false,[],undefined,['name']),updated=updateReadingEnsemblePreset(preset,patch);
 expect(updated.looks).toMatchObject({text:preset.looks!.text,dialogue:preset.looks!.dialogue,name:{normal:{font:'sans'}}});expect(updated.tracks).toEqual(preset.tracks);expect(updated.text).toEqual(preset.text);
});
it('collects and remaps fonts used only by line, speaker or saved look combinations, keeping fallback and other fields',()=>{
 const {skin,scope}=setup(),look=(font:string)=>({normal:{font:`asset:${font}` as const,fontSize:26,color:'#45312c'}}),base:WebPlayerSkin={...skin,readingLinePerformances:[{...scope,value:{looks:{text:look('line_font')}}}],readingSpeakerPerformances:[{speakerId:null,value:{looks:{name:look('speaker_font')}}}],readingEnsemblePresets:[{id:'readingensemble_fonts',name:'字体搭配',tracks:[],looks:{text:look('saved_font')}}]};
 expect(webPlayerSkinFontReferences(base)).toEqual(expect.arrayContaining(['line_font','speaker_font','saved_font']));const mapped=remapWebPlayerSkinReferences(base,id=>id==='speaker_font'?'':`copy_${id}`);
 expect(mapped.readingLinePerformances?.[0]?.value.looks?.text?.normal).toMatchObject({font:'asset:copy_line_font',fontSize:26,color:'#45312c'});expect(mapped.readingSpeakerPerformances?.[0]?.value.looks?.name?.normal?.font).toBe('sans');expect(mapped.readingEnsemblePresets?.[0]?.looks?.text?.normal?.font).toBe('asset:copy_saved_font');
});
it('keeps looks and entrance/exit in named preset batch sources and adopts only requested categories to chosen lines',()=>{
 const {project,skin,scope}=setup(),source=applyWebReadingLooks(skin,{text:{normal:{font:'serif'}}}),preset=captureReadingEnsemble(source,['dialogue'],['entrance','exit'],'readingensemble_batch','字体与开合',false,false,[],undefined,['text']),base={...skin,readingEnsemblePresets:[preset]},value=readingBatchSource(project,base,scope,preset.id),result=applyReadingLineBatch(project,base,value,[scope],{'text:appearance':'replace','dialogue:entrance':'replace','dialogue:exit':'replace'});
 expect(value.looks?.text?.normal?.font).toBe('serif');expect(value.tracks?.[0]?.phases).toHaveProperty('exit');expect(webReadingLinePerformance(result.skin,scope)?.value).toMatchObject({looks:{text:{normal:{font:'serif'}}}});expect(result.skin.readingObjects).toEqual(skin.readingObjects);expect(result.changedScopes).toEqual([scope]);
});
