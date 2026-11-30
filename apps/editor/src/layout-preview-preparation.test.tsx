import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {useState} from 'react';
import {expect,it,vi} from 'vitest';
import {createProjectTemplate,defaultWebPageLayout} from '@world-studio/project-domain';
import {PlayerSkinPreview} from './player-skin-preview';
vi.mock('virtual:world-player-export',()=>({default:{javascript:'',css:''}}));

it('resizes the same player without changing the authored device and enables geometry when the rules are aligned',async()=>{
 const project=createProjectTemplate('多画幅','viewport-author');
 const page={...defaultWebPageLayout('title'),enabled:true};
 const changePage=vi.fn();
 const changeDevice=vi.fn();
 function Host(){
  const [device,setDevice]=useState<'desktop'|'mobile'>('desktop');
  return <PlayerSkinPreview
   viewportComparison initialViewport={{width:913,height:578}} project={project} reader={null} surface='title' setSurface={()=>{}}
   layoutEditor={{surface:'title',page,selection:'primary',device,onSelect:()=>{},onChange:changePage,onDevice:next=>{changeDevice(next);setDevice(next);}}}
  />;
 }
 render(<Host/>);
 const frame=await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览');
 fireEvent.load(frame);
 expect(frame).toHaveStyle({width:'913px',height:'578px'});
 const originalDocument=frame.srcdoc;
 fireEvent.click(screen.getByText('画幅与规则'));
 const preset=screen.getByLabelText('预览画幅');
 fireEvent.change(preset,{target:{value:'landscape-phone'}});
 expect(frame).toHaveStyle({width:'844px',height:'390px'});
 expect(screen.getByText('844 × 390 px · 手机与窄屏规则')).toBeVisible();
 expect(screen.getByRole('button',{name:'编辑预览布局'})).toBeDisabled();
 expect(changeDevice).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'按当前画幅编辑'}));
 expect(changeDevice).toHaveBeenCalledWith('mobile');
 expect(screen.getByRole('button',{name:'编辑预览布局'})).toBeEnabled();
 expect(frame).toHaveStyle({width:'844px',height:'390px'});

 fireEvent.change(preset,{target:{value:'custom'}});
 const apply=screen.getByRole('button',{name:'应用预览宽高'});
 fireEvent.change(screen.getByLabelText('预览画幅宽度'),{target:{value:'319'}});
 expect(apply).toBeDisabled();
 expect(frame).toHaveStyle({width:'913px'});
 fireEvent.change(screen.getByLabelText('预览画幅宽度'),{target:{value:'801'}});
 fireEvent.change(screen.getByLabelText('预览画幅高度'),{target:{value:'481'}});
 fireEvent.click(apply);
 expect(frame).toHaveStyle({width:'801px',height:'481px'});
 expect(screen.getByText('801 × 481 px · 桌面规则')).toBeVisible();
 expect(screen.getByRole('button',{name:'编辑预览布局'})).toBeDisabled();
 fireEvent.change(preset,{target:{value:'follow'}});
 expect(frame).toHaveStyle({width:'390px',height:'740px'});
 expect(screen.getByTitle('游戏界面真实预览')).toBe(frame);
 expect(frame.srcdoc).toBe(originalDocument);
 expect(changePage).not.toHaveBeenCalled();
});
it('keeps the viewport unchanged until the appearance workspace dialog confirms a choice', async () => {
 const project = createProjectTemplate('画幅弹窗', 'viewport-dialog-author');
 const layoutEditor = {
  surface: 'title' as const, page: {...defaultWebPageLayout('title'), enabled: true}, selection: 'primary',
  device: 'desktop' as const, onSelect: vi.fn(), onDevice: vi.fn(), onChange: vi.fn(),
 };
 render(<PlayerSkinPreview appearanceWorkspace viewportComparison project={project} reader={null} surface="title" setSurface={vi.fn()} layoutEditor={layoutEditor} />);
 const frame = await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览');
 const trigger = screen.getByRole('button', {name: '画幅与规则'});
 const configurePhone = () => {
  fireEvent.click(trigger);
  const controls = within(screen.getByRole('dialog', {name: '画幅与规则'}));
  fireEvent.change(controls.getByLabelText('预览画幅'), {target: {value: 'landscape-phone'}});
  return controls;
 };
 let controls = configurePhone();
 expect(frame).toHaveStyle({width: '960px', height: '620px'});
 fireEvent.click(controls.getByRole('button', {name: '取消'}));
 expect(frame).toHaveStyle({width: '960px', height: '620px'});
 expect(layoutEditor.onDevice).not.toHaveBeenCalled();
 controls = configurePhone();
 fireEvent.click(controls.getByRole('button', {name: '应用并匹配编辑规则'}));
 expect(frame).toHaveStyle({width: '844px', height: '390px'});
 expect(layoutEditor.onDevice).toHaveBeenCalledWith('mobile');
 expect(layoutEditor.onChange).not.toHaveBeenCalled();
});
it('keeps the old layout preview visible but inert until the updated document finishes loading, without blocking author controls',async()=>{
 const project=createProjectTemplate('宽度准备','width-preview-author'),layoutEditor={surface:'title' as const,page:{...defaultWebPageLayout('title'),enabled:true},selection:'primary',device:'desktop' as const,onSelect:vi.fn(),onDevice:vi.fn(),onChange:vi.fn()},props={project,reader:null,surface:'title' as const,setSurface:vi.fn(),layoutEditor},view=render(<PlayerSkinPreview {...props}/>),frame=await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览');
 fireEvent.load(frame);await waitFor(()=>expect(frame).not.toHaveAttribute('inert'));const before=frame.srcdoc;view.rerender(<PlayerSkinPreview {...props} layoutEditor={{...layoutEditor,visualState:'hover'}}/>);
 expect(screen.getByTitle('游戏界面真实预览')).toBe(frame);expect(frame.srcdoc).toBe(before);expect(frame).toHaveAttribute('inert');expect(screen.getByText('正在更新静音预览…画面载入后可继续试玩。')).toBeVisible();expect(screen.getByRole('button',{name:'重播效果'})).toBeEnabled();
 await waitFor(()=>expect(frame.srcdoc).not.toBe(before));fireEvent.load(frame);await waitFor(()=>expect(frame).not.toHaveAttribute('inert'));expect(screen.queryByText('正在更新静音预览…画面载入后可继续试玩。')).toBeNull();expect(layoutEditor.onChange).not.toHaveBeenCalled();
});
it('also protects a read-only custom-page candidate with no layout editor binding',async()=>{
 const project=createProjectTemplate('组合候选','width-readonly-preview'),view=render(<PlayerSkinPreview project={project} reader={null} surface='title' setSurface={vi.fn()} customPageId='page_1' fixedSurface/>),frame=await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览');fireEvent.load(frame);await waitFor(()=>expect(frame).not.toHaveAttribute('inert'));
 view.rerender(<PlayerSkinPreview project={project} reader={null} surface='title' setSurface={vi.fn()} customPageId='page_2' fixedSurface/>);expect(frame).toHaveAttribute('inert');expect(screen.getByText('正在更新静音预览…画面载入后可继续试玩。')).toBeVisible();
});
