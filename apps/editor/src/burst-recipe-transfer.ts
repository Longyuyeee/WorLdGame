import {validBurstShapeRecipe,type BurstShapeRecipe} from './particle-burst-recipes';
export const BURST_RECIPE_FILE_LIMIT=128*1024;
export type BurstRecipeCollision='copy'|'keep'|'replace';
export interface BurstRecipeImportPlan {recipes:readonly BurstShapeRecipe[];changes:readonly {source:string;name:string;action:'add'|'replace'|'keep'}[];added:number;replaced:number;kept:number}
const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;
const validList=(v:unknown):v is readonly BurstShapeRecipe[]=>Array.isArray(v)&&v.length>0&&v.length<=64&&v.every(validBurstShapeRecipe)&&new Set(v.map(p=>p.name)).size===v.length;
export function exportBurstShapeRecipes(recipes:readonly BurstShapeRecipe[]):string {
 if(!validList(recipes))throw Error('请选择1–64份名称不同的有效配方。');
 const text=JSON.stringify({format:'world-burst-shape-recipes',schemaVersion:1,recipes},null,2);
 if(new TextEncoder().encode(text).length>BURST_RECIPE_FILE_LIMIT)throw Error('配方文件最大128KB，请减少本次导出的配方数量。');return text;
}
export function importBurstShapeRecipes(text:string):readonly BurstShapeRecipe[] {
 if(new TextEncoder().encode(text).length>BURST_RECIPE_FILE_LIMIT)throw Error('配方文件最大128KB。');
 let data:unknown;try{data=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw Error('无法读取配方文件，请选择有效的配方配置。');}
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).sort().join(',')!=='format,recipes,schemaVersion')throw Error('请选择有效的排布配方文件。');
 const d=data as {format:unknown;schemaVersion:unknown;recipes:unknown};
 if(d.format!=='world-burst-shape-recipes'||d.schemaVersion!==1||!validList(d.recipes))throw Error('配方文件格式、版本或参数无效；现有配方和草稿保持。');return clone(d.recipes);
}
function copyName(name:string,taken:Set<string>):string {
 for(let i=1;i<=129;i++){const suffix=i===1?'（导入副本）':`（导入副本${i}）`;let stem=name;while(stem.length+suffix.length>60)stem=Array.from(stem).slice(0,-1).join('');const candidate=stem+suffix;if(!taken.has(candidate))return candidate;}
 throw Error('无法生成未占用的名称，请先重命名库中配方。');
}
export function planBurstRecipeImport(existing:readonly BurstShapeRecipe[],incoming:readonly BurstShapeRecipe[],selection:readonly number[],collision:BurstRecipeCollision):BurstRecipeImportPlan {
 if(existing.length>64||!existing.every(validBurstShapeRecipe)||new Set(existing.map(p=>p.name)).size!==existing.length||!validList(incoming))throw Error('配方库或待导入内容无效，尚未写入。');
 if(!['copy','keep','replace'].includes(collision)||!selection.length||new Set(selection).size!==selection.length||selection.some(i=>!Number.isInteger(i)||i<0||!incoming[i]))throw Error('请选择要导入的配方及有效的同名处理方式。');
 const recipes=clone([...existing]),taken=new Set(existing.map(p=>p.name)),changes:BurstRecipeImportPlan['changes'][number][]=[];let added=0,replaced=0,kept=0;
 // Reserve incoming names first, so generated copies never displace another selected recipe.
 for(const i of selection)taken.add(incoming[i]!.name);
 for(const i of selection){const item=incoming[i]!,index=recipes.findIndex(p=>p.name===item.name);
  if(index<0){recipes.push(clone(item));changes.push({source:item.name,name:item.name,action:'add'});added++;continue;}
  if(collision==='keep'||collision==='replace'&&JSON.stringify(recipes[index])===JSON.stringify(item)){changes.push({source:item.name,name:item.name,action:'keep'});kept++;continue;}
  if(collision==='replace'){recipes[index]=clone(item);changes.push({source:item.name,name:item.name,action:'replace'});replaced++;continue;}
  const name=copyName(item.name,taken);taken.add(name);recipes.push({...clone(item),name});changes.push({source:item.name,name,action:'add'});added++;
 }
 if(recipes.length>64)throw Error(`本次导入后将有${recipes.length}份配方，超过64份；请减少选择或保留库中同名项，整批尚未写入。`);
 return {recipes,changes,added,replaced,kept};
}
