import {useState} from 'react';
import {act,fireEvent,render,screen,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {BurstRecipeTransfer} from './BurstRecipeTransfer';
import {DEFAULT_BURST_SHAPE} from './particle-burst-shapes';
import {createBurstShapeRecipe,type BurstShapeRecipe} from './particle-burst-recipes';
import {exportBurstShapeRecipes,type BurstRecipeImportPlan} from './burst-recipe-transfer';
const original=createBurstShapeRecipe('流光',DEFAULT_BURST_SHAPE),changed={...original,shape:{...original.shape,span:44}},file=(name:string,payload:string|Promise<string>)=>({name,size:100,text:()=>Promise.resolve(payload)});
function setup(initial:readonly BurstShapeRecipe[]=[original]){let latest=initial;const imported=vi.fn();function Harness(){const [items,setItems]=useState(initial);return <><BurstRecipeTransfer recipes={items} selected={items[0]} disabled={false} onImport={(p:BurstRecipeImportPlan)=>{latest=p.recipes;setItems(p.recipes);imported(p);}}/><button onClick={()=>{latest=[...items,{...original,name:'外来配方'}];setItems(latest);}}>模拟其他编辑新增配方</button></>;}const view=render(<Harness/>);fireEvent.click(screen.getByText('配方文件 · 导入与导出'));return {view,imported,recipes:()=>latest};}
const choose=(value:ReturnType<typeof file>)=>fireEvent.change(screen.getByLabelText('导入排布配方文件'),{target:{files:[value]}}),click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
it('previews and selects imported items before a single confirmation, with a visible copy name and no automatic draft application',async()=>{
 const s=setup();choose(file('配方.json',exportBurstShapeRecipes([changed,{...original,name:'另一份'}])));const review=within(await screen.findByRole('region',{name:'配方导入预览'}));expect(s.imported).not.toHaveBeenCalled();expect(s.recipes()).toHaveLength(1);expect(review.getByText('另存为：流光（导入副本）')).toBeInTheDocument();fireEvent.click(review.getByLabelText('导入排布配方：另一份'));click('确认导入配方');expect(s.imported).toHaveBeenCalledOnce();expect(s.recipes().map(p=>p.name)).toEqual(['流光','流光（导入副本）']);expect(s.recipes()[0]!.shape.span).toBe(30);expect(s.recipes()[1]!.shape.span).toBe(44);
});
it('keeps duplicates unless replacement is explicitly selected, then rejects invalid files without changing the library',async()=>{
 const s=setup();choose(file('替换.json',exportBurstShapeRecipes([changed])));await screen.findByRole('region',{name:'配方导入预览'});fireEvent.change(screen.getByLabelText('配方导入同名处理'),{target:{value:'keep'}});expect(screen.getByRole('button',{name:'确认导入配方'})).toBeDisabled();fireEvent.change(screen.getByLabelText('配方导入同名处理'),{target:{value:'replace'}});click('确认导入配方');expect(s.recipes()[0]!.shape.span).toBe(44);choose(file('坏文件.json','{}'));expect(await screen.findByRole('alert')).toHaveTextContent('有效的排布配方文件');expect(s.imported).toHaveBeenCalledOnce();expect(screen.queryByRole('region',{name:'配方导入预览'})).toBeNull();choose(file('另一文件.json',exportBurstShapeRecipes([changed])));await screen.findByRole('region',{name:'配方导入预览'});expect(screen.getByLabelText('配方导入同名处理')).toHaveValue('copy');expect(screen.getByText('另存为：流光（导入副本）')).toBeInTheDocument();click('取消配方导入');expect(s.imported).toHaveBeenCalledOnce();
});
it('cancels slow reads and ignores their late completion after a new file has been previewed',async()=>{
 const s=setup([]);let resolve:(s:string)=>void=()=>undefined;const slow=new Promise<string>(r=>{resolve=r;});choose(file('慢文件.json',slow));click('停止读取配方');choose(file('新文件.json',exportBurstShapeRecipes([changed])));const review=within(await screen.findByRole('region',{name:'配方导入预览'}));expect(review.getByText('新文件.json')).toBeInTheDocument();await act(async()=>resolve(exportBurstShapeRecipes([{...original,name:'旧文件配方'}])));expect(review.queryByText('旧文件配方')).toBeNull();expect(s.imported).not.toHaveBeenCalled();click('取消配方导入');expect(s.recipes()).toHaveLength(0);
});
it('recalculates the plan against library edits made after preview and preserves the new existing item',async()=>{
 const s=setup([]);choose(file('来源.json',exportBurstShapeRecipes([{...changed,name:'外来配方'}])));await screen.findByRole('region',{name:'配方导入预览'});click('模拟其他编辑新增配方');expect(screen.getByText('另存为：外来配方（导入副本）')).toBeInTheDocument();click('确认导入配方');expect(s.recipes().map(p=>p.name)).toEqual(['外来配方','外来配方（导入副本）']);expect(s.recipes()[0]!.shape.span).toBe(30);expect(s.recipes()[1]!.shape.span).toBe(44);
});
