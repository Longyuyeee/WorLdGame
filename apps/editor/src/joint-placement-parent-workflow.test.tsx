import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {readWebPlayerAppearance,type CanonicalProject} from '@world-studio/project-domain';
import {PerformanceArrangementDialog} from './PerformanceArrangementDialog';
import {placementFixture} from './joint-performance-placement.fixture';
import {prepareJointPerformancePlacement} from './joint-performance-placement';
import {withJointReading} from './joint-performance';
import {createStudioSessionFromCanonical} from './studio-session';
import {App} from './App';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({storyPreview,project}:any)=><output data-testid='parent-placement-preview'>{JSON.stringify(storyPreview??project)}</output>}));
vi.mock('./JointPerformanceTransferDialog',()=>({JointPerformanceTransferDialog:(props:any)=><section><button onClick={()=>{const f=placementFixture(),plan=prepareJointPerformancePlacement(f.file,f.mapping,props.project,props.skin,props.scope,f.variables,f.pages);props.onApply(props.project.manifest.title==='仅阅读组合'?{...plan.stage,cues:[],hold:0,restoreText:false,waitForEnd:false}:plan.stage,plan.skin,plan.variables);props.onClose();}}>采用模拟关联候选</button></section>}));
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
function place(){click('舞台与阅读共同编辑');click('⇄ 完整组合文件与跨作品复用');click('采用模拟关联候选');}
it('keeps variables in the common draft and local undo/redo until one final adoption',()=>{
 const f=placementFixture(),project=withJointReading(f.target,f.targetSkin),scene=createStudioSessionFromCanonical(project).project.scenes[0]!,apply=vi.fn(),update=vi.fn();render(<PerformanceArrangementDialog project={project} statements={scene.statements} selectedId='line' sceneId={scene.id} reader={null} createId={p=>p+'_placement'} onApply={apply} onProjectChange={update} onDirtyChange={vi.fn()} onClose={vi.fn()}/>);place();click('从头静音播放整段');expect(screen.getByTestId('parent-placement-preview')).toHaveTextContent('组合新开关');expect(update).not.toHaveBeenCalled();click('撤销本段编辑');click('从头静音播放整段');expect(screen.getByTestId('parent-placement-preview')).not.toHaveTextContent('组合新开关');click('重做本段编辑');click('应用舞台与阅读到本句');expect(apply).toHaveBeenCalledOnce();expect(apply.mock.calls[0]![2].variables.at(-1).name).toBe('组合新开关');expect(apply.mock.calls[0]![1].layout.pages.at(-1).name).toBe('我的月台手札');
},20000);
it('adopts a reading-only placement in the writing app and undoes/redoes new variables with its UI',async()=>{
 const f=placementFixture(),base=withJointReading(f.target,f.targetSkin),project={...base,manifest:{...base.manifest,title:'仅阅读组合'},scripts:{...base.scripts,[f.scope.sceneId]:{...base.scripts[f.scope.sceneId]!,statements:base.scripts[f.scope.sceneId]!.statements.filter(s=>s.kind!=='direction')}}},change=vi.fn(),view=render(<App initialProject={project} onCanonicalProjectChange={change} autosaveDebounceMs={60000}/>);fireEvent.click(view.container.querySelector('#statement-card-line')!);click('🎬 整段演出编排');place();click('应用舞台与阅读到本句');await waitFor(()=>expect(screen.queryByRole('dialog',{name:'整段演出工作台'})).toBeNull());const latest=()=>change.mock.lastCall![0] as CanonicalProject;expect(latest().variables.variables.at(-1)!.name).toBe('组合新开关');const history=within(screen.getByLabelText('本句演出历史'));fireEvent.click(history.getByRole('button',{name:'撤销本句演出'}));await waitFor(()=>expect(latest().variables).toEqual(project.variables));expect(readWebPlayerAppearance(latest())!.skin!.layout!.pages).toEqual(f.targetSkin.layout!.pages);fireEvent.click(history.getByRole('button',{name:'重做本句演出'}));await waitFor(()=>expect(latest().variables.variables.at(-1)!.name).toBe('组合新开关'));
},25000);
