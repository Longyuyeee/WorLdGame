import type {CanonicalProject,JsonObject} from '@world-studio/project-domain';
import {burstShapeError,DEFAULT_BURST_SHAPE,type BurstShapeOptions} from './particle-burst-shapes';
import {burstPathError,burstPathSampler,burstPathLoop,DEFAULT_BURST_PATH} from './particle-burst-path';

export interface BurstShapeRecipe {readonly name:string;readonly shape:BurstShapeOptions}
export type BurstRecipeScope='all'|'shape'|'sampling'|'direction'|'nodes'|'curve';
export interface BurstRecipeNodeReuse {mode:'selected'|'corresponding'|'sampled';source:number;target:number;axes:'both'|'x'|'y';keep:readonly number[];part?:'whole'|'used';spacing?:'source'|'distance'|'nodes';reverse?:boolean}
const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,required:readonly string[],optional:readonly string[]=[])=>required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k));
const common=['kind','x','y','span','angle','radiusX','radiusY','start','sweep','closed','columns','gapX','gapY','centerLast','reverse','direction'];
function validShape(v:unknown):v is BurstShapeOptions {
 if(!object(v)||!keys(v,common,['path','apply']))return false;
 const p=v as unknown as BurstShapeOptions;
 if(![p.closed,p.centerLast,p.reverse].every(b=>typeof b==='boolean')||!['keep','out','in','tangent'].includes(p.direction)||p.kind==='path'&&p.path===undefined)return false;
 if(['line','arc','grid'].some(kind=>burstShapeError({...p,kind:kind as BurstShapeOptions['kind'],closed:false})))return false;
 if(p.path!==undefined){const path=p.path;if(!object(path)||!keys(path,['nodes','mode','smoothness','closed','spacing','from','to'])||typeof path.closed!=='boolean'||!Number.isFinite(path.smoothness)||path.smoothness<0||path.smoothness>100||!Array.isArray(path.nodes)||!path.nodes.every(n=>object(n)&&keys(n,['x','y']))||burstPathError(path))return false;}
 return !burstShapeError(p);
}
/** Store the active shape, independent of target count, emitter, and flattened results. */
export function createBurstShapeRecipe(name:string,p:BurstShapeOptions):BurstShapeRecipe {
 const error=burstShapeError(p);if(error)throw Error(error);
 const shape:BurstShapeOptions={...DEFAULT_BURST_SHAPE,kind:p.kind,x:p.x,y:p.y,reverse:p.reverse,direction:p.apply==='position'&&!['keep','out','in','tangent'].includes(p.direction)?'keep':p.direction,apply:p.apply??'both'};
 if(p.kind==='line')Object.assign(shape,{span:p.span,angle:p.angle});
 if(p.kind==='arc')Object.assign(shape,{radiusX:p.radiusX,radiusY:p.radiusY,start:p.start,sweep:Number.isFinite(p.sweep)&&Math.abs(p.sweep)>=.1&&Math.abs(p.sweep)<=360?p.sweep:DEFAULT_BURST_SHAPE.sweep,closed:p.closed});
 if(p.kind==='grid')Object.assign(shape,{columns:p.columns,gapX:p.gapX,gapY:p.gapY,centerLast:p.centerLast});
 if(p.kind==='path'){const path=p.path??DEFAULT_BURST_PATH;shape.path={...path,smoothness:Number.isFinite(path.smoothness)&&path.smoothness>=0&&path.smoothness<=100?path.smoothness:DEFAULT_BURST_PATH.smoothness};}
 const recipe={name:name.trim(),shape};if(!validBurstShapeRecipe(recipe))throw Error('请填写1–60字的配方名称，并修正当前形状参数。');return clone(recipe);
}
export function validBurstShapeRecipe(v:unknown):v is BurstShapeRecipe {
 return object(v)&&keys(v,['name','shape'])&&typeof v.name==='string'&&v.name===v.name.trim()&&v.name.length>0&&v.name.length<=60&&validShape(v.shape);
}
function validLibrary(v:unknown):v is readonly BurstShapeRecipe[] {return Array.isArray(v)&&v.length<=64&&v.every(validBurstShapeRecipe)&&new Set(v.map(p=>p.name)).size===v.length;}
export function readBurstShapeRecipes(project:CanonicalProject):readonly BurstShapeRecipe[] {
 const data=project.ui.preservedFields?.burstShapeRecipes;if(data===undefined)return [];
 if(!validLibrary(data))throw Error('排布配方库无效，请保留工程并修正；当前剧情与草稿仍可编辑。');return data;
}
export function writeBurstShapeRecipes(project:CanonicalProject,recipes:readonly BurstShapeRecipe[]):CanonicalProject {
 if(!validLibrary(recipes))throw Error('最多保存64个名称不同的有效排布配方。');
 return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,burstShapeRecipes:clone(recipes) as unknown as JsonObject[]}}};
}
export function reuseBurstShapeRecipe(current:BurstShapeOptions,recipe:BurstShapeRecipe,scope:BurstRecipeScope,keepCenter=true,nodePlan:BurstRecipeNodeReuse={mode:'selected',source:0,target:0,axes:'both',keep:[]}):BurstShapeOptions {
 if(!validBurstShapeRecipe(recipe))throw Error('排布配方无效，当前草稿保持。');
 const s=clone(recipe.shape);
 if(scope==='all')return {...s,...(keepCenter?{x:current.x,y:current.y}:{})};
 if(scope==='shape')return {...s,x:current.x,y:current.y,direction:current.direction,reverse:current.reverse,...(current.apply===undefined?{apply:'both' as const}:{apply:current.apply})};
 if(scope==='direction')return {...current,direction:s.direction};
 if(scope==='nodes'||scope==='curve'){
  if(current.kind!=='path'||s.kind!=='path')throw Error('单独借用节点或曲线，需要当前和来源都是自定路径。');
  const path=current.path??DEFAULT_BURST_PATH,source=s.path!;
  if(scope==='curve')return {...current,path:{...path,mode:source.mode,smoothness:source.smoothness}};
  if(!['selected','corresponding','sampled'].includes(nodePlan.mode)||!['both','x','y'].includes(nodePlan.axes))throw Error('请选择有效的节点取用方式。');
  const index=(n:number,count:number)=>Number.isInteger(n)&&n>=0&&n<count;
  if(nodePlan.mode==='selected'&&(!index(nodePlan.source,source.nodes.length)||!index(nodePlan.target,path.nodes.length)))throw Error('请选择有效的来源节点与当前节点。');
  if(nodePlan.mode==='corresponding'&&(source.nodes.length!==path.nodes.length||new Set(nodePlan.keep).size!==nodePlan.keep.length||nodePlan.keep.some(n=>!index(n,path.nodes.length))))throw Error('按序借用需要节点数量相同，并保留有效的目标节点；数量不同时可逐个借用。');
  let samples:readonly {x:number;y:number}[]|null=null;
  if(nodePlan.mode==='sampled'){
   if(path.nodes.length<2||path.nodes.length>8||new Set(nodePlan.keep).size!==nodePlan.keep.length||nodePlan.keep.some(n=>!index(n,path.nodes.length))||!['whole','used'].includes(nodePlan.part??'whole')||!['source','distance','nodes'].includes(nodePlan.spacing??'source')||nodePlan.reverse!==undefined&&typeof nodePlan.reverse!=='boolean')throw Error('请选择有效的节点适配范围、分布与保留位置。');
   const range=nodePlan.part==='used'?{from:source.from,to:source.to}:{from:0,to:100},sample=burstPathSampler({...source,spacing:nodePlan.spacing&&nodePlan.spacing!=='source'?nodePlan.spacing:source.spacing}),count=path.nodes.length,denominator=burstPathLoop({...source,...range})?count:count-1,round=(n:number)=>Math.round(n*1e6)/1e6||0;
   samples=Array.from({length:count},(_,i)=>{const p=sample((range.from+i/denominator*(range.to-range.from))/100);return {x:round(p.x),y:round(p.y)};});if(nodePlan.reverse)samples=samples.slice().reverse();
  }
  const nodes=path.nodes.map((p,i)=>{if(nodePlan.mode==='selected'?i!==nodePlan.target:nodePlan.keep.includes(i))return p;const other=samples?samples[i]!:source.nodes[nodePlan.mode==='selected'?nodePlan.source:i]!;return {...p,...(nodePlan.axes!=='y'?{x:other.x}:{}),...(nodePlan.axes!=='x'?{y:other.y}:{})};}),error=burstPathError({...path,nodes,mode:'line',from:0,to:100});
  if(error)throw Error(`${error}节点未替换，请改选来源或保留的轴。`);
  return {...current,path:{...path,nodes}};
 }
 if(scope!=='sampling')throw Error('请选择有效的配方取用内容。');
 if(current.kind!=='path'||s.kind!=='path')throw Error('单独借用区段与分布，需要当前和来源都是自定路径。');
 return {...current,reverse:s.reverse,path:{...(current.path??DEFAULT_BURST_PATH),spacing:s.path!.spacing,from:s.path!.from,to:s.path!.to}};
}
