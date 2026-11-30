import {act,fireEvent,render,screen,within,waitFor} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebReadingLooks,readWebPlayerAppearance,webReadingLinePerformance,type CanonicalProject,type WebPlayerSkin} from '@world-studio/project-domain';
import {ReadingLineCustomizer} from './ReadingLineCustomizer';
import {ReadingLooksSettings} from './ReadingLooksSettings';
import {readingLineFixture,readingLineScope} from './reading-line-fixture';
import {captureReadingEnsemble} from './reading-ensemble';
import {useState} from 'react';
import {App} from './App';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({project,previewLabel}:{project:CanonicalProject;previewLabel:string})=><output data-testid='look-preview' aria-label={previewLabel}>{JSON.stringify(readWebPlayerAppearance(project)?.skin)}</output>}));
const ui=()=>within(screen.getByRole('dialog'));
const press=(name:string)=>fireEvent.click(ui().getByRole('button',{name}));
const change=(name:string,value:string)=>fireEvent.change(ui().getByLabelText(name),{target:{value}});
function setup(preset=false){const project=readingLineFixture(),skin=readWebPlayerAppearance(project)!.skin!,scope=readingLineScope(project),source=applyWebReadingLooks(skin,{text:{normal:{font:'serif',fontSize:30}},dialogue:{normal:{background:'#fff3df'}}}),lookPreset=captureReadingEnsemble(source,[],[],'readingensemble_look','纸笺字体',false,false,[],undefined,['text','dialogue']),initial=preset?{...skin,readingEnsemblePresets:[lookPreset]}:skin,apply=vi.fn();render(<ReadingLineCustomizer project={project} skin={initial} scope={scope} text='我想把这段故事，慢慢讲给你听。' reader={null} onApply={apply} onClose={vi.fn()}/>);return {skin,scope,apply};}
it('edits font, window, reveal and a scoped entrance in one muted draft, saves a combined preset and adopts without changing global objects',()=>{
 const {skin,scope,apply}=setup();press('字体与界面');change('搭配对象字体','serif');change('搭配对象字号','26');press('▤ 对白窗体');press('纸笺批注');press('正文节奏');change('逐字间隔 ms','75');press('共同入场');press('当前对象动作');change('阅读当前编排对象','dialogue');change('组件动效时长','650');
 press('保存与局部复用');fireEvent.click(ui().getByLabelText('取用入场'));fireEvent.click(ui().getByLabelText('共同搭配正文：逐字出现与节奏'));fireEvent.click(ui().getByLabelText('共同搭配外观：正文字体与外观'));fireEvent.click(ui().getByLabelText('共同搭配外观：对白窗体外观'));change('阅读共同演出搭配名称','纸笺慢读与入场');press('保存所选阅读对象为搭配');expect(apply).not.toHaveBeenCalled();expect(ui().getByTestId('look-preview')).toHaveAttribute('aria-label','阅读共同演出 · 静音预览');press('采用本句演出');
 const result=apply.mock.calls[0]![0] as WebPlayerSkin,value=webReadingLinePerformance(result,scope)!.value;
 expect(value.looks).toMatchObject({text:{normal:{font:'serif',fontSize:26}},dialogue:{normal:{background:'#fff3df'}}});expect(value.text?.reveal?.interval).toBe(75);expect(value.tracks?.find(t=>t.target==='dialogue')?.phases.entrance?.duration).toBe(650);expect(result.readingObjects).toEqual(skin.readingObjects);expect(result.readingEnsemblePresets?.at(-1)?.looks).toEqual(value.looks);
},20000);
it('reuses only selected font appearance from a saved combined preset and supports one local undo without replacing reveal or panel',()=>{
 const {skin,scope,apply}=setup(true);press('保存与局部复用');change('阅读共同演出搭配','readingensemble_look');fireEvent.click(ui().getByLabelText('取用阅读反馈'));fireEvent.click(ui().getByLabelText('共同搭配外观：正文字体与外观'));press('只取用勾选对象与阶段');press('字体与界面');expect(ui().getByLabelText('搭配对象字体')).toHaveValue('serif');press('撤销阅读共同演出');expect(ui().getByLabelText('搭配对象字体')).toHaveValue('inherit');press('重做阅读共同演出');press('采用本句演出');
 const value=webReadingLinePerformance(apply.mock.calls[0]![0],scope)!.value;expect(value.looks?.text?.normal?.fontSize).toBe(30);expect(value.looks?.dialogue).toBeUndefined();expect(value.text).toBeUndefined();expect((apply.mock.calls[0]![0] as WebPlayerSkin).readingObjects?.dialogue).toEqual(skin.readingObjects?.dialogue);
});
it('applies a late font upload to its original object while preserving intervening edits and the newly selected object',async()=>{
 const project=readingLineFixture(),base=readWebPlayerAppearance(project)!.skin!;let resolve!:(id:string)=>void,last=base;const upload=vi.fn(()=>new Promise<string>(yes=>{resolve=yes;}));
 function Host(){const [skin,setSkin]=useState(base);last=skin;return <ReadingLooksSettings project={project} skin={skin} base={base} onChange={setSkin} onImportFont={upload}/>;}
 render(<Host/>);fireEvent.change(screen.getByLabelText('搭配导入字体'),{target:{files:[new File(['font'],'letter.woff2')]}});fireEvent.change(screen.getByLabelText('搭配对象字号'),{target:{value:'28'}});fireEvent.click(screen.getByRole('button',{name:'✦ 姓名'}));fireEvent.change(screen.getByLabelText('搭配对象字体'),{target:{value:'serif'}});await act(async()=>resolve('custom_font'));
 expect(last.readingObjects?.text?.appearance?.normal).toMatchObject({font:'asset:custom_font',fontSize:28});expect(last.readingObjects?.name?.appearance?.normal?.font).toBe('serif');expect(upload).toHaveBeenCalledOnce();
});
it('opens reading customization from an unsaved performance, preserves that draft and its dirty state after adopting the line',async()=>{
 const project=readingLineFixture(),changed=vi.fn(),view=render(<App initialProject={project} onCanonicalProjectChange={changed} autosaveDebounceMs={60000}/>);
 fireEvent.click(view.container.querySelector('#statement-card-line_2')!);fireEvent.click(screen.getByRole('button',{name:'🎬 整段演出编排'}));const outer=within(screen.getByRole('dialog',{name:'整段演出工作台'}));fireEvent.click(outer.getByRole('button',{name:'＋ 🎥 镜头'}));fireEvent.change(outer.getByLabelText('演出动作镜头缩放'),{target:{value:'1.4'}});fireEvent.click(outer.getByRole('button',{name:'本句字体与阅读界面'}));const inner=within(screen.getByRole('dialog',{name:'阅读多对象共同演出'}));fireEvent.click(inner.getByRole('button',{name:'字体与界面'}));fireEvent.change(inner.getByLabelText('搭配对象字体'),{target:{value:'serif'}});fireEvent.click(inner.getByRole('button',{name:'采用本句演出'}));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'阅读多对象共同演出'})).not.toBeInTheDocument());expect(outer.getByLabelText('演出动作镜头缩放')).toHaveValue(1.4);expect(outer.getByRole('button',{name:'应用整段演出到当前文字前'})).toBeEnabled();expect(view.container.querySelector('.live-badge.is-buffered')).toBeInTheDocument();
 expect(webReadingLinePerformance(readWebPlayerAppearance(changed.mock.lastCall![0])?.skin,readingLineScope(project))?.value.looks?.text?.normal?.font).toBe('serif');fireEvent.click(outer.getByRole('button',{name:'放弃本段草稿'}));await waitFor(()=>expect(view.container.querySelector('.live-badge.is-buffered')).toBeNull());
},30000);
