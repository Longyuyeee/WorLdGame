import {expect,it} from 'vitest';
import {newCompositionVariable,resolveCompositionVariables,type CompositionVariableDrafts} from './custom-composition-variables';
const refs=[{id:'seen',name:'已读',type:'boolean' as const},{id:'score',name:'好感',type:'number' as const},{id:'route',name:'路线',type:'string' as const}];
it('creates distinct role defaults and collision-free identifiers and names without mutating source definitions',()=>{
 const existing=[{id:'variable_bundle_1',name:'已读',type:'boolean',scope:'story',defaultValue:true}],drafts:Record<string,ReturnType<typeof newCompositionVariable>>={};
 for(const r of refs)drafts[r.id]=newCompositionVariable(r,existing,drafts);
 expect(drafts.seen!.name).toBe('已读 · 2');expect(drafts.seen!.id).toBe('variable_bundle_2');expect(new Set(Object.values(drafts).map(v=>v.id)).size).toBe(3);
 const mapping=Object.fromEntries(refs.map(r=>[r.id,drafts[r.id]!.id]));
 const result=resolveCompositionVariables(refs,existing,mapping,{...drafts,score:{...drafts.score!,scope:'chapter',initial:'-2.75'},route:{...drafts.route!,scope:'scene',initial:'车站线'}});
 expect(result.created.map(v=>[v.type,v.defaultValue,v.scope])).toEqual([['boolean',false,'story'],['number',-2.75,'chapter'],['string','车站线','scene']]);expect(existing).toHaveLength(1);expect(existing[0]!.defaultValue).toBe(true);
});
it('does not create unused drafts after changing an existing target, placement range, or static mode',()=>{
 const drafts:CompositionVariableDrafts={seen:newCompositionVariable(refs[0]!,[],{}),score:newCompositionVariable(refs[1]!,[],{seen:newCompositionVariable(refs[0]!,[],{})})};
 expect(resolveCompositionVariables(refs,[],{seen:'existing'},drafts).created).toEqual([]);
 expect(resolveCompositionVariables([],[],{seen:drafts.seen!.id},drafts).created).toEqual([]);
 expect(resolveCompositionVariables([refs[1]!],[],{seen:drafts.seen!.id,score:drafts.score!.id},drafts).created.map(v=>v.name)).toEqual(['好感']);
});
it('rejects empty or duplicate names, invalid numeric and boolean defaults, changed types, stale IDs and scopes',()=>{
 const base=newCompositionVariable(refs[1]!,[],{}),resolve=(patch:Partial<typeof base>,variables:any[]=[])=>resolveCompositionVariables([refs[1]!],variables,{score:base.id},{score:{...base,...patch}});
 for(const name of ['',' '.repeat(3),'a'.repeat(101)])expect(()=>resolve({name})).toThrow('名称');
 for(const initial of ['',' ','Infinity','NaN','1e999'])expect(()=>resolve({initial})).toThrow('初始值');
 expect(()=>resolve({name:' 已有 '},[{id:'existing',name:'已有'}])).toThrow('已存在');
 expect(()=>resolve({type:'string'})).toThrow('失效');expect(()=>resolve({},[{id:base.id,name:'另一个'}])).toThrow('失效');expect(()=>resolve({scope:'unknown' as any})).toThrow('失效');
 const flag=newCompositionVariable(refs[0]!,[],{});expect(()=>resolveCompositionVariables([refs[0]!],[],{seen:flag.id},{seen:{...flag,initial:'1'}})).toThrow('是或否');
});
