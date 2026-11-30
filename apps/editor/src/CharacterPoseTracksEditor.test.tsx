import {useState} from 'react';
import {act,fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import type {StoryMotionClip} from '@world-studio/story-language';
import {CharacterReactionEnvelopeEditor} from './CharacterReactionEnvelopeEditor';
import {MotionEditingViewContext} from './motion-editing-view';
const base:StoryMotionClip={kind:'nod',duration:1000,strength:1,easing:'linear',repeat:1,shape:{x:12,y:4,rotation:8,scale:1.04}};
function host(){const changed=vi.fn(),preview=vi.fn(),bind=vi.fn(),view={values:new Map(),scope:'tracks',poseFrames:true,bindShape:bind,bindPath:vi.fn(),previewPoseClip:preview};function Host(){const [clip,setClip]=useState(base),[second,setSecond]=useState(false);return <MotionEditingViewContext.Provider value={view}><CharacterReactionEnvelopeEditor key={String(second)} prefix='反应' clip={clip} onChange={c=>{changed(c);setClip(c);}}/><output aria-label='当前参数'>{JSON.stringify(clip)}</output><button onClick={()=>{setClip({...base,duration:700});setSecond(true);}}>换一段动作</button></MotionEditingViewContext.Provider>;}render(<Host/>);fireEvent.click(screen.getByRole('button',{name:'转换为独立参数轨道'}));changed.mockClear();return {changed,preview,bind};}
const current=()=>JSON.parse(screen.getByLabelText('当前参数').textContent!) as StoryMotionClip;
it('adds and edits a separately timed axis without changing the other three tracks',()=>{
 const {changed}=host(),original=current();fireEvent.click(screen.getByRole('button',{name:/旋转角度.*节点/}));fireEvent.change(screen.getByLabelText('反应新增独立节点时间'),{target:{value:'30'}});fireEvent.click(screen.getByRole('button',{name:'在此时间添加节点'}));fireEvent.change(screen.getByLabelText('反应独立节点数值'),{target:{value:'-12'}});fireEvent.change(screen.getByLabelText('反应独立节点缓动'),{target:{value:'ease-out'}});
 expect(current().shape!.tracks!.rotation[1]).toEqual({at:30,value:-12,easing:'ease-out'});expect(current().shape!.tracks!.x).toEqual(original.shape!.tracks!.x);expect(changed).toHaveBeenCalledTimes(3);
 fireEvent.click(screen.getByRole('button',{name:'删除当前轨道节点'}));expect(current().shape!.tracks!.rotation).toHaveLength(3);expect(current().shape!.tracks!.y).toEqual(original.shape!.tracks!.y);
});
it('rejects colliding numeric edits and protects endpoints while restoring the old common motion explicitly',()=>{
 host();const before=current();fireEvent.change(screen.getByLabelText('反应独立节点时间'),{target:{value:'100'}});expect(screen.getByText(/轨道节点需依次排列/)).toBeVisible();expect(current()).toEqual(before);
 fireEvent.click(screen.getByRole('button',{name:'反应独立节点1'}));expect(screen.getByLabelText('反应独立节点时间')).toBeDisabled();expect(screen.getByLabelText('反应独立节点数值')).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'恢复转换前的共同关键帧'}));expect(current()).toEqual(base);
});
it('binds the sampled pose at the current axis time and limits a stage write to that axis',()=>{
 const {bind}=host();fireEvent.click(screen.getByRole('button',{name:/旋转角度.*节点/}));const binding=bind.mock.calls.at(-1)![0];expect(binding.axis).toBe('rotation');expect(binding.frame.time).toBe(450);expect(binding.shape).toMatchObject({x:12,y:4,rotation:8,scale:1.04});
 act(()=>binding.onChange({...binding.shape,rotation:13,x:99}));expect(current().shape!.tracks!.rotation[1]!.value).toBe(13);expect(current().shape!.tracks!.x[1]!.value).toBe(12);
});
it('carries one track to another reaction, previews without writing and adopts once',()=>{
 const {changed,preview}=host();fireEvent.click(screen.getByRole('button',{name:/旋转角度.*节点/}));fireEvent.change(screen.getByLabelText('反应独立节点数值'),{target:{value:'-10'}});fireEvent.click(screen.getByRole('button',{name:'轨道复制与取用'}));fireEvent.click(screen.getByRole('button',{name:'复制当前轨道'}));fireEvent.click(screen.getByRole('button',{name:'换一段动作'}));fireEvent.click(screen.getByRole('button',{name:'转换为独立参数轨道'}));fireEvent.click(screen.getByRole('button',{name:/旋转角度.*节点/}));fireEvent.click(screen.getByRole('button',{name:'轨道复制与取用'}));changed.mockClear();fireEvent.click(screen.getByRole('button',{name:'静音试看轨道取用'}));expect(changed).not.toHaveBeenCalled();expect(preview.mock.calls.at(-1)![0].shape.tracks.rotation[1].value).toBe(-10);fireEvent.click(screen.getByRole('button',{name:'采用复制的轨道'}));expect(changed).toHaveBeenCalledOnce();expect(current().duration).toBe(700);expect(current().shape!.tracks!.rotation[1]!.value).toBe(-10);expect(current().shape!.tracks!.x[1]!.value).toBe(12);
});
it('commits a curve drag only on release and cancels an unfinished gesture',()=>{
 vi.stubGlobal('PointerEvent',class extends MouseEvent{pointerId:number;constructor(t:string,i:PointerEventInit={}){super(t,i);this.pointerId=i.pointerId ?? 1;}});
 try{const {changed}=host(),node=screen.getByRole('button',{name:'反应独立节点2'}),svg=screen.getByLabelText('反应横向位移独立曲线') as unknown as SVGSVGElement;
 Object.defineProperty(svg,'getScreenCTM',{value:()=>({inverse:()=>({})})});Object.defineProperty(svg,'createSVGPoint',{value:()=>({x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}})});Object.defineProperties(node,{setPointerCapture:{value:vi.fn()},hasPointerCapture:{value:()=>false},releasePointerCapture:{value:vi.fn()}});
 fireEvent.pointerDown(node,{button:0,pointerId:1});fireEvent.pointerMove(node,{pointerId:1,clientX:240,clientY:60});expect(changed).not.toHaveBeenCalled();fireEvent.pointerUp(node,{pointerId:1});expect(changed).toHaveBeenCalledOnce();expect(current().shape!.tracks!.x[1]!.at).toBe(50);expect(current().shape!.tracks!.y[1]!.at).toBe(45);
 changed.mockClear();fireEvent.pointerDown(node,{button:0,pointerId:1});fireEvent.pointerMove(node,{pointerId:1,clientX:300,clientY:90});fireEvent.keyDown(node,{key:'Escape'});fireEvent.pointerUp(node,{pointerId:1});expect(changed).not.toHaveBeenCalled();}finally{vi.unstubAllGlobals();}
});
