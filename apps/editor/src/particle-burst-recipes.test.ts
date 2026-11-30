import {expect,it} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {DEFAULT_STAGE_EFFECT,stageParticleSettings} from '@world-studio/story-core';
import {DEFAULT_BURST_PATH} from './particle-burst-path';
import {arrangeBurstShapes,DEFAULT_BURST_SHAPE,type BurstShapeOptions} from './particle-burst-shapes';
import {createBurstShapeRecipe,readBurstShapeRecipes,reuseBurstShapeRecipe,validBurstShapeRecipe,writeBurstShapeRecipes} from './particle-burst-recipes';
const shape:BurstShapeOptions={...DEFAULT_BURST_SHAPE,kind:'path',x:5,y:-2,direction:'tangent',reverse:true,apply:'position',path:{...DEFAULT_BURST_PATH,nodes:[{x:0,y:-20},{x:8,y:-15},{x:12,y:0},{x:0,y:20},{x:-12,y:0}],from:10,to:90,smoothness:75}};
const project=()=>createProjectTemplate('配方','018f08d8-71a1-7bc2-a627-2f4a843ee150');
it('adapts different source node counts while preserving target topology, protected positions, interval and other editor rules',()=>{
 const recipe=createBurstShapeRecipe('来源',shape),current={...shape,x:30,apply:'direction' as const,path:{...shape.path!,nodes:[{x:-20,y:-5},{x:0,y:5},{x:20,y:10}],mode:'line' as const,smoothness:30,from:20,to:80,spacing:'nodes' as const}},plan={mode:'sampled' as const,source:0,target:0,axes:'both' as const,keep:[1],part:'whole' as const,spacing:'nodes' as const};
 const next=reuseBurstShapeRecipe(current,recipe,'nodes',true,plan);expect(next.path!.nodes).toEqual([{x:0,y:-20},{x:0,y:5},{x:-12,y:0}]);expect(next.path!.nodes[1]).toBe(current.path.nodes[1]);expect({...next,path:current.path}).toEqual(current);expect({...next.path,nodes:current.path.nodes}).toEqual(current.path);expect(recipe.shape).toEqual(shape);
});
it('resamples the source used interval by physical distance, reverses positions and borrows just one axis',()=>{
 const recipe=createBurstShapeRecipe('折线路径',{...shape,path:{...DEFAULT_BURST_PATH,mode:'line',nodes:[{x:0,y:0},{x:10,y:0},{x:10,y:40/.5625}],from:20,to:80,spacing:'nodes'}}),current={...shape,path:{...DEFAULT_BURST_PATH,nodes:[{x:-20,y:1},{x:0,y:2},{x:20,y:3}],closed:true}},plan={mode:'sampled' as const,source:0,target:0,axes:'y' as const,keep:[],part:'used' as const,spacing:'distance' as const,reverse:true};
 const next=reuseBurstShapeRecipe(current,recipe,'nodes',true,plan);expect(next.path!.nodes).toEqual([{x:-20,y:53.333333},{x:0,y:26.666667},{x:20,y:0}]);expect(next.path!.closed).toBe(true);expect(next.path!.from).toBe(0);expect(next.path!.to).toBe(100);
});
it('samples full closed sources without duplicate endpoints and refuses a protected merge that would create adjacent duplicates',()=>{
 const recipe=createBurstShapeRecipe('方环',{...shape,path:{...DEFAULT_BURST_PATH,mode:'line',closed:true,spacing:'nodes',nodes:[{x:-10,y:-10},{x:10,y:-10},{x:10,y:10},{x:-10,y:10}]}}),current={...shape,path:{...DEFAULT_BURST_PATH,nodes:[{x:1,y:1},{x:2,y:2},{x:3,y:3}]}},plan={mode:'sampled' as const,source:0,target:0,axes:'both' as const,keep:[]};
 const next=reuseBurstShapeRecipe(current,recipe,'nodes',true,plan);expect(next.path!.nodes).toEqual([{x:-10,y:-10},{x:10,y:-3.333333},{x:-3.333333,y:10}]);expect(next.path!.closed).toBe(false);const protectedCurrent={...current,path:{...current.path,nodes:[{x:10,y:-3.333333},{x:2,y:2},{x:3,y:3}]}};expect(()=>reuseBurstShapeRecipe(protectedCurrent,recipe,'nodes',true,{...plan,keep:[0]})).toThrow('相邻');expect(()=>reuseBurstShapeRecipe(current,recipe,'nodes',true,{...plan,keep:[9]})).toThrow('有效');
});
it('replaces a selected coordinate or corresponding nodes with protected positions, and copies curve settings separately',()=>{
 const recipe=createBurstShapeRecipe('来源',shape),current={...shape,x:19,direction:'in' as const,apply:'direction' as const,path:{...shape.path!,mode:'line' as const,smoothness:40,from:0,to:100,nodes:shape.path!.nodes.map(n=>({x:n.x+1,y:n.y+2}))}},plan={mode:'selected' as const,source:1,target:3,axes:'x' as const,keep:[]};
 const single=reuseBurstShapeRecipe(current,recipe,'nodes',true,plan);expect(single.path!.nodes[3]).toEqual({x:8,y:22});expect(single.path!.nodes[0]).toBe(current.path.nodes[0]);expect({...single,path:current.path}).toEqual(current);expect(single.path).toMatchObject({mode:'line',smoothness:40,from:0,to:100});
 const batch=reuseBurstShapeRecipe(current,recipe,'nodes',true,{...plan,mode:'corresponding',axes:'both',keep:[1,3]});expect(batch.path!.nodes[1]).toBe(current.path.nodes[1]);expect(batch.path!.nodes[3]).toBe(current.path.nodes[3]);expect(batch.path!.nodes[0]).toEqual(recipe.shape.path!.nodes[0]);
 const curve=reuseBurstShapeRecipe(current,recipe,'curve');expect(curve.path).toEqual({...current.path,mode:'smooth',smoothness:75});expect(curve.path!.nodes).toBe(current.path.nodes);expect(recipe.shape).toEqual(shape);
});
it('rejects incompatible node mapping and coincident results without replacing part of the current path',()=>{
 const recipe=createBurstShapeRecipe('来源',shape),plan={mode:'corresponding' as const,source:0,target:1,axes:'both' as const,keep:[]},current={...shape,path:{...shape.path!,nodes:shape.path!.nodes.slice(0,3)}};
 expect(()=>reuseBurstShapeRecipe(current,recipe,'nodes',true,plan)).toThrow('数量相同');expect(()=>reuseBurstShapeRecipe(shape,recipe,'nodes',true,{...plan,mode:'selected'})).toThrow('相邻路径节点不能重合');expect(shape.path!.nodes[1]).toEqual({x:8,y:-15});expect(()=>reuseBurstShapeRecipe(shape,recipe,'nodes',true,{...plan,keep:[9]})).toThrow('有效');expect(()=>reuseBurstShapeRecipe(DEFAULT_BURST_SHAPE,recipe,'curve')).toThrow('都是自定路径');
});
it('persists original five-node geometry independently from target count, copies deeply and preserves other project fields',()=>{
 const p=project(),recipe=createBurstShapeRecipe(' 曲线流光 ',shape),saved=writeBurstShapeRecipes(p,[recipe]),reopened=JSON.parse(JSON.stringify(saved));
 expect(readBurstShapeRecipes(reopened)).toEqual([{name:'曲线流光',shape}]);expect(readBurstShapeRecipes(p)).toEqual([]);expect(saved.scenes).toBe(p.scenes);
 recipe.shape.path!.nodes[0]!.x=99;expect(readBurstShapeRecipes(saved)[0]!.shape.path!.nodes[0]!.x).toBe(0);
 const source=[{at:0,count:8,enabled:true},{at:700,count:12,enabled:true}],result=arrangeBurstShapes(source,stageParticleSettings(DEFAULT_STAGE_EFFECT),[0,1],readBurstShapeRecipes(reopened)[0]!.shape);
 expect(result.error).toBe('');expect(result.rows).toHaveLength(2);expect(result.rows!.map(r=>[r.at,r.count])).toEqual([[0,8],[700,12]]);expect(readBurstShapeRecipes(reopened)[0]!.shape.path!.nodes).toHaveLength(5);
});
it('reuses only geometry, sampling or direction without replacing unrelated author choices',()=>{
 const recipe=createBurstShapeRecipe('来源',shape),current={...shape,x:30,y:15,direction:'in' as const,reverse:false,apply:'direction' as const,path:{...DEFAULT_BURST_PATH,closed:true}};
 expect(reuseBurstShapeRecipe(current,recipe,'all').x).toBe(30);expect(reuseBurstShapeRecipe(current,recipe,'all',false)).toEqual(shape);
 expect(reuseBurstShapeRecipe(current,recipe,'shape')).toEqual({...shape,x:30,y:15,direction:'in',reverse:false,apply:'direction'});
 const sampled=reuseBurstShapeRecipe(current,recipe,'sampling');expect(sampled).toEqual({...current,reverse:true,path:{...current.path,spacing:'distance',from:10,to:90}});
 expect(reuseBurstShapeRecipe(current,recipe,'direction')).toEqual({...current,direction:'tangent'});expect(current.path.nodes).toHaveLength(4);expect(recipe.shape).toEqual(shape);
 expect(()=>reuseBurstShapeRecipe({...DEFAULT_BURST_SHAPE},recipe,'sampling')).toThrow('需要当前和来源');
});
it('rejects malformed recipes, unknown fields, invalid hidden values and duplicate or excessive library entries atomically',()=>{
 const recipe=createBurstShapeRecipe('曲线',shape),bad=[null,{}, {...recipe,extra:1},{...recipe,name:' '},{...recipe,name:'x'.repeat(61)},{...recipe,shape:{...shape,path:undefined}},{...recipe,shape:{...shape,closed:1}},{...recipe,shape:{...shape,span:NaN}},{...recipe,shape:{...shape,path:{...shape.path,nodes:[{x:0,y:0},{x:0,y:0}]}}},{...recipe,shape:{...shape,path:{...shape.path,nodes:[{x:0,y:0,extra:2},{x:5,y:4}]}}}];
 for(const entry of bad)expect(validBurstShapeRecipe(entry)).toBe(false);
 expect(()=>writeBurstShapeRecipes(project(),[recipe,recipe])).toThrow('名称不同');expect(()=>writeBurstShapeRecipes(project(),Array.from({length:65},(_,i)=>({...recipe,name:String(i)})))).toThrow('64');
 const p=project(),invalid={...p,ui:{...p.ui,preservedFields:{burstShapeRecipes:[{name:'坏数据'}]}}};expect(()=>readBurstShapeRecipes(invalid)).toThrow('配方库无效');
});
it('allows valid geometry to be saved even if the current targets would exceed bounds, while ignoring inactive form blanks',()=>{
 const p={...DEFAULT_BURST_SHAPE,x:90,span:100,radiusX:NaN,gapX:NaN},recipe=createBurstShapeRecipe('远处线条',p);
 expect(validBurstShapeRecipe(recipe)).toBe(true);expect(recipe.shape.radiusX).toBe(DEFAULT_BURST_SHAPE.radiusX);
 expect(arrangeBurstShapes([{at:0,count:1,enabled:true},{at:10,count:1,enabled:true}],stageParticleSettings(DEFAULT_STAGE_EFFECT),[0,1],recipe.shape).error).toContain('超出');
 expect(()=>createBurstShapeRecipe('线条',{...p,span:NaN})).toThrow('直线跨度');
});
