import {pickLayoutObject} from './pick-layout-object.test-helper';
import {useEffect,useState} from 'react';
import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,defaultWebPageLayout,defaultWebPlayerLayout,loadProject,readWebPlayerAppearance,saveProject,type CanonicalProject,type WebNativeObjectDescriptor,type WebPlayerScreens} from '@world-studio/project-domain';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
import {NativeObjectBatchDialog} from './NativeObjectBatchDialog';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';
import {styleFixture} from './native-object-style.fixture';
import {captureNativeObjectStyle,saveNativeObjectStyle} from './native-object-styles';
import type {LayoutEditorBinding} from './PlayerLayoutCanvas';

const objects:readonly WebNativeObjectDescriptor[]=[{id:'slot_one',part:'card',label:'第一张卡片'},{id:'slot_one_title',part:'text',label:'第一张标题',parentId:'slot_one'},{id:'slot_one_button',part:'button',label:'第一个按钮',parentId:'slot_one'},{id:'slot_two',part:'card',label:'第二张卡片'},{id:'slot_two_title',part:'text',label:'第二张标题',parentId:'slot_two'}];
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({project,layoutEditor,onPreviewDevice,comparisonViewport,onViewportChange}:{project:CanonicalProject|null;layoutEditor?:LayoutEditorBinding;comparisonViewport?:{width:number;height:number};onViewportChange?:(size:{width:number;height:number})=>void;onPreviewDevice?:(device:"desktop"|"mobile")=>void})=>{useEffect(()=>{if(layoutEditor?.surface==='save')layoutEditor.onNativeObjects?.(objects);},[layoutEditor?.surface,layoutEditor?.onNativeObjects]);return <aside><output data-testid='batch-player-preview' data-width={comparisonViewport?.width} data-state={layoutEditor?.visualState}>{JSON.stringify(project?readWebPlayerAppearance(project)?.skin?.screens:null)}</output>{layoutEditor?.onNativeObjects&&!layoutEditor.nativeBatch&&<button type='button' onClick={()=>layoutEditor.onNativeObjects?.(objects)}>报告舞台原生对象</button>}{layoutEditor?.nativeBatch&&<button type='button' onClick={()=>layoutEditor.nativeBatch!.onToggle('slot_two')}>画面点选第二张卡片</button>}{onViewportChange&&<button type='button' onClick={()=>onViewportChange({width:864,height:500})}>模拟设置当前画幅</button>}{onPreviewDevice&&<button type='button' onClick={()=>onPreviewDevice('mobile')}>预览切换到手机</button>}</aside>;}}));
function fixture(){const f=readingLayoutDirectFixture(),appearance=readWebPlayerAppearance(f.project)!,screens=styleFixture(),source=captureNativeObjectStyle(screens,{surface:'save',part:'card',object:objects[0]},'native_style_1','暖色卡片'),saved=saveNativeObjectStyle(screens,source);return {screens:saved,project:applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens:saved,layout:{...defaultWebPlayerLayout(),save:{...defaultWebPageLayout('save'),enabled:true}}}})};}

it('selects two objects, previews relative edits with local history and phone/protection scopes, then adopts once into parent history and reopens the saved project',async()=>{
 const f=fixture();function Host(){const [project,setProject]=useState(f.project),[revision,setRevision]=useState(0);return <><PlayerAppearanceSettings key={revision} project={project} onChange={setProject} onDirtyChange={vi.fn()}/><output data-testid='batch-saved-project'>{JSON.stringify(readWebPlayerAppearance(project)?.skin?.screens)}</output><button type='button' onClick={()=>{setProject(loadProject(saveProject(project)));setRevision(value=>value+1);}}>保存并重开批量工程</button></>;}
 render(<Host/>);fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));pickLayoutObject('native_object:slot_one');fireEvent.click(screen.getByRole('button',{name:'批量编辑原生对象'}));const dialog=screen.getByRole('dialog',{name:'批量编辑原生对象'}),ui=within(dialog),candidate=()=>JSON.parse(ui.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens,saved=()=>JSON.parse(screen.getByTestId('batch-saved-project').textContent!) as WebPlayerScreens;
 fireEvent.click(ui.getByRole('button',{name:'画面点选第二张卡片'}));fireEvent.click(ui.getByRole('tab',{name:'② 尺寸与间距'}));fireEvent.change(ui.getByLabelText('批量内容间隔策略'),{target:{value:'offset'}});fireEvent.change(ui.getByLabelText('批量内容间隔数值'),{target:{value:'4'}});expect(candidate().objects!.save!.slot_one!.layout!.gap).toBe(20);expect(candidate().objects!.save!.slot_two!.layout!.gap).toBe(6);expect(saved()).toEqual(f.screens);expect(candidate().objectStyles).toEqual(f.screens.objectStyles);
 fireEvent.click(ui.getByRole('button',{name:'撤销本次参数'}));expect(candidate().objects!.save!.slot_one!.layout!.gap).toBe(16);fireEvent.click(ui.getByRole('button',{name:'重做本次参数'}));expect(candidate().objects!.save!.slot_one!.layout!.gap).toBe(20);fireEvent.click(ui.getByLabelText('保护已有独立字段'));expect(ui.getByRole('button',{name:'采用批量修改到外观草稿'})).toBeDisabled();fireEvent.click(ui.getByLabelText('保护已有独立字段'));
 fireEvent.change(ui.getByLabelText('批量修改设备'),{target:{value:'mobile'}});expect(candidate().objects!.save!.slot_one!.mobileLayout!.gap).toBe(14);expect(candidate().objects!.save!.slot_two!.mobileLayout!.gap).toBe(8);expect(candidate().objects!.save!.slot_one!.layout!.gap).toBe(16);fireEvent.change(ui.getByLabelText('批量修改设备'),{target:{value:'desktop'}});
 fireEvent.click(ui.getByRole('button',{name:'采用批量修改到外观草稿'}));expect(screen.queryByRole('dialog',{name:'批量编辑原生对象'})).toBeNull();let current=()=>JSON.parse(screen.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;expect(current().objects!.save!.slot_two!.layout!.gap).toBe(6);expect(saved()).toEqual(f.screens);fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));expect(current()).toEqual(f.screens);expect(screen.getByRole('button',{name:'撤销外观调整'})).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'重做外观调整'}));fireEvent.click(screen.getByRole('button',{name:'应用玩家外观'}));await waitFor(()=>expect(saved().objects!.save!.slot_one!.layout!.gap).toBe(20));
 fireEvent.click(screen.getByRole('button',{name:'保存并重开批量工程'}));fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));expect(current().objects!.save!.slot_two!.layout!.gap).toBe(6);expect(current().objects!.save!.slot_one!.mobileLayout!.gap).toBe(10);expect(current().objectStyles).toEqual(f.screens.objectStyles);
});

it('selects internal text separately, takes a named scheme only for compatible objects, rejects bad input and cancels without writing to the parent',()=>{
 const f=fixture(),apply=vi.fn(),closed=vi.fn();function Host(){const [open,setOpen]=useState(true);return open?<NativeObjectBatchDialog screens={f.screens} objects={objects} surface='save' initialId='slot_one' initialDevice='desktop' project={f.project} reader={null} onApply={apply} onClose={()=>{closed();setOpen(false);}}/>:null;}
 render(<Host/>);const ui=within(screen.getByRole('dialog',{name:'批量编辑原生对象'})),candidate=()=>JSON.parse(ui.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;fireEvent.click(ui.getByText('从当前对象选择内部内容'));fireEvent.click(ui.getByRole('button',{name:'只选内部文字'}));expect(ui.getByLabelText('批量选择原生对象：第一张标题')).toBeChecked();expect(ui.getByLabelText('批量选择原生对象：第一张卡片')).not.toBeChecked();expect(ui.getByLabelText('批量选择原生对象：第一个按钮')).not.toBeChecked();fireEvent.click(ui.getByRole('tab',{name:'③ 外观与状态'}));fireEvent.change(ui.getByLabelText('批量字号策略'),{target:{value:'set'}});fireEvent.change(ui.getByLabelText('批量字号数值'),{target:{value:'32'}});expect(candidate().objects!.save!.slot_one_title!.common!.normal!.fontSize).toBe(32);expect(candidate().objects!.save!.slot_one!.common).toEqual(f.screens.objects!.save!.slot_one!.common);
 fireEvent.click(ui.getByRole('button',{name:'重置本次参数'}));fireEvent.click(ui.getByRole('tab',{name:'① 选择对象'}));fireEvent.click(ui.getByRole('button',{name:'选择当前对象与内部内容'}));fireEvent.click(ui.getByLabelText('批量选择原生对象：第二张卡片'));fireEvent.click(ui.getByRole('tab',{name:'④ 命名方案'}));fireEvent.change(ui.getByLabelText('批量命名方案'),{target:{value:'native_style_1'}});fireEvent.change(ui.getByLabelText('批量方案取用内容'),{target:{value:'all'}});fireEvent.change(ui.getByLabelText('批量修改设备'),{target:{value:'both'}});expect(candidate().objects!.save!.slot_two!.layout!.width).toBe(78);expect(candidate().objects!.save!.slot_two!.mobileLayout!.width).toBe(88);expect(candidate().objects!.save!.slot_one_title).toBeUndefined();expect(candidate().objects!.save!.slot_one_button).toBeUndefined();
 fireEvent.click(ui.getByRole('tab',{name:'② 尺寸与间距'}));fireEvent.change(ui.getByLabelText('批量宽度策略'),{target:{value:'set'}});fireEvent.change(ui.getByLabelText('批量宽度数值'),{target:{value:'101'}});expect(ui.getByRole('alert')).toHaveTextContent('12—100');expect(ui.getByRole('button',{name:'采用批量修改到外观草稿'})).toBeDisabled();fireEvent.click(ui.getByRole('button',{name:'取消批量修改'}));expect(closed).toHaveBeenCalledTimes(1);expect(apply).not.toHaveBeenCalled();expect(f.screens.objects!.save!.slot_two!.layout!.width).toBe(60);
});

it('opens a compatible preset for the selected native object and applies only that target',()=>{
 const f=fixture();
 render(<PlayerAppearanceSettings project={f.project} onChange={vi.fn()} onDirtyChange={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
 pickLayoutObject('native_object:slot_two');
 fireEvent.click(screen.getByRole('button',{name:'图层取用原生预设：第二张卡片'}));
 const ui=within(screen.getByRole('dialog',{name:'为「第二张卡片」取用原生预设'}));
 expect(ui.queryByRole('tab',{name:'① 选择对象'})).toBeNull();
 expect(ui.queryByRole('tab',{name:'文字与图标'})).toBeNull();
 fireEvent.click(ui.getByRole('button',{name:'预览切换到手机'}));
 expect(ui.getByLabelText('批量修改设备')).toHaveValue('desktop');
 fireEvent.change(ui.getByLabelText('批量命名方案'),{target:{value:'native_style_1'}});
 fireEvent.change(ui.getByLabelText('批量方案取用内容'),{target:{value:'layout'}});
 fireEvent.click(ui.getByRole('button',{name:'采用预设到外观草稿'}));
 const candidate=JSON.parse(screen.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 expect(candidate.objects!.save!.slot_one).toEqual(f.screens.objects!.save!.slot_one);
 expect(candidate.objects!.save!.slot_two!.layout!.width).toBe(78);
 expect(candidate.objects!.save!.slot_two!.common).toEqual(f.screens.objects!.save!.slot_two!.common);
});

it('previews a named style across cards with individual field and whole-card exceptions',()=>{
 const f=fixture(),apply=vi.fn();
 const rows=[...objects,{id:'slot_three',part:'card',label:'第三张卡片'}] satisfies WebNativeObjectDescriptor[];
 render(<NativeObjectBatchDialog screens={f.screens} objects={rows} surface='save' initialIds={['slot_one','slot_two','slot_three']} presetSelection initialDevice='desktop' project={f.project} reader={null} onApply={apply} onClose={vi.fn()}/>);
 const ui=within(screen.getByRole('dialog',{name:'为选区取用原生预设'}));
 const candidate=()=>JSON.parse(ui.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 fireEvent.change(ui.getByLabelText('批量命名方案'),{target:{value:'native_style_1'}});
 fireEvent.change(ui.getByLabelText('批量方案取用内容'),{target:{value:'all'}});
 fireEvent.click(ui.getByRole('button',{name:'预览原生对象：第二张卡片'}));
 fireEvent.click(ui.getByLabelText('取用第二张卡片的共用 · 宽度'));
 expect(candidate().objects!.save!.slot_two!.layout).toMatchObject({width:60,gap:16});
 fireEvent.click(ui.getByRole('button',{name:'预览原生对象：第三张卡片'}));
 fireEvent.click(ui.getByLabelText('保留原生对象：第三张卡片'));
 expect(candidate().objects!.save!.slot_three).toBeUndefined();
 fireEvent.click(ui.getByRole('button',{name:'撤销本次参数'}));
 expect(candidate().objects!.save!.slot_three!.layout!.width).toBe(78);
 fireEvent.click(ui.getByRole('button',{name:'重做本次参数'}));
 fireEvent.change(ui.getByLabelText('批量比较画面'),{target:{value:'before'}});
 expect(candidate()).toEqual(f.screens);
 fireEvent.click(ui.getByRole('button',{name:'采用选区预设到外观草稿'}));
 expect(apply).toHaveBeenCalledTimes(1);
 expect(apply.mock.calls[0]?.[0].objects.save.slot_two.layout).toMatchObject({width:60,gap:16});
 expect(apply.mock.calls[0]?.[0].objects.save.slot_three).toBeUndefined();
});

it('uses a pinned group member across cards and keeps each card’s exceptions through replacement and source changes',()=>{
 const f=fixture(),apply=vi.fn();
 const source={kind:'group',id:'group_batch',memberKey:'member_card'} as const;
 const screens:WebPlayerScreens={...f.screens,pinnedObjectPresets:[source],objectGroups:[{
  id:source.id,name:'深色组合',surface:'save',members:[{key:source.memberKey,part:'card',label:'深色卡片',role:'卡片',
   common:{normal:{background:'#112233',radius:22}},recipe:{fields:['common.normal.background','common.normal.radius','mobileLayout.gap'],inherit:['mobileLayout.gap']}}],
 }]};
 const rows=[...objects,{id:'slot_three',part:'card',label:'第三张卡片'}] satisfies WebNativeObjectDescriptor[];
 render(<NativeObjectBatchDialog screens={screens} objects={rows} surface='save' initialIds={['slot_one','slot_two']} presetSelection
  initialDevice='desktop' project={f.project} reader={null} onApply={apply} onClose={vi.fn()}/>);
 const ui=within(screen.getByRole('dialog',{name:'为选区取用原生预设'}));
 const card=(id:string)=>(JSON.parse(ui.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens).objects!.save![id]!;
 const pin=()=>fireEvent.change(ui.getByLabelText('选区常用预设'),{target:{value:JSON.stringify([source.kind,source.id,source.memberKey])}});
 pin();
 expect(card('slot_two').common!.normal).toMatchObject({background:'#112233',radius:22});
 expect(card('slot_two').mobileLayout!.gap).toBeUndefined();
 fireEvent.click(ui.getByLabelText('保留原生对象：第一张卡片'));
 fireEvent.click(ui.getByRole('button',{name:'预览原生对象：第二张卡片'}));
 fireEvent.click(ui.getByLabelText('取用第二张卡片的共用 · 普通 · 背景颜色'));
 fireEvent.click(ui.getByText('调整选区',{exact:true}));
 fireEvent.change(ui.getByLabelText('替换当前预览对象'),{target:{value:'slot_three'}});
 expect(card('slot_two')).toEqual(f.screens.objects!.save!.slot_two);
 expect(card('slot_three').common!.normal!.radius).toBe(22);
 fireEvent.click(ui.getByRole('button',{name:'重新加入对象：第二张卡片'}));
 fireEvent.change(ui.getByLabelText('选区预设来源类型'),{target:{value:'style'}});
 fireEvent.change(ui.getByLabelText('批量命名方案'),{target:{value:'native_style_1'}});
 expect(ui.getByLabelText('取用第二张卡片的共用 · 普通 · 背景颜色')).not.toBeChecked();
 pin();
 expect(card('slot_one')).toEqual(f.screens.objects!.save!.slot_one);
 expect(card('slot_two').common!.normal).toMatchObject({background:'#ddeeff',radius:22});
 fireEvent.change(ui.getByLabelText('批量比较画面'),{target:{value:'before'}});
 expect(card('slot_two').common!.normal!.radius).toBe(9);
 fireEvent.click(ui.getByRole('button',{name:'采用选区预设到外观草稿'}));
 expect(apply).toHaveBeenCalledTimes(1);
 expect(apply.mock.calls[0]?.[0]).toMatchObject({objectGroups:screens.objectGroups,objects:{save:{
  slot_one:f.screens.objects!.save!.slot_one,slot_two:{common:{normal:{background:'#ddeeff',radius:22}}},
  slot_three:{common:{normal:{background:'#112233',radius:22}}},
 }}});
});

it('captures only chosen candidate fields, previews a variant, and saves library-only changes',()=>{
 const f=fixture(),apply=vi.fn(),saved=vi.fn();
 function Host(){
  const [screens,setScreens]=useState(f.screens),[revision,setRevision]=useState(0);
  return <NativeObjectBatchDialog key={revision} screens={screens} project={f.project} objects={objects} surface='save'
   initialId='slot_two' initialIds={['slot_one','slot_two']} presetSelection initialDevice='desktop' reader={null}
   onApply={apply} onClose={vi.fn()} onSaveRecipe={(next,name)=>{saved(next,name);setScreens(next);setRevision(value=>value+1);}}/>;
 }
 render(<Host/>);
 const ui=()=>within(screen.getByRole('dialog',{name:'为选区取用原生预设'}));
 const candidate=()=>JSON.parse(ui().getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 fireEvent.change(ui().getByLabelText('批量命名方案'),{target:{value:'native_style_1'}});
 fireEvent.click(ui().getByText('把候选改动保存为配方'));
 const capture=ui().getByLabelText('原生配方名称').closest('details')!;
 for(const input of within(capture).getAllByRole('checkbox'))if(input!==within(capture).getByRole('checkbox',{name:/共用 · 普通 · 背景颜色/}))fireEvent.click(input);
 fireEvent.change(ui().getByLabelText('原生配方名称'),{target:{value:'暖色配方'}});
 fireEvent.click(ui().getByRole('button',{name:'保存原生配方'}));
 const first=saved.mock.calls[0]![0] as WebPlayerScreens;
 expect(first.objects).toEqual(f.screens.objects);
 expect(first.objectStyles![1]).toMatchObject({name:'暖色配方',recipe:{fields:['common.normal.background']},common:{normal:{background:'#ffe4b3'}}});
 fireEvent.change(ui().getByLabelText('批量命名方案'),{target:{value:first.objectStyles![1]!.id}});
 expect(ui().getByLabelText('批量修改设备')).toHaveValue('both');
 expect(candidate().objects!.save!.slot_two!.layout).toEqual(f.screens.objects!.save!.slot_two!.layout);
 fireEvent.click(ui().getByRole('button',{name:'编辑配方或另存变体'}));
 fireEvent.change(ui().getByLabelText('配方共用 · 普通 · 背景颜色取值'),{target:{value:'#7155b6'}});
 expect(candidate().objects!.save!.slot_two!.common!.normal!.background).toBe('#7155b6');
 fireEvent.change(ui().getByLabelText('批量比较画面'),{target:{value:'before'}});
 expect(candidate().objects!.save!.slot_two!.common!.normal!.background).toBe('#ddeeff');
 fireEvent.click(ui().getByRole('button',{name:'另存原生配方变体'}));
 const second=saved.mock.calls[1]![0] as WebPlayerScreens;
 expect(second.objects).toEqual(f.screens.objects);
 expect(second.objectStyles!.slice(0,2)).toEqual(first.objectStyles);
 expect(second.objectStyles![2]).toMatchObject({name:'暖色配方 · 变体',common:{normal:{background:'#7155b6'}}});
 expect(apply).not.toHaveBeenCalled();
});

it('adopts one native object and continues with its named scheme and scope on the next compatible object',async()=>{
 const f=fixture(),appearance=readWebPlayerAppearance(f.project)!;
 const first=f.screens.objects!.save!.slot_one!;
 const screens={...f.screens,objects:{...f.screens.objects,save:{...f.screens.objects!.save,slot_one:{...first,layout:{...first.layout,width:70}}}}};
 const project=applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens}});
 render(<PlayerAppearanceSettings project={project} onChange={vi.fn()} onDirtyChange={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
 pickLayoutObject('native_object:slot_one');
 fireEvent.click(screen.getByRole('button',{name:'图层取用原生预设：第一张卡片'}));
 const firstDialog=within(screen.getByRole('dialog',{name:'为「第一张卡片」取用原生预设'}));
 fireEvent.change(firstDialog.getByLabelText('批量命名方案'),{target:{value:'native_style_1'}});
 fireEvent.change(firstDialog.getByLabelText('批量方案取用内容'),{target:{value:'layout'}});
 fireEvent.click(firstDialog.getByRole('button',{name:'采用并取用下一项'}));
 const next=within(screen.getByRole('dialog',{name:'为「第二张卡片」取用原生预设'}));
 expect(next.getByLabelText('批量命名方案')).toHaveValue('native_style_1');
 expect(next.getByLabelText('批量命名方案')).toHaveFocus();
 expect(next.getByLabelText('批量方案取用内容')).toHaveValue('layout');
 fireEvent.click(next.getByRole('button',{name:'取消取用原生预设'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'图层取用原生预设：第二张卡片'})).toHaveFocus());
 const adopted=JSON.parse(screen.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 expect(adopted.objects!.save!.slot_one!.layout!.width).toBe(78);
 expect(adopted.objects!.save!.slot_one!.common).toEqual(first.common);
 expect(adopted.objects!.save!.slot_two).toEqual(f.screens.objects!.save!.slot_two);
});

it('takes one compatible library member at a time and keeps consecutive adoptions separately undoable',()=>{
 const f=fixture(),appearance=readWebPlayerAppearance(f.project)!;
 const library:NonNullable<WebPlayerScreens['objectGroups']>=[{id:'native_group_test',name:'卡片间距组合',surface:'save',
  members:[{key:'member_1',label:'紧凑卡片',role:'紧凑',part:'card',layout:{gap:11}},
   {key:'member_2',label:'疏朗卡片',role:'疏朗',part:'card',layout:{gap:31}}]}];
 const screens={...f.screens,objectGroups:library};
 const project=applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens}}),onChange=vi.fn();
 render(<PlayerAppearanceSettings project={project} onChange={onChange} onDirtyChange={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
 fireEvent.click(screen.getByRole('button',{name:'报告舞台原生对象'}));
 pickLayoutObject('native_object:slot_one');
 fireEvent.click(screen.getByRole('button',{name:'图层取用原生预设：第一张卡片'}));
 fireEvent.click(screen.getByRole('button',{name:'取用工程库里的组合'}));
 const dialog=()=>screen.getByRole('dialog',{name:'从工程组合库取用'});
 const controls=()=>within(dialog());
 const candidate=()=>JSON.parse(controls().getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 expect(controls().getByLabelText('库内组合来源成员')).toHaveValue('');
 fireEvent.change(controls().getByLabelText('库内组合来源成员'),{target:{value:'member_2'}});
 fireEvent.change(controls().getByLabelText('库内组合取用内容'),{target:{value:'layout'}});
 expect(candidate().objects!.save!.slot_one!.layout!.gap).toBe(31);
 expect(candidate().objects!.save!.slot_two).toEqual(screens.objects!.save!.slot_two);
 fireEvent.click(controls().getByRole('button',{name:'采用并继续下一项'}));
 expect(controls().getByRole('heading')).toHaveTextContent('第二张卡片');
 expect(controls().getByLabelText('来源工程组合')).toHaveValue('native_group_test');
 expect(controls().getByLabelText('库内组合来源成员')).toHaveValue('member_2');
 expect(controls().getByLabelText('库内组合取用内容')).toHaveValue('layout');
 fireEvent.change(controls().getByLabelText('库内组合比较画面'),{target:{value:'before'}});
 expect(candidate().objects!.save!.slot_one!.layout!.gap).toBe(31);
 expect(candidate().objects!.save!.slot_two!.layout!.gap).toBe(2);
 fireEvent.click(controls().getByRole('button',{name:'采用到外观草稿'}));
 expect(screen.queryByRole('dialog',{name:/为「.*」取用原生预设/})).toBeNull();
 const draft=()=>JSON.parse(screen.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 expect(draft().objects!.save!.slot_two!.layout!.gap).toBe(31);
 expect(screen.getByText(/已采用「存读档 · 第二张卡片」/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));
 expect(draft().objects!.save!.slot_one!.layout!.gap).toBe(31);
 expect(draft().objects!.save!.slot_two).toEqual(screens.objects!.save!.slot_two);
 expect(screen.getByText(/已撤销「存读档 · 第二张卡片」/)).toBeInTheDocument();
 const feedback=within(screen.getByLabelText('对象外观反馈'));
 fireEvent.click(feedback.getByText(/查看参数/));
 expect(feedback.getByText(/共用 · .*间隔/)).toBeVisible();
 pickLayoutObject('native_object:slot_one');
 fireEvent.click(feedback.getByRole('button',{name:'定位对象'}));
 expect(screen.getByRole('button',{name:'图层取用原生预设：第二张卡片'})).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'重做外观调整'}));
 expect(screen.getByText(/已重做「存读档 · 第二张卡片」/)).toBeInTheDocument();
 expect(draft().objects!.save!.slot_two!.layout!.gap).toBe(31);
 expect(draft().objectGroups).toEqual(library);
 expect(onChange).not.toHaveBeenCalled();
});

it('opens both library candidates from a layer, keeps per-side exceptions, and adopts only the chosen candidate',()=>{
 const f=fixture(),appearance=readWebPlayerAppearance(f.project)!;
 const groups:NonNullable<WebPlayerScreens['objectGroups']>=[17,29].map((radius,index)=>({
  id:'native_compare_'+index,name:'候选组合 '+index,surface:'save',
  members:[{key:'member_1',label:'第二张卡片',role:'第二张卡片',part:'card',
   common:{normal:{radius,background:index?'#445566':'#663344'}},recipe:{fields:['common.normal.radius','common.normal.background']}}],
 }));
 const saved={...f.screens,objectGroups:groups},onChange=vi.fn();
 render(<PlayerAppearanceSettings project={applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens:saved}})}
  onChange={onChange} onDirtyChange={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
 pickLayoutObject('native_object:slot_two');
 fireEvent.click(screen.getByRole('button',{name:'图层对照原生预设：第二张卡片'}));
 const ui=within(screen.getByRole('dialog',{name:'从工程组合库取用'}));
 const pane=(side:'A'|'B')=>within(ui.getByRole('region',{name:'原生组合候选 '+side})).getByTestId('batch-player-preview');
 const appearanceFor=(side:'A'|'B')=>(JSON.parse(pane(side).textContent!) as WebPlayerScreens).objects!.save!.slot_two!.common!.normal;
 expect(appearanceFor('A')).toMatchObject({radius:17,background:'#663344'});
 expect(appearanceFor('B')).toMatchObject({radius:29,background:'#445566'});
 fireEvent.click(ui.getByRole('button',{name:'设置 B'}));
 fireEvent.click(ui.getByText('本次取用字段 · 2/2'));
 fireEvent.click(ui.getByLabelText('取用「第二张卡片」的共用 · 普通 · 背景颜色'));
 expect(appearanceFor('A')).toMatchObject({radius:17,background:'#663344'});
 expect(appearanceFor('B')).toMatchObject({radius:29,background:'#ddeeff'});
 fireEvent.change(ui.getByLabelText('原生对照设备'),{target:{value:'mobile'}});
 fireEvent.change(ui.getByLabelText('原生对照外观状态'),{target:{value:'hover'}});
 expect(pane('A')).toHaveAttribute('data-width','390');expect(pane('B')).toHaveAttribute('data-width','390');
 expect(pane('A')).toHaveAttribute('data-state','hover');expect(pane('B')).toHaveAttribute('data-state','hover');
 fireEvent.click(ui.getByRole('button',{name:'显示两侧原画面'}));
 expect(appearanceFor('A')).toEqual(appearanceFor('B'));
 expect(appearanceFor('A')).toEqual(saved.objects!.save!.slot_two!.common!.normal);
 fireEvent.click(ui.getByRole('button',{name:'显示两侧原画面'}));
 fireEvent.click(ui.getByRole('button',{name:'采用 B'}));
 const draft=()=>JSON.parse(screen.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 expect(draft().objects!.save!.slot_two!.common!.normal).toMatchObject({radius:29,background:'#ddeeff'});
 expect(draft().objects!.save!.slot_one).toEqual(saved.objects!.save!.slot_one);
 expect(draft().objectGroups).toEqual(groups);
 fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));
 expect(draft()).toEqual(saved);
 expect(onChange).not.toHaveBeenCalled();
});

it('carries the named recipe and viewport into mixed comparison, then saves and reuses only the chosen delta',()=>{
 const f=fixture(),appearance=readWebPlayerAppearance(f.project)!;
 const saved:WebPlayerScreens={...f.screens,objectStyles:[
  {id:'native_style_1',name:'只调卡片',part:'card',common:{normal:{radius:26,background:'#223344'}},
   recipe:{fields:['common.normal.radius','common.normal.background']}},
 ],objectGroups:[{id:'native_group_a',name:'另一种卡片',surface:'save',members:[
  {key:'card',part:'card',label:'第二张卡片',role:'第二张卡片',common:{normal:{radius:34}},recipe:{fields:['common.normal.radius']}},
 ]}]};
 const onChange=vi.fn();
 render(<PlayerAppearanceSettings project={applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens:saved}})}
  onChange={onChange} onDirtyChange={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
 pickLayoutObject('native_object:slot_two');
 fireEvent.click(screen.getByRole('button',{name:'图层取用原生预设：第二张卡片'}));
 const batch=within(screen.getByRole('dialog',{name:'为「第二张卡片」取用原生预设'}));
 fireEvent.change(batch.getByLabelText('批量命名方案'),{target:{value:'native_style_1'}});
 fireEvent.click(batch.getByRole('button',{name:'模拟设置当前画幅'}));
 fireEvent.click(batch.getByRole('button',{name:'带当前命名方案去对照'}));
 const ui=within(screen.getByRole('dialog',{name:'从工程组合库取用'}));
 const pane=(side:'A'|'B')=>within(ui.getByRole('region',{name:'原生组合候选 '+side})).getByTestId('batch-player-preview');
 const candidate=(side:'A'|'B')=>JSON.parse(pane(side).textContent!) as WebPlayerScreens;
 expect(ui.getByLabelText('原生预设来源类型')).toHaveValue('style');
 expect(ui.getByLabelText('来源命名方案')).toHaveValue('native_style_1');
 expect(pane('A')).toHaveAttribute('data-width','864');expect(pane('B')).toHaveAttribute('data-width','864');
 expect(candidate('B').objects!.save!.slot_two!.common!.normal!.radius).toBe(34);
 fireEvent.click(ui.getByText('本次取用字段 · 2/2'));
 fireEvent.click(ui.getByLabelText('取用「只调卡片」的共用 · 普通 · 背景颜色'));
 fireEvent.click(ui.getByText('把候选 A 另存为配方'));
 fireEvent.change(ui.getByLabelText('原生配方名称'),{target:{value:'圆角变体'}});
 fireEvent.click(ui.getByRole('button',{name:'保存原生配方'}));
 expect(ui.getByLabelText('来源命名方案')).toHaveValue('native_style_2');
 expect(pane('A')).toHaveAttribute('data-width','864');expect(pane('B')).toHaveAttribute('data-width','864');
 fireEvent.click(ui.getByRole('button',{name:'显示两侧原画面'}));
 expect(candidate('A').objects).toEqual(saved.objects);
 expect(candidate('A').objectStyles![1]).toMatchObject({name:'圆角变体',recipe:{fields:['common.normal.radius']}});
 fireEvent.click(ui.getByRole('button',{name:'显示两侧原画面'}));
 fireEvent.click(ui.getByRole('button',{name:'采用 A'}));
 const draft=()=>JSON.parse(screen.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 expect(draft().objects!.save!.slot_two!.common!.normal).toMatchObject({radius:26,background:'#ddeeff'});
 fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));
 expect(draft().objects).toEqual(saved.objects);
 expect(draft().objectStyles).toHaveLength(2);
 fireEvent.click(screen.getByRole('button',{name:'图层对照原生预设：第二张卡片'}));
 expect(screen.getByRole('button',{name:'最近采用 · 圆角变体'})).toBeVisible();
 expect(screen.getByLabelText('来源命名方案')).toHaveValue('native_style_2');
 expect(onChange).not.toHaveBeenCalled();
});

it('pins both source kinds in the project, reopens them, and keeps edited candidates separate from the page',async()=>{
 const f=fixture(),appearance=readWebPlayerAppearance(f.project)!;
 const saved:WebPlayerScreens={...f.screens,objectStyles:[
  {id:'native_style_1',name:'常用圆角',part:'card',common:{normal:{radius:26}},recipe:{fields:['common.normal.radius']}},
 ],objectGroups:[{id:'native_group_a',name:'卡片组合',surface:'save',members:[
  {key:'card',part:'card',label:'第二张卡片',role:'第二张卡片',common:{normal:{radius:34}},recipe:{fields:['common.normal.radius']}},
 ]}]};
 function Host(){
  const [project,setProject]=useState(applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens:saved}}));
  const [generation,setGeneration]=useState(0);
  return <><PlayerAppearanceSettings key={generation} project={project} onChange={setProject} onDirtyChange={vi.fn()}/>
   <output data-testid='persisted-native-pins'>{JSON.stringify(readWebPlayerAppearance(project)?.skin?.screens?.pinnedObjectPresets??[])}</output>
   <button type='button' onClick={()=>{setProject(loadProject(saveProject(project)));setGeneration(value=>value+1);}}>重开常用预设工程</button></>;
 }
 render(<Host/>);
 const openShelf=()=>{
  fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
  pickLayoutObject('native_object:slot_two');
  fireEvent.click(within(screen.getByRole('navigation',{name:'原生对象属性任务'})).getByRole('button',{name:'保存与复用'}));
  return within(screen.getByRole('region',{name:'当前对象常用预设'}));
 };
 const shelf=openShelf(),dialog=()=>within(screen.getByRole('dialog',{name:'从工程组合库取用'}));
 fireEvent.click(shelf.getByRole('button',{name:'打开工程预设'}));
 fireEvent.click(dialog().getByRole('button',{name:'固定到常用'}));
 fireEvent.change(dialog().getByLabelText('原生预设来源类型'),{target:{value:'style'}});
 fireEvent.click(dialog().getByRole('button',{name:'固定到常用'}));
 fireEvent.click(dialog().getByRole('button',{name:'取消工程组合取用'}));
 expect(JSON.parse(screen.getByTestId('batch-player-preview').textContent!).objects).toEqual(saved.objects);
 fireEvent.click(screen.getByRole('button',{name:'应用玩家外观'}));
 await waitFor(()=>expect(JSON.parse(screen.getByTestId('persisted-native-pins').textContent!)).toHaveLength(2));
 fireEvent.click(screen.getByRole('button',{name:'重开常用预设工程'}));
 const reopened=openShelf();
 expect(reopened.getByRole('button',{name:'预览取用常用预设：卡片组合 · 第二张卡片'})).toBeVisible();
 fireEvent.click(reopened.getByRole('button',{name:'编辑常用配方：常用圆角'}));
 fireEvent.change(dialog().getByLabelText('配方共用 · 普通 · 圆角取值'),{target:{value:'31'}});
 fireEvent.change(dialog().getByLabelText('库内组合试看外观状态'),{target:{value:'hover'}});
 fireEvent.click(dialog().getByRole('button',{name:'模拟设置当前画幅'}));
 fireEvent.click(dialog().getByRole('button',{name:'对照另一套预设'}));
 const pane=within(dialog().getByRole('region',{name:'原生组合候选 A'})).getByTestId('batch-player-preview');
 expect(pane).toHaveAttribute('data-width','864');expect(pane).toHaveAttribute('data-state','hover');
 expect(JSON.parse(pane.textContent!).objects.save.slot_two.common.normal.radius).toBe(31);
 expect(dialog().queryByRole('button',{name:'采用 A'})).toBeNull();
 expect(dialog().getByRole('button',{name:'更新原生配方'}).closest('footer')).not.toBeNull();
 fireEvent.click(dialog().getByRole('button',{name:'更新原生配方'}));
 expect(dialog().getByRole('button',{name:'取消固定'})).toBeVisible();
 fireEvent.click(dialog().getByRole('button',{name:'采用 A'}));
 fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));
 const current=JSON.parse(screen.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 expect(current.objects).toEqual(saved.objects);
 expect(current.objectStyles![0]!.common!.normal!.radius).toBe(31);
 expect(current.pinnedObjectPresets).toHaveLength(2);
});

it('edits a pinned member on the target, returns to the take with its exclusions, and saves a separately undoable copy',()=>{
 const f=fixture(),appearance=readWebPlayerAppearance(f.project)!;
 const screens:WebPlayerScreens={...f.screens,objectGroups:[{id:'group_cards',name:'常用卡片组合',surface:'save',members:[
  {key:'card',part:'card',label:'暖灯卡片',role:'卡片',common:{normal:{radius:30,background:'#713823'}},recipe:{fields:['common.normal.radius','common.normal.background']}},
  {key:'title',part:'text',label:'标题',role:'标题',common:{normal:{fontSize:25}}},
 ]}],pinnedObjectPresets:[{kind:'group',id:'group_cards',memberKey:'card'}]};
 render(<PlayerAppearanceSettings project={applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens}})} onChange={vi.fn()} onDirtyChange={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
 pickLayoutObject('native_object:slot_two');
 fireEvent.click(within(screen.getByRole('navigation',{name:'原生对象属性任务'})).getByRole('button',{name:'保存与复用'}));
 fireEvent.click(screen.getByRole('button',{name:'编辑常用组合成员：常用卡片组合 · 暖灯卡片'}));
 const ui=within(screen.getByRole('dialog',{name:'从工程组合库取用'}));
 const read=(scope:typeof ui)=>JSON.parse(scope.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 fireEvent.change(ui.getByLabelText('部件圆角'),{target:{value:'37'}});
 expect(read(ui).objects!.save!.slot_two!.common!.normal!.radius).toBe(37);
 expect(ui.queryByRole('button',{name:'采用到外观草稿'})).toBeNull();
 fireEvent.click(ui.getByRole('button',{name:'保存成员修改到组合'}));
 expect(ui.getByLabelText('库内组合来源成员')).toHaveValue('card');
 const background='取用「暖灯卡片」的共用 · 普通 · 背景颜色';
 fireEvent.click(ui.getByLabelText(background));
 fireEvent.click(ui.getByRole('button',{name:'编辑这个组合成员'}));
 fireEvent.change(ui.getByLabelText('部件圆角'),{target:{value:'42'}});
 fireEvent.click(ui.getByRole('button',{name:'另存成员修改为新组合'}));
 fireEvent.change(ui.getByLabelText('新组合名称'),{target:{value:'圆润变体'}});
 fireEvent.click(ui.getByRole('button',{name:'确认另存组合'}));
 expect(ui.getByLabelText('来源工程组合')).toHaveValue('native_group_1');
 expect(ui.getByLabelText(background)).not.toBeChecked();
 expect(read(ui).objects!.save!.slot_two!.common!.normal).toMatchObject({radius:42,background:'#ddeeff'});
 fireEvent.click(ui.getByRole('button',{name:'采用到外观草稿'}));
 fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));
 const current=read(screen);
 expect(current.objects).toEqual(screens.objects);
 expect(current.pinnedObjectPresets).toEqual(screens.pinnedObjectPresets);
 expect(current.objectGroups?.map(row=>row.members[0]?.common?.normal?.radius)).toEqual([37,42]);
 expect(current.objectGroups?.map(row=>row.members[1])).toEqual([screens.objectGroups![0]!.members[1],screens.objectGroups![0]!.members[1]]);
});

it('shares the selected object and viewport in A/B while preserving independent field choices and adoption',()=>{
 const f=fixture(),apply=vi.fn();
 const screens:WebPlayerScreens={...f.screens,objectStyles:[
  {id:'style_a',name:'暖灯配方',part:'card',common:{normal:{radius:23,background:'#713823'}},recipe:{fields:['common.normal.radius','common.normal.background']}},
 ],objectGroups:[{id:'group_cards',name:'紫藤组合',surface:'save',members:[
  {key:'card',part:'card',label:'紫藤卡片',role:'卡片',common:{normal:{radius:36,background:'#503466'}},recipe:{fields:['common.normal.radius','common.normal.background']}},
 ]}]};
 render(<NativeObjectBatchDialog screens={screens} objects={objects} surface='save' initialIds={['slot_one','slot_two']}
  presetSelection initialDevice='desktop' project={f.project} reader={null} onApply={apply} onClose={vi.fn()}/>);
 const ui=within(screen.getByRole('dialog',{name:'为选区取用原生预设'}));
 fireEvent.change(ui.getByLabelText('批量命名方案'),{target:{value:'style_a'}});
 fireEvent.click(ui.getByRole('button',{name:'预览原生对象：第二张卡片'}));
 fireEvent.click(ui.getByLabelText('取用第二张卡片的共用 · 普通 · 背景颜色'));
 fireEvent.click(ui.getByRole('button',{name:'模拟设置当前画幅'}));
 fireEvent.click(ui.getByRole('button',{name:'对照另一套选区预设'}));
 const preview=(side:string)=>within(ui.getByRole('region',{name:'原生组合候选 '+side})).getByTestId('batch-player-preview');
 const card=(side:string)=>JSON.parse(preview(side).textContent!).objects.save.slot_two.common.normal;
 fireEvent.click(ui.getByRole('button',{name:'设置 B'}));
 expect(ui.getByLabelText('取用第二张卡片的共用 · 普通 · 背景颜色')).toBeChecked();
 fireEvent.click(ui.getByLabelText('取用第二张卡片的共用 · 普通 · 圆角'));
 expect(preview('A')).toHaveAttribute('data-width','864');
 expect(preview('B')).toHaveAttribute('data-width','864');
 expect(card('A')).toMatchObject({radius:23,background:'#ddeeff'});
 expect(card('B')).toMatchObject({radius:9,background:'#503466'});
 fireEvent.click(ui.getByRole('button',{name:'撤销本次参数'}));
 expect(card('B').radius).toBe(36);
 expect(card('A').background).toBe('#ddeeff');
 fireEvent.click(ui.getByRole('button',{name:'重做本次参数'}));
 fireEvent.click(ui.getByRole('button',{name:'显示两侧原画面'}));
 expect(card('A')).toMatchObject({radius:9,background:'#ddeeff'});
 expect(card('B')).toEqual(card('A'));
 fireEvent.click(ui.getByRole('button',{name:'采用选区候选 B'}));
 expect(apply).toHaveBeenCalledOnce();
 expect(apply.mock.calls[0]?.[0].objects.save.slot_two.common.normal).toMatchObject({radius:9,background:'#503466'});
});

it('saves a selection recipe without adopting, reopens the project, then maps and partially takes it on another page',async()=>{
 const f=fixture(),appearance=readWebPlayerAppearance(f.project)!;
 const screens:WebPlayerScreens={...f.screens,objectStyles:[{
  id:'selection_style',name:'暖灯配方',part:'card',common:{normal:{radius:28,background:'#713823'}},
  recipe:{fields:['common.normal.radius','common.normal.background','mobileLayout.gap']},
 }],objects:{...f.screens.objects,additional:{
  category_gallery:{part:'card',label:'CG 画廊分类卡片',common:{normal:{radius:5,background:'#233344'}},mobileLayout:{gap:17}},
  category_music:{part:'card',label:'音乐室分类卡片',common:{normal:{radius:6,background:'#445566'}}},
 }}};
 function Host(){
  const [project,setProject]=useState(applyWebPlayerAppearance(f.project,{...appearance,skin:{...appearance.skin!,screens,
   layout:{...appearance.skin!.layout!,additional:{...defaultWebPageLayout('additional'),enabled:true}}}}));
  const [generation,setGeneration]=useState(0);
  return <><PlayerAppearanceSettings key={generation} project={project} onChange={setProject} onDirtyChange={vi.fn()}/>
   <output data-testid='persisted-selection-group'>{JSON.stringify(readWebPlayerAppearance(project)?.skin?.screens?.objectGroups??[])}</output>
   <button type='button' onClick={()=>{setProject(loadProject(saveProject(project)));setGeneration(value=>value+1);}}>重开选区配方工程</button></>;
 }
 render(<Host/>);
 fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
 pickLayoutObject('native_object:slot_one');
 fireEvent.click(screen.getByRole('button',{name:'从图层多选取用预设'}));
 const batch=()=>within(screen.getByRole('dialog',{name:'为选区取用原生预设'}));
 fireEvent.click(batch().getByLabelText('批量选择原生对象：第二张卡片'));
 fireEvent.click(batch().getByRole('tab',{name:'取用预设'}));
 fireEvent.change(batch().getByLabelText('批量命名方案'),{target:{value:'selection_style'}});
 fireEvent.click(batch().getByRole('button',{name:'预览原生对象：第二张卡片'}));
 fireEvent.click(batch().getByLabelText('取用第二张卡片的共用 · 普通 · 背景颜色'));
 fireEvent.click(batch().getByRole('button',{name:'保存选区为配方'}));
 const capture=within(screen.getByRole('dialog',{name:'保存选区配方'}));
 fireEvent.change(capture.getByLabelText('选区配方名称'),{target:{value:'双卡片取用'}});
 fireEvent.change(capture.getByLabelText('配方对象角色：第一张卡片'),{target:{value:'主卡'}});
 fireEvent.change(capture.getByLabelText('配方对象角色：第二张卡片'),{target:{value:'次卡'}});
 fireEvent.click(capture.getByLabelText('保存第二张卡片的手机 · 内容间隔'));
 fireEvent.click(capture.getByRole('button',{name:'保存选区配方'}));
 expect(screen.queryByRole('dialog',{name:'保存选区配方'})).toBeNull();
 expect(batch().getByText(/「双卡片取用」已保存/)).toBeVisible();
 fireEvent.click(batch().getByRole('button',{name:'取消选区预设'}));
 const read=()=>JSON.parse(screen.getByTestId('batch-player-preview').textContent!) as WebPlayerScreens;
 expect(read().objects).toEqual(screens.objects);
 const saved=read().objectGroups![0]!;
 expect(saved.members[0]).toMatchObject({role:'主卡',recipe:{inherit:['mobileLayout.gap']}});
 expect(saved.members[1]).toMatchObject({role:'次卡',recipe:{fields:['common.normal.radius']}});
 fireEvent.click(screen.getByRole('button',{name:'应用玩家外观'}));
 await waitFor(()=>expect(JSON.parse(screen.getByTestId('persisted-selection-group').textContent!)).toHaveLength(1));
 fireEvent.click(screen.getByRole('button',{name:'重开选区配方工程'}));
 fireEvent.click(screen.getByRole('button',{name:/05.*其他页面/}));
 fireEvent.change(screen.getByLabelText('正在编辑的界面'),{target:{value:'additional'}});
 pickLayoutObject('native_object:category_gallery');
 fireEvent.click(screen.getByRole('button',{name:'从图层多选取用预设'}));
 fireEvent.click(batch().getByLabelText('批量选择原生对象：音乐室分类卡片'));
 fireEvent.click(batch().getByRole('tab',{name:'取用预设'}));
 fireEvent.change(batch().getByLabelText('工程选区配方'),{target:{value:saved.id}});
 fireEvent.click(batch().getByRole('button',{name:'为当前选区对应与取用'}));
 const take=within(screen.getByRole('dialog',{name:'内部对象组合库'}));
 fireEvent.change(take.getByLabelText('组合成员对应：第一张卡片'),{target:{value:'category_gallery'}});
 expect(JSON.parse(take.getByTestId('batch-player-preview').textContent!).objects.additional.category_gallery.common.normal.radius).toBe(28);
 expect(take.getByRole('button',{name:'采用组合取用到外观草稿'})).toBeDisabled();
 fireEvent.click(take.getByLabelText('取用组合成员：第二张卡片'));
 fireEvent.click(take.getByRole('button',{name:'采用组合取用到外观草稿'}));
 expect(read().objects!.additional!.category_gallery).toMatchObject({common:{normal:{radius:28,background:'#713823'}}});
 expect(read().objects!.additional!.category_gallery!.mobileLayout).toBeUndefined();
 expect(read().objects!.additional!.category_music).toEqual(screens.objects!.additional!.category_music);
 fireEvent.click(screen.getByRole('button',{name:'撤销外观调整'}));
 expect(read().objects).toEqual(screens.objects);
 expect(read().objectGroups).toEqual([saved]);
});
