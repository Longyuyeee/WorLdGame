import {expect,it} from 'vitest';
import {arrangementFixture,arrangementAreas} from './layout-arrangement.fixture';
import {applyLayoutArrangement,newArrangementStep} from './layout-arrangement';
import {ARRANGEMENT_STARTERS,arrangementPresetMembers,arrangementStarter,bindArrangementPreset,captureArrangementPreset,mergeArrangementSteps,saveArrangementPreset,suggestArrangementMembers} from './layout-arrangement-presets';
const sample=()=>{const f=arrangementFixture(),steps=[{...newArrangementStep('stack','a',f.ids,'desktop'),cross:'center' as const},{...newArrangementStep('move','b',[f.ids[1]!],'mobile'),dy:2,enabled:false}];return {...f,steps,preset:captureArrangementPreset(f.page,steps,'双端列','arrangement_1')};};
it('captures roles and their step subsets without content, geometry, effects or real source identities',()=>{
 const f=sample();expect(f.preset.members.map(m=>m.id)).toEqual(['slot_1','slot_2','slot_3']);expect(f.preset.steps[1]!.enabled).toBe(false);expect(arrangementPresetMembers(f.preset,['step_2']).map(m=>m.name)).toEqual(['正文']);expect(JSON.stringify(f.preset)).not.toMatch(/layout_1|自己的文字|fontSize|appearance/);expect(f.steps[0]!.ids).toEqual(f.ids);
 const key={...newArrangementStep('align','c',[f.ids[0]!],'desktop'),reference:'key' as const,keyId:f.ids[2]!},keyPreset=captureArrangementPreset(f.page,[key],'基准','arrangement_2');expect(keyPreset.members).toHaveLength(2);expect(keyPreset.steps[0]!.keyId).toBe('slot_2');expect(()=>captureArrangementPreset(f.page,[{...key,enabled:false,gap:NaN}],'错误','arrangement_3')).toThrow('修正');
});
it('requires explicit complete unique targets for participating roles and remaps key objects and device scope',()=>{
 const f=sample(),targets={...f.page,components:f.rows.map((row,i)=>({...row,id:'new_'+i,name:'新对象'+i}))},mapping={slot_1:'new_2',slot_2:'new_0',slot_3:'new_1'};
 const bound=bindArrangementPreset(f.preset,['step_1'],mapping,targets,'mobile','current');expect(bound[0]!.ids).toEqual(['new_2','new_0','new_1']);expect(bound[0]!.device).toBe('mobile');expect(bound).toHaveLength(1);expect(()=>bindArrangementPreset(f.preset,['step_1'],{},targets,'desktop','preserve')).toThrow('每个');expect(()=>bindArrangementPreset(f.preset,['step_1'],{...mapping,slot_2:'new_2'},targets,'desktop','preserve')).toThrow('同一个');
 const partial=bindArrangementPreset(f.preset,['step_2'],{slot_2:'new_0'},targets,'desktop','preserve');expect(partial[0]!.ids).toEqual(['new_0']);expect(partial[0]!.device).toBe('mobile');expect(partial[0]!.enabled).toBe(false);
 const key=captureArrangementPreset(f.page,[{...newArrangementStep('align','key',[f.ids[0]!],'desktop'),reference:'key',keyId:f.ids[2]!}],'key','arrangement_2');expect(bindArrangementPreset(key,['step_1'],{slot_1:'new_1',slot_2:'new_2'},targets,'desktop','preserve')[0]!.keyId).toBe('new_2');
});
it('suggests only unambiguous same-name same-type matches within the current selection',()=>{
 const f=sample();expect(suggestArrangementMembers(f.preset,f.page,[f.ids[1]!])).toEqual({slot_2:f.ids[1]});const duplicate={...f.page,components:[...f.rows,{...f.rows[0]!,id:'duplicate'}]};expect(suggestArrangementMembers(f.preset,duplicate,[f.ids[0]!,'duplicate'])).toEqual({});
});
it('loads append, one-step replacement or explicit full replacement as independent fresh steps with a bounded limit',()=>{
 const f=sample();let n=0;const allocate=()=> 'fresh_'+(++n),append=mergeArrangementSteps(f.steps,f.preset.steps,'append','a',allocate),replace=mergeArrangementSteps(f.steps,[f.steps[1]!],'replace','a',allocate),all=mergeArrangementSteps(f.steps,[f.steps[0]!],'all','a',allocate);expect(append.steps).toHaveLength(4);expect(new Set(append.steps.map(s=>s.id)).size).toBe(4);expect(replace.steps[1]).toBe(f.steps[1]);expect(replace.steps[0]!.id).not.toBe('b');expect(all.steps).toHaveLength(1);expect(()=>mergeArrangementSteps(f.steps,f.steps,'replace','missing',allocate)).toThrow('当前步骤');expect(()=>mergeArrangementSteps(Array.from({length:24},(_,i)=>({...f.steps[0]!,id:String(i)})),f.steps,'append','0',allocate)).toThrow('最多24');
});
it('saves variants and deliberate updates while protecting duplicate names, limits and stale source records',()=>{
 const f=sample(),rows=saveArrangementPreset([],f.preset);expect(rows).toHaveLength(1);expect(saveArrangementPreset(rows,{...f.preset,name:'新名称'},f.preset)[0]!.name).toBe('新名称');expect(()=>saveArrangementPreset(rows,{...f.preset,id:'arrangement_2'})).toThrow('名称重复');expect(()=>saveArrangementPreset([{...f.preset,name:'别人改了'}],f.preset,f.preset)).toThrow('已变化');const full=Array.from({length:32},(_,i)=>({...f.preset,id:'arrangement_'+i,name:'方案'+i}));expect(saveArrangementPreset(full,{...full[0]!,name:'仍可更新'},full[0])).toHaveLength(32);expect(()=>saveArrangementPreset(full,{...f.preset,id:'arrangement_new',name:'新建'})).toThrow('上限');
});
it('provides editable starters and reuses selected recipe steps while preserving all target content',()=>{
 const f=sample();for(const starter of ARRANGEMENT_STARTERS){const rows=arrangementStarter(starter.id,f.ids,'desktop');expect(captureArrangementPreset(f.page,rows,starter.name,'arrangement_start').steps.length).toBeGreaterThan(0);}
 const bound=bindArrangementPreset(f.preset,['step_1'],{slot_1:f.ids[0]!,slot_2:f.ids[1]!,slot_3:f.ids[2]!},f.page,'desktop','preserve'),result=applyLayoutArrangement(f.page,'menu',bound,arrangementAreas,true);expect(result.page.components.map(r=>r.desktop.y)).toEqual([5,18,31]);expect(result.page.components.map(({desktop,mobile,...rest})=>rest)).toEqual(f.page.components.map(({desktop,mobile,...rest})=>rest));
 const center=applyLayoutArrangement(f.page,'menu',arrangementStarter('center',f.ids,'desktop'),arrangementAreas,true);expect(center.page.components.map(r=>r.desktop.x)).toEqual([40,40,-40]);
});
