import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,isWebLayoutArrangementPreset,isWebLayoutArrangementPresets,isWebPlayerSkin,loadProject,saveProject,type WebLayoutArrangementPreset} from './index';
const preset:WebLayoutArrangementPreset={schemaVersion:1,id:'arrangement_1',name:'内容列',members:[{id:'slot_1',name:'正文',kind:'text'}],steps:[{id:'step_1',name:'纵向排列',enabled:true,ids:['slot_1'],device:'desktop',kind:'stack',reference:'selection',keyId:'',align:'left',axis:'vertical',order:'selection',unit:'percent',gap:3,rowGap:3,columns:2,cross:'center',dx:0,dy:0,scale:100,size:true,pivot:'middle-center',width:null,height:null,boundary:'shift'}]};
it('validates a bounded role-based recipe and rejects unknown fields, duplicate and orphan identities',()=>{
 expect(isWebLayoutArrangementPreset(preset)).toBe(true);expect(isWebLayoutArrangementPresets([preset])).toBe(true);
 for(const bad of [{...preset,unknown:true},{...preset,schemaVersion:2},{...preset,members:[]},{...preset,members:[...preset.members,{id:'slot_2',name:'多余',kind:'image'}]},{...preset,members:[preset.members[0],preset.members[0]]},{...preset,steps:[preset.steps[0],preset.steps[0]]},{...preset,steps:[{...preset.steps[0],ids:['missing']}]},{...preset,steps:[{...preset.steps[0],reference:'key',keyId:''}]}])expect(isWebLayoutArrangementPreset(bad)).toBe(false);
 expect(isWebLayoutArrangementPresets([preset,{...preset,id:'arrangement_2',name:' 内容列 '}])).toBe(false);expect(isWebLayoutArrangementPresets(Array.from({length:33},(_,i)=>({...preset,id:'arrangement_'+i,name:'方案'+i})))).toBe(false);
});
it('rejects non-finite, unknown and out-of-range parameters even in disabled steps',()=>{
 for(const patch of [{gap:NaN},{gap:51},{columns:0},{scale:301},{width:11},{height:91},{enabled:false,dx:Infinity},{unknown:1},{pivot:'diagonal'},{device:'tablet'}])expect(isWebLayoutArrangementPreset({...preset,steps:[{...preset.steps[0],...patch}]})).toBe(false);
 expect(isWebLayoutArrangementPreset({...preset,steps:[{...preset.steps[0],reference:'key',keyId:'slot_1',enabled:false}]})).toBe(true);
});
it('roundtrips the optional project library without changing scripts, variables or activating old default skins',()=>{
 expect(defaultWebPlayerSkin()).not.toHaveProperty('arrangementPresets');const base=createProjectTemplate('方案','018f08d8-71a1-7bc2-a627-2f4a843ee736'),skin={...defaultWebPlayerSkin(),arrangementPresets:[preset]},project=applyWebPlayerAppearance(base,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin}),restored=loadProject(saveProject(project));
 expect(isWebPlayerSkin(skin)).toBe(true);expect(restored.ui.preservedFields?.webPlayerAppearance).toEqual(project.ui.preservedFields?.webPlayerAppearance);expect(restored.scripts).toEqual(base.scripts);expect(restored.variables).toEqual(base.variables);expect(isWebPlayerSkin({...skin,arrangementPresets:[{...preset,name:''}]})).toBe(false);
});
