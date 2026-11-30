import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {CharacterPoseSequenceAxisTiming} from './CharacterPoseSequenceAxisTiming';
import type {CharacterPoseSequence} from './character-pose-sequence';
const value:CharacterPoseSequence={name:'错峰',unit:'px',sourceDuration:1000,axes:['y','rotation'],start:5,leave:20,leaveEasing:'ease-in-out',steps:[{name:'探身',pose:{x:0,y:-10,rotation:6,scale:1},transition:20,hold:10,easing:'ease-out'}]};
beforeEach(()=>vi.stubGlobal('PointerEvent',class extends MouseEvent{pointerId:number;constructor(type:string,init:PointerEventInit={}){super(type,init);this.pointerId=init.pointerId??1;}}));afterEach(()=>vi.unstubAllGlobals());
function host(){const change=vi.fn(),error=vi.fn();function Host(){const [v,setV]=useState(value);return <CharacterPoseSequenceAxisTiming prefix='反应' value={v} selected={0} axes={['y','rotation']} selectedAxis='rotation' duration={1000} unit='ms' sourceKey='clip' validate={()=>{}} onFocus={vi.fn()} onChange={(v,h)=>{change(v,h);setV(v);}} onError={error}/>;}render(<Host/>);const svg=screen.getByLabelText('反应分维节奏时间条');Object.defineProperty(svg,'getScreenCTM',{value:()=>({inverse:()=>({})})});Object.defineProperty(svg,'createSVGPoint',{value:()=>({x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}})});return {change,error};}
it('previews an axis drag, commits one transaction and cancels Escape or pointer loss without touching shared timing',()=>{
 const {change}=host(),handle=screen.getByRole('slider',{name:'反应分维旋转角度到达边界'});fireEvent.pointerDown(handle,{button:0,pointerId:1,clientX:235});fireEvent.pointerMove(handle,{pointerId:1,clientX:260});expect(change).not.toHaveBeenCalled();expect(handle).toHaveAttribute('aria-valuenow','300');fireEvent.keyDown(handle,{key:'Escape'});fireEvent.pointerUp(handle,{pointerId:1});expect(change).not.toHaveBeenCalled();
 fireEvent.pointerDown(handle,{button:0,pointerId:2,clientX:235});fireEvent.pointerMove(handle,{pointerId:2,clientX:260});fireEvent.pointerUp(handle,{pointerId:2});expect(change).toHaveBeenCalledOnce();expect(change.mock.calls[0]![0].steps[0]).toMatchObject({transition:20,hold:10,axisTiming:{rotation:{offset:5,hold:10,easing:'ease-out'}}});
 fireEvent.pointerDown(handle,{button:0,pointerId:3,clientX:260});fireEvent.pointerMove(handle,{pointerId:3,clientX:265});fireEvent.pointerCancel(handle,{pointerId:3});expect(change).toHaveBeenCalledOnce();
});
it('supports snap and fine keyboard timing and refuses return crossings without overwriting the last valid draft',()=>{
 const {change,error}=host(),handle=screen.getByRole('slider',{name:'反应分维旋转角度保持结束边界'});fireEvent.click(screen.getByLabelText('反应分维时间吸附'));fireEvent.keyDown(handle,{key:'ArrowRight'});expect(handle).toHaveAttribute('aria-valuenow','375');fireEvent.keyDown(handle,{key:'ArrowRight',altKey:true});expect(handle).toHaveAttribute('aria-valuenow','376');
 fireEvent.change(screen.getByLabelText('反应分维接回位置'),{target:{value:'300'}});expect(error).toHaveBeenCalledOnce();expect(screen.getByRole('slider',{name:'反应分维旋转角度接回边界'})).toHaveAttribute('aria-valuenow','550');expect(change).toHaveBeenCalledTimes(2);
});
it('can repair a dormant clock that becomes invalid after reenabling its axis, without losing pose values',()=>{
 const invalid={...value,steps:value.steps.map(s=>({...s,axisTiming:{rotation:{offset:40,hold:10,easing:'linear' as const}}}))},change=vi.fn();
 render(<CharacterPoseSequenceAxisTiming prefix='修正' value={invalid} selected={0} axes={['y','rotation']} selectedAxis='rotation' duration={1000} unit='ms' sourceKey='clip' validate={()=>{}} onFocus={vi.fn()} onChange={change} onError={vi.fn()}/>);
 expect(screen.getByLabelText('修正分维到达位置')).toHaveValue(650);fireEvent.change(screen.getByLabelText('修正分维到达位置'),{target:{value:'300'}});expect(change).toHaveBeenCalledOnce();expect(change.mock.calls[0]![0].steps[0].pose).toEqual(value.steps[0]!.pose);
 fireEvent.click(screen.getByRole('button',{name:'整段分维节奏全部恢复共用'}));expect(change.mock.calls.at(-1)![0]).toEqual(value);
});
