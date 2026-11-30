import {createRef, useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {defaultWebPlayerScreens, isWebPlayerScreens, type WebPlayerScreens} from '@world-studio/project-domain';
import {nativeSizeChange, replaceNativeObjectSize} from './native-object-sizing';
import {NativeObjectSizeEditor, type NativeObjectHit} from './NativeObjectSizeEditor';
import {NativePagePartSettings} from './NativePagePartSettings';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';

afterEach(() => {vi.restoreAllMocks(); vi.unstubAllGlobals();});
const object = {id: 'slot_one', part: 'card' as const, label: '第一张存档卡片'};
const initial = (): WebPlayerScreens => ({...defaultWebPlayerScreens(), parts: {save: {card: {layout: {width: 90, gap: 8}, mobileLayout: {width: 100}}}}, objects: {save: {slot_one: {part: 'card', label: object.label, common: {normal: {background: '#aabbcc'}}, layout: {gap: 12, marginBlock: 4}, mobileLayout: {gap: 6}}, slot_two: {part: 'card', label: '第二张', layout: {width: 70}}}}});

it('bounds dimensions and edits only specified axes/device while preserving style, spacing, groups and neighbours', () => {
  expect(nativeSizeChange({width: 120, height: 50, basis: 200}, 'both', 40, 20)).toEqual({width: 80, minHeight: 70});
  expect(nativeSizeChange({width: 120, height: 50, basis: 200}, 'both', -1000, 1000)).toEqual({width: 12, minHeight: 800});
  const before = initial(), next = replaceNativeObjectSize(before, 'save', object, 'mobile', {width: 80});
  expect(next.objects!.save!.slot_one!.mobileLayout).toEqual({gap: 6, width: 80});
  expect(next.objects!.save!.slot_one!.layout).toEqual(before.objects!.save!.slot_one!.layout);
  expect(next.objects!.save!.slot_two).toEqual(before.objects!.save!.slot_two);
  expect(next.parts).toEqual(before.parts); expect(isWebPlayerScreens(next)).toBe(true);
  const reset = replaceNativeObjectSize(next, 'save', object, 'mobile', {width: undefined, minHeight: undefined});
  expect(reset).toEqual(before); expect(before.objects!.save!.slot_one!.mobileLayout).toEqual({gap: 6});
  const empty = replaceNativeObjectSize(defaultWebPlayerScreens(), 'save', object, 'desktop', {width: undefined, minHeight: undefined});
  expect(empty.objects).toBeUndefined();
});

function setup(device: 'desktop' | 'mobile' = 'desktop') {
  vi.stubGlobal('PointerEvent', class extends MouseEvent {readonly pointerId: number; constructor(type: string, options: PointerEventInit) {super(type, options); this.pointerId = options.pointerId ?? 1;}});
  const frame = createRef<HTMLIFrameElement>(), change = vi.fn(), value = initial();
  const hit: NativeObjectHit = {...object, x: 40, y: 50, width: 60, height: 60, renderedWidth: 120, renderedHeight: 120, rightVisible: true, bottomVisible: true};
  const view = render(<iframe ref={frame}/>), doc = frame.current!.contentDocument!;
  doc.body.innerHTML = '<section data-native-surface="save" data-panel-layout="save"><button data-native-object="slot_one" style="width:60%;min-height:30px">保存</button></section>';
  const target = doc.querySelector('button')!, action = vi.fn(); target.addEventListener('click', action);
  vi.spyOn(target, 'getBoundingClientRect').mockImplementation(() => {const width = Number.parseFloat(target.style.width) * 2, height = Math.max(120, Number.parseFloat(target.style.minHeight) || 0); return {x: 80, y: 100, left: 80, top: 100, right: 80 + width, bottom: 100 + height, width, height, toJSON: () => ({})};});
  const show = (screens = value, revision = 1, nextHit = hit) => view.rerender(<><iframe ref={frame}/><NativeObjectSizeEditor hit={nextHit} frame={frame} revision={revision} scale={.5} surface='save' device={device} screens={screens} onChange={change}/></>);
  show(); return {view, target, change, action, show, value, hit};
}

it('previews on the real object without writes, accounts for preview scale, commits once on release and restores inline CSS', () => {
  const h = setup(), handle = screen.getByRole('button', {name: '调整原生对象尺寸：' + object.label});
  fireEvent.pointerDown(handle, {pointerId: 1, button: 0, clientX: 100, clientY: 100});
  fireEvent.pointerMove(handle, {pointerId: 1, clientX: 120, clientY: 110});
  expect(h.target.style.width).toBe('80%'); expect(h.target.style.minHeight).toBe('140px'); expect(h.change).not.toHaveBeenCalled();
  fireEvent.pointerUp(handle, {pointerId: 1, clientX: 120, clientY: 110});
  expect(h.change).toHaveBeenCalledTimes(1); expect(h.change.mock.lastCall![0].objects.save.slot_one.layout).toEqual({gap: 12, marginBlock: 4, width: 80, minHeight: 140});
  expect(h.target.style.width).toBe('60%'); expect(h.target.style.minHeight).toBe('30px'); expect(h.target.style.boxSizing).toBe(''); expect(h.action).not.toHaveBeenCalled();
});

it('cancels Escape, pointer cancellation, focus loss and document replacement; a click or foreign pointer never writes', () => {
  const h = setup(), handle = screen.getByRole('button', {name: '调整原生对象宽度：' + object.label});
  for (const cancel of [() => fireEvent.keyDown(handle, {key: 'Escape'}), () => fireEvent.pointerCancel(handle, {pointerId: 1}), () => fireEvent.blur(window), () => h.show(h.value, 2)]) {
    fireEvent.pointerDown(handle, {pointerId: 1, button: 0, clientX: 100}); fireEvent.pointerMove(handle, {pointerId: 1, clientX: 120}); expect(h.target.style.width).toBe('80%'); cancel();
    fireEvent.pointerUp(handle, {pointerId: 1, clientX: 120}); expect(h.target.style.width).toBe('60%'); expect(h.change).not.toHaveBeenCalled();
  }
  fireEvent.pointerDown(handle, {pointerId: 2, button: 0, clientX: 100}); fireEvent.pointerMove(handle, {pointerId: 3, clientX: 180}); fireEvent.pointerUp(handle, {pointerId: 2, clientX: 100}); expect(h.change).not.toHaveBeenCalled();
  fireEvent.pointerDown(handle, {pointerId: 4, button: 0, clientX: 100}); fireEvent.pointerMove(handle, {pointerId: 4, clientX: 120}); h.view.unmount(); expect(h.target.style.width).toBe('60%'); expect(h.change).not.toHaveBeenCalled();
});

it('keyboard edits only its chosen axis in phone overrides and clipped edges do not offer unreachable handles', () => {
  const h = setup('mobile'), current = replaceNativeObjectSize(h.value, 'save', object, 'mobile', {width: 60, minHeight: 40}); h.show(current);
  const handle = screen.getByRole('button', {name: '调整原生对象尺寸：' + object.label});
  fireEvent.keyDown(handle, {key: 'ArrowRight', shiftKey: true});
  expect(h.change.mock.lastCall![0].objects.save.slot_one.mobileLayout).toEqual({gap: 6, width: 65, minHeight: 40});
  h.show(h.change.mock.lastCall![0]); fireEvent.keyDown(handle, {key: 'ArrowRight', shiftKey: true}); expect(h.change.mock.lastCall![0].objects.save.slot_one.mobileLayout.width).toBe(70);
  h.show(h.change.mock.lastCall![0]); fireEvent.keyDown(handle, {key: 'ArrowDown'}); expect(h.change.mock.lastCall![0].objects.save.slot_one.mobileLayout).toEqual({gap: 6, width: 70, minHeight: 41});
  expect(h.change.mock.lastCall![0].objects.save.slot_one.layout).toEqual(h.value.objects!.save!.slot_one!.layout);
  h.show(h.value, 1, {...h.hit, bottomVisible: false}); expect(screen.queryByRole('button', {name: '调整原生对象尺寸：' + object.label})).toBeNull(); expect(screen.queryByRole('button', {name: '调整原生对象最小高度：' + object.label})).toBeNull(); expect(screen.getByRole('button', {name: '调整原生对象宽度：' + object.label})).toBeDefined();
  h.show(h.value, 1, {...h.hit, height: 24}); expect(screen.queryByRole('button', {name: '调整原生对象尺寸：' + object.label})).toBeNull(); expect(screen.getByRole('button', {name: '调整原生对象最小高度：' + object.label})).toBeDefined();
});

it('opens the size inspector from the canvas entry, supports precise input and resets dimensions without losing spacing or appearance', () => {
  const f = readingLayoutDirectFixture();
  function Host() {const [value, setValue] = useState(replaceNativeObjectSize(initial(), 'save', object, 'desktop', {width: 80, minHeight: 70})), [editing, setEditing] = useState(false); return <><NativePagePartSettings object={object} screens={value} surface='save' part='card' device='desktop' state='normal' onState={vi.fn()} project={f.project} onChange={setValue} sizeEditing={editing} onEditSize={() => setEditing(!editing)}/><output data-testid='sizes'>{JSON.stringify(value)}</output></>;}
  render(<Host/>); fireEvent.click(screen.getByRole('button', {name: '从画面调整尺寸与间距'})); expect(screen.getByRole('button', {name: '结束对象排版编辑'})).toHaveAttribute('aria-pressed', 'true');
  fireEvent.change(screen.getByLabelText('原生对象宽度'), {target: {value: '73'}}); expect(JSON.parse(screen.getByTestId('sizes').textContent!).objects.save.slot_one.layout.width).toBe(73);
  fireEvent.click(screen.getByRole('button', {name: '恢复此对象尺寸继承'})); const value = JSON.parse(screen.getByTestId('sizes').textContent!); expect(value.objects.save.slot_one.layout).toEqual({gap: 12, marginBlock: 4}); expect(value.objects.save.slot_one.common.normal.background).toBe('#aabbcc'); expect(screen.getByRole('button', {name: '恢复此对象尺寸继承'})).toBeDisabled();
});

it('edits visual content spacing and margin as separate one-commit gestures, restores transient CSS on cancel and keeps dimensions intact',()=>{
 const h=setup(),spacing=screen.getByRole('button',{name:'间距手柄'});fireEvent.click(spacing);const gap=screen.getByRole('button',{name:'调整原生对象内容间隔：'+object.label});
 fireEvent.pointerDown(gap,{pointerId:1,button:0,clientX:100,clientY:100});fireEvent.pointerMove(gap,{pointerId:1,clientX:100,clientY:110});expect(h.target.style.gap).toBe('32px');expect(h.change).not.toHaveBeenCalled();fireEvent.keyDown(gap,{key:'Escape'});expect(h.target.style.gap).toBe('');fireEvent.pointerUp(gap,{pointerId:1,clientX:100,clientY:110});expect(h.change).not.toHaveBeenCalled();
 fireEvent.pointerDown(gap,{pointerId:2,button:0,clientX:100,clientY:100});fireEvent.pointerMove(gap,{pointerId:2,clientX:100,clientY:110});fireEvent.pointerUp(gap,{pointerId:2,clientX:100,clientY:110});expect(h.change).toHaveBeenCalledTimes(1);const next=h.change.mock.lastCall![0];expect(next.objects.save.slot_one.layout).toEqual({gap:32,marginBlock:4});expect(h.target.style.gap).toBe('');h.show(next);
 const margin=screen.getByRole('button',{name:'调整原生对象上下外间距：'+object.label});fireEvent.keyDown(margin,{key:'ArrowDown',shiftKey:true});expect(h.change.mock.lastCall![0].objects.save.slot_one.layout).toEqual({gap:32,marginBlock:9});expect(h.change.mock.lastCall![0].objects.save.slot_two).toEqual(h.value.objects!.save!.slot_two);
});

it('supports horizontal content gaps and sparse phone spacing without copying desktop dimensions or changing unrelated inline styles',()=>{
 const h=setup('mobile');h.show(h.value,1,{...h.hit,gapAxis:'x'});h.target.style.setProperty('margin-block','3px','important');const inline=h.target.getAttribute('style');fireEvent.click(screen.getByRole('button',{name:'间距手柄'}));const gap=screen.getByRole('button',{name:'调整原生对象内容间隔：'+object.label});
 fireEvent.pointerDown(gap,{pointerId:1,button:0,clientX:100,clientY:100});fireEvent.pointerMove(gap,{pointerId:1,clientX:115,clientY:900});expect(h.target.style.gap).toBe('36px');fireEvent.pointerUp(gap,{pointerId:1,clientX:115,clientY:900});expect(h.change.mock.lastCall![0].objects.save.slot_one.mobileLayout).toEqual({gap:36});expect(h.change.mock.lastCall![0].objects.save.slot_one.layout).toEqual(h.value.objects!.save!.slot_one!.layout);expect(h.target.style.marginBlock).toBe('3px');expect(h.target.getAttribute('style')).toBe(inline);
});

it('chooses independent axis gaps automatically and keeps them during unified-gap preview and commit',()=>{
 const h=setup(),value=replaceNativeObjectSize(h.value,'save',object,'desktop',{rowGap:18,columnGap:24});h.show(value,1,{...h.hit,gapAxis:'x'});fireEvent.click(screen.getByRole('button',{name:'间距手柄'}));const column=screen.getByRole('button',{name:'调整原生对象列间隔：'+object.label});fireEvent.keyDown(column,{key:'ArrowRight',shiftKey:true});expect(h.change.mock.lastCall![0].objects.save.slot_one.layout).toMatchObject({gap:12,rowGap:18,columnGap:29});
 h.show(value,1,{...h.hit,gapAxis:'x'});fireEvent.click(screen.getByText('维度与四边留白'));fireEvent.change(screen.getByLabelText('画面间隔维度'),{target:{value:'gap'}});const unified=screen.getByRole('button',{name:'调整原生对象内容间隔：'+object.label});fireEvent.pointerDown(unified,{pointerId:1,button:0,clientX:100,clientY:100});fireEvent.pointerMove(unified,{pointerId:1,clientX:110,clientY:100});expect(h.target.style.rowGap).toBe('18px');expect(h.target.style.columnGap).toBe('24px');fireEvent.pointerUp(unified,{pointerId:1,clientX:110,clientY:100});expect(h.change.mock.lastCall![0].objects.save.slot_one.layout).toMatchObject({gap:32,rowGap:18,columnGap:24});expect(h.target.style.gap).toBe('');
});

it('starts edge padding at measured pixels, cancels cleanly and supports negative phone margins with physical directions',()=>{
 const h=setup('mobile');h.show(h.value,1,{...h.hit,paddingLeft:14});h.target.style.padding='10px 14px';const inline=h.target.getAttribute('style');fireEvent.click(screen.getByRole('button',{name:'间距手柄'}));fireEvent.click(screen.getByText('维度与四边留白'));fireEvent.change(screen.getByLabelText('画面留白维度'),{target:{value:'paddingLeft'}});const padding=screen.getByRole('button',{name:'调整原生对象左内边距：'+object.label});fireEvent.pointerDown(padding,{pointerId:1,button:0,clientX:100,clientY:100});fireEvent.pointerMove(padding,{pointerId:1,clientX:105,clientY:200});expect(h.target.style.paddingLeft).toBe('24px');fireEvent.keyDown(padding,{key:'Escape'});expect(h.target.getAttribute('style')).toBe(inline);expect(h.change).not.toHaveBeenCalled();
 fireEvent.keyDown(padding,{key:'ArrowRight',shiftKey:true});expect(h.change.mock.lastCall![0].objects.save.slot_one.mobileLayout).toEqual({gap:6,paddingLeft:19});h.show(h.change.mock.lastCall![0]);fireEvent.change(screen.getByLabelText('画面留白维度'),{target:{value:'marginLeft'}});fireEvent.keyDown(screen.getByRole('button',{name:'调整原生对象左外边距：'+object.label}),{key:'ArrowRight',shiftKey:true});expect(h.change.mock.lastCall![0].objects.save.slot_one.mobileLayout).toEqual({gap:6,paddingLeft:19,marginLeft:-5});expect(h.change.mock.lastCall![0].objects.save.slot_one.layout).toEqual(h.value.objects!.save!.slot_one!.layout);
});
