import {fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {CharacterPhaseMultiSourceTimeline} from './CharacterPhaseMultiSourceTimeline';
import {PHASE_MULTI_STARTS} from './character-phase-multi-starts';
import {multiSourceDraft,multiSourcePointTimeLimits} from './character-phase-multi-source-edit';
const draft=multiSourceDraft(PHASE_MULTI_STARTS.find(s=>s.id==='charge')!.item.source);
function setup(){vi.stubGlobal('PointerEvent',class extends MouseEvent{pointerId:number;constructor(t:string,o:PointerEventInit={}){super(t,o);this.pointerId=o.pointerId??1;}});const props={axis:'rotation' as const,points:draft.tracks.rotation!,selected:1,domain:500,budget:1000,targets:[],disabled:false,snap:5,limits:(i:number)=>multiSourcePointTimeLimits(draft,'rotation',i),onSelect:vi.fn(),onValidate:vi.fn(()=>''),onChange:vi.fn(),onGesture:vi.fn()},view=render(<CharacterPhaseMultiSourceTimeline {...props}/>),svg=screen.getByRole('group',{name:'源点与目标时刻联动时间条'});vi.spyOn(svg,'getBoundingClientRect').mockReturnValue({left:0,width:630} as DOMRect);return {...props,view,handle:screen.getByRole('slider',{name:'源点2时刻手柄'})};}
afterEach(()=>vi.unstubAllGlobals());
it('keeps pointer movement local and commits one snapped source time on release',()=>{
 const h=setup();fireEvent.pointerDown(h.handle,{button:0,pointerId:1,clientX:236.4});fireEvent.pointerMove(h.handle,{pointerId:1,clientX:278});expect(h.onChange).not.toHaveBeenCalled();expect(h.handle).toHaveAttribute('aria-valuenow','200');fireEvent.pointerUp(h.handle,{pointerId:1});expect(h.onChange).toHaveBeenCalledExactlyOnceWith(1,200);expect(h.onGesture).toHaveBeenLastCalledWith(false);expect(draft.tracks.rotation![1]!.at).toBe('160');
});
it('cancels Escape, capture loss, invalid candidates and external source changes without a write',()=>{
 const h=setup(),down=(id:number)=>fireEvent.pointerDown(h.handle,{button:0,pointerId:id}),move=(id:number)=>fireEvent.pointerMove(h.handle,{pointerId:id,clientX:278});down(1);move(1);fireEvent.keyDown(h.handle,{key:'Escape'});fireEvent.pointerUp(h.handle,{pointerId:1});down(2);move(2);fireEvent.lostPointerCapture(h.handle,{pointerId:2});h.onValidate.mockReturnValue('目标撞点');down(3);move(3);expect(screen.getByText('目标撞点')).toBeInTheDocument();fireEvent.pointerUp(h.handle,{pointerId:3});h.onValidate.mockReturnValue('');down(4);move(4);h.view.rerender(<CharacterPhaseMultiSourceTimeline {...h} points={draft.tracks.rotation!.map((p,i)=>i===1?{...p,at:'170'}:p)}/>);fireEvent.pointerUp(h.handle,{pointerId:4});expect(h.onChange).not.toHaveBeenCalled();expect(h.onGesture).toHaveBeenLastCalledWith(false);
});
it('supports keyboard selection and precise time adjustment inside adjacent limits',()=>{
 const h=setup();fireEvent.keyDown(h.handle,{key:'Enter'});expect(h.onSelect).toHaveBeenLastCalledWith(1);fireEvent.keyDown(h.handle,{key:'ArrowRight',shiftKey:true});expect(h.onChange).toHaveBeenLastCalledWith(1,170);fireEvent.keyDown(h.handle,{key:'ArrowLeft',altKey:true});expect(h.onChange).toHaveBeenLastCalledWith(1,159.9);fireEvent.keyDown(h.handle,{key:'End'});expect(h.onChange).toHaveBeenLastCalledWith(1,239.999999);h.view.rerender(<CharacterPhaseMultiSourceTimeline {...h} disabled/>);fireEvent.keyDown(h.handle,{key:'ArrowRight'});expect(h.onChange).toHaveBeenCalledTimes(3);
});
