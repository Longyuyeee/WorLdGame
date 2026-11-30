import {useState} from 'react';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {BurstShapeRecipeContext,BurstShapeRecipeLibrary} from './BurstShapeRecipeLibrary';
import {DEFAULT_BURST_SHAPE,type BurstShapeOptions} from './particle-burst-shapes';
import {readBurstShapeRecipes,writeBurstShapeRecipes,createBurstShapeRecipe,type BurstShapeRecipe} from './particle-burst-recipes';
import {DEFAULT_BURST_PATH} from './particle-burst-path';
function setup(initial:readonly BurstShapeRecipe[]=[]){let latest=writeBurstShapeRecipes(createProjectTemplate('配方界面','018f08d8-71a1-7bc2-a627-2f4a843ee150'),initial);const load=vi.fn();function Harness(){const [project,setProject]=useState(latest),[value,setValue]=useState<BurstShapeOptions>({...DEFAULT_BURST_SHAPE});return <BurstShapeRecipeContext.Provider value={{project,onChange:p=>{latest=p;setProject(p);},busy:false}}><BurstShapeRecipeLibrary value={value} disabled={false} onChange={v=>{setValue(v);load(v);}}/><button onClick={()=>setValue({...value,span:44})}>调整跨度</button></BurstShapeRecipeContext.Provider>;}render(<Harness/>);fireEvent.click(screen.getByText('排布配方库 · '+initial.length+'个'));return {project:()=>latest,load};}
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name})),name=(value:string)=>fireEvent.change(screen.getByLabelText('排布配方名称'),{target:{value}});
it('filters by shape and name, selects a visual source without applying it, then loads only on explicit request',()=>{
 const source=createBurstShapeRecipe('庭院曲线',{...DEFAULT_BURST_SHAPE,kind:'path',path:DEFAULT_BURST_PATH}),s=setup([createBurstShapeRecipe('短线',DEFAULT_BURST_SHAPE),source]);fireEvent.click(screen.getByText('查找与预览配方'));fireEvent.change(screen.getByLabelText('搜索排布配方'),{target:{value:'庭院'}});fireEvent.change(screen.getByLabelText('排布配方形状分类'),{target:{value:'path'}});expect(screen.queryByRole('button',{name:'选择排布配方：短线'})).toBeNull();click('选择排布配方：庭院曲线');expect(screen.getByLabelText('排布配方来源')).toHaveValue('庭院曲线');expect(s.load).not.toHaveBeenCalled();click('载入排布配方');expect(s.load.mock.calls[0]![0]).toMatchObject({kind:'path',path:DEFAULT_BURST_PATH});
});
it('separates named copy, explicit update and rename, then allows immediate restoration after removal',()=>{
 const s=setup();name('横向流光');click('另存排布配方');click('调整跨度');click('另存排布配方');expect(screen.getByRole('status')).toHaveTextContent('名称已存在');expect(readBurstShapeRecipes(s.project())[0]!.shape.span).toBe(30);
 click('更新所选排布配方');expect(readBurstShapeRecipes(s.project())[0]!.shape.span).toBe(44);name('宽流光');click('重命名所选配方');expect(readBurstShapeRecipes(s.project())[0]!.name).toBe('宽流光');click('移除所选排布配方');expect(readBurstShapeRecipes(s.project())).toHaveLength(0);click('恢复刚移除的配方');expect(readBurstShapeRecipes(s.project())[0]!.shape.span).toBe(44);expect(s.load).not.toHaveBeenCalled();
});
it('requires explicit load, reports incompatible partial reuse and leaves the current shape unchanged',()=>{
 const s=setup();name('线条');click('另存排布配方');expect(s.load).not.toHaveBeenCalled();fireEvent.change(screen.getByLabelText('排布配方取用内容'),{target:{value:'sampling'}});click('载入排布配方');expect(screen.getByRole('status')).toHaveTextContent('需要当前和来源');expect(s.load).not.toHaveBeenCalled();fireEvent.change(screen.getByLabelText('排布配方取用内容'),{target:{value:'all'}});click('载入排布配方');expect(s.load).toHaveBeenCalledOnce();expect(within(screen.getByLabelText('排布配方来源')).getByRole('option')).toHaveTextContent('线条');
});
