import {expect,it} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {DEFAULT_BURST_SHAPE} from './particle-burst-shapes';
import {DEFAULT_BURST_PATH} from './particle-burst-path';
import {createBurstShapeRecipe,readBurstShapeRecipes,writeBurstShapeRecipes} from './particle-burst-recipes';
import {BURST_RECIPE_FILE_LIMIT,exportBurstShapeRecipes,importBurstShapeRecipes,planBurstRecipeImport} from './burst-recipe-transfer';
const recipe=createBurstShapeRecipe('庭院流光',{...DEFAULT_BURST_SHAPE,kind:'path',path:{...DEFAULT_BURST_PATH,from:15,to:85}});
it('moves editable geometry between distinct projects without copying story, assets or applying a draft',()=>{
 const a=createProjectTemplate('来源作品','018f08d8-71a1-7bc2-a627-2f4a843ee150'),b=createProjectTemplate('目标作品','018f08d8-71a1-7bc2-a627-2f4a843ee151'),source=writeBurstShapeRecipes(a,[recipe]),file=exportBurstShapeRecipes(readBurstShapeRecipes(source)),imported=importBurstShapeRecipes('\uFEFF'+file),plan=planBurstRecipeImport([],imported,[0],'copy'),target=writeBurstShapeRecipes(b,plan.recipes);
 expect(readBurstShapeRecipes(target)).toEqual([recipe]);expect(target.scenes).toBe(b.scenes);expect(target.assets).toBe(b.assets);expect(target.manifest).toBe(b.manifest);expect(readBurstShapeRecipes(b)).toEqual([]);expect(Object.keys(JSON.parse(file)).sort()).toEqual(['format','recipes','schemaVersion']);imported[0]!.shape.path!.nodes[0]!.x=99;expect(readBurstShapeRecipes(target)[0]!.shape.path!.nodes[0]!.x).toBe(-18);
});
it('previews explicit keep and replace, adds copies by default and reserves incoming names before generating copy names',()=>{
 const changed={...recipe,shape:{...recipe.shape,x:12}},second={...recipe,name:recipe.name+'（导入副本）'},plan=planBurstRecipeImport([recipe],[changed,second],[0,1],'copy');expect(plan.added).toBe(2);expect(plan.recipes.map(p=>p.name)).toEqual([recipe.name,recipe.name+'（导入副本2）',second.name]);expect(recipe.shape.x).toBe(0);expect(plan.changes[0]!.name).toBe(recipe.name+'（导入副本2）');
 expect(planBurstRecipeImport([recipe],[changed],[0],'keep')).toMatchObject({added:0,replaced:0,kept:1});const replaced=planBurstRecipeImport([recipe],[changed],[0],'replace');expect(replaced).toMatchObject({added:0,replaced:1,kept:0});expect(replaced.recipes[0]!.shape.x).toBe(12);expect(planBurstRecipeImport([recipe],[recipe],[0],'replace').kept).toBe(1);
});
it('bounds copy names including emoji and rejects overflow and invalid selections before writing any item',()=>{
 const long={...recipe,name:'🌸'.repeat(30)},copy=planBurstRecipeImport([long],[long],[0],'copy').recipes[1]!;expect(copy.name.length).toBeLessThanOrEqual(60);expect(copy.name).toContain('导入副本');expect(copy.name).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
 const full=Array.from({length:64},(_,i)=>({...recipe,name:String(i)})),before=JSON.stringify(full);expect(()=>planBurstRecipeImport(full,[recipe],[0],'copy')).toThrow('超过64');expect(JSON.stringify(full)).toBe(before);for(const selection of [[],[0,0],[9],[-1],[.5]])expect(()=>planBurstRecipeImport([], [recipe],selection,'copy')).toThrow('请选择');
});
it('rejects oversized, wrong-version, duplicate, unknown and malformed files without accepting partial contents',()=>{
 const payload=JSON.parse(exportBurstShapeRecipes([recipe]));for(const value of [{...payload,schemaVersion:2},{...payload,extra:1},{...payload,recipes:[recipe,recipe]},{...payload,recipes:[recipe,{name:'坏配方'}]},{...payload,recipes:[{...recipe,shape:{...recipe.shape,path:{...recipe.shape.path,nodes:[{x:0,y:0},{x:0,y:0}]}}}]}])expect(()=>importBurstShapeRecipes(JSON.stringify(value))).toThrow();expect(()=>importBurstShapeRecipes('{')).toThrow('无法读取');expect(()=>importBurstShapeRecipes(' '.repeat(BURST_RECIPE_FILE_LIMIT+1))).toThrow('128KB');expect(()=>importBurstShapeRecipes('中'.repeat(BURST_RECIPE_FILE_LIMIT/2))).toThrow('128KB');expect(()=>exportBurstShapeRecipes([])).toThrow('请选择');
});
