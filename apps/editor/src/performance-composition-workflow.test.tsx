import {useState} from 'react';
import {fireEvent,render,screen,within,waitFor} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {PerformanceCompositionDialog} from './PerformanceCompositionDialog';
import {PerformanceArrangementDialog} from './PerformanceArrangementDialog';
import {compositionFixture} from './performance-composition.fixture';
import {performanceFixture} from './performance-arrangement.fixture';
import {createStudioSessionFromCanonical,reduceStudioSession} from './studio-session';
import {performanceApplication,performanceContext,type PerformanceArrangement} from './performance-arrangement';
import {readPerformanceCompositionPresets} from './performance-composition';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({previewLabel}:{previewLabel:string})=><aside>{previewLabel}</aside>}));
function setup(){
 const initial=performanceFixture(),a=compositionFixture().a,scene=createStudioSessionFromCanonical(initial).project.scenes[0]!,apply=vi.fn(),close=vi.fn(),dirty=vi.fn();let p=initial;
 function Host(){const [project,setProject]=useState(initial);p=project;return <PerformanceCompositionDialog project={project} statements={scene.statements} lineId='line' sceneId={scene.id} arrangement={a} activeId='source' selection={['first','second']} reader={null} onApply={apply} onProjectChange={setProject} onDirtyChange={dirty} onClose={close}/>;}
 render(<Host/>);const child=within(screen.getByRole('dialog',{name:'多来源效果组合'}));return {child,apply,close,dirty,project:()=>p,a};
}
it('combines sources with target exceptions, keeps exceptions independent, previews muted and adopts the entire final result once',()=>{
 const {child,apply,a}=setup();fireEvent.click(child.getByRole('button',{name:'取用内容'}));fireEvent.change(child.getByLabelText('组合层名称'),{target:{value:'共同构图'}});
 fireEvent.click(child.getByRole('button',{name:'目标与例外'}));fireEvent.change(child.getByLabelText('组合目标策略：second'),{target:{value:'custom'}});fireEvent.change(child.getByLabelText('组合例外来源动作'),{target:{value:'alternate'}});
 fireEvent.click(child.getByRole('button',{name:'取用内容'}));fireEvent.change(child.getByLabelText('组合共同倍率与旋转'),{target:{value:'clear'}});fireEvent.click(child.getByRole('button',{name:'目标与例外'}));expect(child.getByLabelText('组合例外倍率与旋转')).toHaveValue('replace');
 fireEvent.click(child.getByRole('button',{name:'取用内容'}));fireEvent.change(child.getByLabelText('组合共同倍率与旋转'),{target:{value:'replace'}});
 fireEvent.click(child.getByRole('button',{name:'效果层 · 1'}));fireEvent.click(child.getByRole('button',{name:'＋ 添加另一个来源效果层'}));fireEvent.change(child.getByLabelText('组合层名称'),{target:{value:'慢速节奏'}});fireEvent.change(child.getByLabelText('组合来源动作'),{target:{value:'alternate'}});fireEvent.change(child.getByLabelText('组合共同倍率与旋转'),{target:{value:'keep'}});fireEvent.change(child.getByLabelText('组合共同运镜用时与缓动'),{target:{value:'replace'}});
 fireEvent.click(child.getByRole('button',{name:'目标与例外'}));fireEvent.change(child.getByLabelText('组合目标策略：second'),{target:{value:'skip'}});
 expect(child.getByLabelText('效果组合变化摘要')).toHaveTextContent('2个动作将改变');fireEvent.click(child.getByRole('button',{name:'最终变化'}));expect(child.getByText('查看最终变化与层间覆盖 · 0项覆盖',{selector:'h3'})).toBeInTheDocument();expect(child.getByText('1.5',{selector:'ins'})).toBeInTheDocument();expect(apply).not.toHaveBeenCalled();fireEvent.click(child.getByRole('button',{name:'静音试看组合结果'}));expect(child.getByText('多来源组合候选 · 静音')).toBeInTheDocument();
 fireEvent.click(child.getByRole('button',{name:'采用整个组合到本段草稿'}));expect(apply).toHaveBeenCalledOnce();const result=apply.mock.calls[0]![0] as PerformanceArrangement;
 expect(result.cues[2]).toMatchObject({id:'first',at:2200,parameters:{zoom:'1.5',duration:'700ms',channel:'custom.owner'}});expect(result.cues[3]).toMatchObject({id:'second',at:3200,parameters:{zoom:'0.95',duration:'500ms'}});expect(a.cues[2]!.parameters.zoom).toBe('1.1');
});
it('saves the ordered composition without changing scripts, rejects missing reuse mappings and rebinds saved exceptions to different targets',()=>{
 const {child,project,apply}=setup();fireEvent.click(child.getByRole('button',{name:'目标与例外'}));fireEvent.change(child.getByLabelText('组合目标策略：second'),{target:{value:'custom'}});fireEvent.change(child.getByLabelText('组合例外来源动作'),{target:{value:'alternate'}});
 fireEvent.click(child.getByRole('button',{name:'保存复用'}));fireEvent.change(child.getByLabelText('效果组合方案名称'),{target:{value:'双镜不同构图'}});fireEvent.click(child.getByRole('button',{name:'保存或更新同名效果组合'}));expect(readPerformanceCompositionPresets(project())).toHaveLength(1);expect(project().scripts).toEqual(performanceFixture().scripts);expect(apply).not.toHaveBeenCalled();
 fireEvent.change(child.getByLabelText('选择效果组合方案'),{target:{value:'双镜不同构图'}});fireEvent.click(child.getByRole('button',{name:'载入组合并重新对应目标'}));expect(child.getByRole('status')).toHaveTextContent('对应同类型');
 fireEvent.change(child.getByLabelText('组合复用目标：target_1'),{target:{value:'second'}});fireEvent.change(child.getByLabelText('组合复用目标：target_2'),{target:{value:'first'}});fireEvent.click(child.getByRole('button',{name:'载入组合并重新对应目标'}));fireEvent.click(child.getByRole('button',{name:'目标与例外'}));expect(child.getByLabelText('组合目标策略：first')).toHaveValue('custom');expect(child.getByLabelText('组合目标策略：second')).toHaveValue('inherit');fireEvent.click(child.getByRole('button',{name:'采用整个组合到本段草稿'}));expect(apply.mock.calls[0]![0].cues[2].parameters.zoom).toBe('0.95');expect(apply.mock.calls[0]![0].cues[3].parameters.zoom).toBe('1.5');
});
it('can duplicate, disable, order and remove layers, and cancel without adopting a candidate',()=>{
 const {child,apply,close}=setup();fireEvent.click(child.getByRole('button',{name:'复制组合层：layer_1'}));expect(child.getByLabelText('当前组合效果层')).toHaveValue('layer_2');fireEvent.click(child.getByLabelText('启用组合层：layer_2'));fireEvent.click(child.getByRole('button',{name:'上移组合层：layer_2'}));expect(child.getByLabelText('效果组合变化摘要')).toHaveTextContent('1个启用层');fireEvent.click(child.getByRole('button',{name:'移除组合层：layer_2'}));expect(child.getByLabelText('当前组合效果层')).toHaveValue('layer_1');fireEvent.click(child.getByRole('button',{name:'撤销组合编辑'}));expect(child.getByLabelText('当前组合效果层').querySelectorAll('option')).toHaveLength(2);fireEvent.click(child.getByRole('button',{name:'重做组合编辑'}));expect(child.getByLabelText('当前组合效果层').querySelectorAll('option')).toHaveLength(1);fireEvent.click(child.getByRole('button',{name:/放弃组合并返回|返回整段编排/}));expect(close).toHaveBeenCalledOnce();expect(apply).not.toHaveBeenCalled();
});
it('upgrades the existing part candidate without losing choices and adopts the composition as one parent history and script operation',async()=>{
 const initial=performanceFixture(),base=createStudioSessionFromCanonical(initial),a=compositionFixture().a;let serial=0;
 const session=reduceStudioSession(base,{type:'p0-batch',commandId:'seed',operations:performanceApplication(base.project.scenes[0]!.statements,'line',base.project.scenes[0]!.id,a,p=>`${p}_${++serial}`)}),scene=session.project.scenes[0]!,cues=performanceContext(scene.statements,'line').arrangement.cues,source=cues.find(c=>c.at===0)!,target=cues.find(c=>c.at===2200)!,apply=vi.fn();
 render(<PerformanceArrangementDialog project={initial} statements={scene.statements} selectedId='line' sceneId={scene.id} reader={null} createId={p=>`${p}_${++serial}`} onApply={apply} onProjectChange={vi.fn()} onDirtyChange={vi.fn()} onClose={vi.fn()}/>);
 const outer=within(screen.getByRole('dialog',{name:'整段演出工作台'}));fireEvent.click(outer.getByRole('button',{name:`选择演出动作：${target.id}`}));fireEvent.click(outer.getByRole('button',{name:'局部效果套用'}));const part=within(screen.getByRole('dialog',{name:'局部效果批量套用'}));fireEvent.change(part.getByLabelText('局部套用来源动作'),{target:{value:source.id}});fireEvent.click(part.getByRole('button',{name:'组合多个来源与逐目标例外 →'}));
 const child=within(screen.getByRole('dialog',{name:'多来源效果组合'}));expect(child.getByLabelText('效果组合变化摘要')).toHaveTextContent('1个动作将改变');fireEvent.click(child.getByRole('button',{name:'采用整个组合到本段草稿'}));await waitFor(()=>expect(screen.queryByRole('dialog',{name:'多来源效果组合'})).not.toBeInTheDocument());expect(outer.getByLabelText('演出动作镜头缩放')).toHaveValue(1.5);
 fireEvent.click(outer.getByRole('button',{name:'撤销本段编辑'}));expect(outer.getByLabelText('演出动作镜头缩放')).toHaveValue(1.1);fireEvent.click(outer.getByRole('button',{name:'重做本段编辑'}));expect(outer.getByLabelText('演出动作镜头缩放')).toHaveValue(1.5);fireEvent.click(outer.getByRole('button',{name:'应用整段演出到当前文字前'}));expect(apply).toHaveBeenCalledOnce();const next=reduceStudioSession(session,{type:'p0-batch',commandId:'adopt',operations:apply.mock.calls[0]![0]});expect(reduceStudioSession(next,{type:'undo'}).project).toEqual(session.project);
});
