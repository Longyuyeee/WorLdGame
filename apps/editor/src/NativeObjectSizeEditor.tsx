import {useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {WEB_NATIVE_LAYOUT_NUMBERS,webNativePartLayout, type WebNativeObjectDescriptor, type WebNativePartLayout, type WebNativeRegionSurface, type WebPlayerScreens} from '@world-studio/project-domain';
import {nativeSizeChange, nativeSpacingChange, replaceNativeObjectSize, type NativeSizeAxis, type NativeSizeOrigin, type NativeSpacingAxis} from './native-object-sizing';

export type NativeObjectHit = WebNativeObjectDescriptor & Partial<Record<NativeSpacingAxis,number>> & {x:number;y:number;width:number;height:number;renderedWidth:number;renderedHeight:number;rightVisible:boolean;bottomVisible:boolean;leftVisible?:boolean|undefined;topVisible?:boolean|undefined;gapSupported?:boolean|undefined;gapAxis?:'x'|'y'|undefined;gapMarkers?:readonly {x:number;y:number;width:number;height:number;axis?:'x'|'y'}[]|undefined};
type BoxField=Exclude<NativeSpacingAxis,'gap'|'rowGap'|'columnGap'>;
const boxFields:readonly BoxField[]=['marginBlock','paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginRight','marginBottom','marginLeft'];
const isSpacing=(axis:NativeSizeAxis|NativeSpacingAxis):axis is NativeSpacingAxis=>!['width','height','both'].includes(axis);
function spacingMotion(field:NativeSpacingAxis,hit:NativeObjectHit):{axis:'x'|'y';sign:number}{
 if(field==='gap')return {axis:hit.gapAxis??'y',sign:1};if(field==='columnGap')return {axis:'x',sign:1};if(field==='rowGap'||field==='marginBlock')return {axis:'y',sign:1};
 const horizontal=field.endsWith('Left')||field.endsWith('Right'),padding=field.startsWith('padding'),start=field.endsWith('Top')||field.endsWith('Left');return {axis:horizontal?'x':'y',sign:padding?(start?1:-1):(start?-1:1)};
}

function rememberStyle(element: HTMLElement) {
  const saved=element.getAttribute('style');
  return () => {if(saved===null)element.removeAttribute('style');else element.setAttribute('style',saved);};
}
/** Resolve percentages against the actual flex/grid containing area, rather than guessing from the parent. */
function measureOrigin(element: HTMLElement): NativeSizeOrigin | null {
  const rect = element.getBoundingClientRect(), restore = rememberStyle(element);
  let basis: number;
  try {
    element.style.setProperty('width', '100%', 'important');
    element.style.setProperty('box-sizing', 'border-box', 'important');
    element.style.setProperty('max-width', '100%', 'important');
    basis = element.getBoundingClientRect().width;
  } finally {restore();}
  return basis > 0 && rect.width > 0 && rect.height > 0 ? {width: rect.width, height: rect.height, basis} : null;
}
interface Gesture {pointer: number; x: number; y: number; axis: NativeSizeAxis | NativeSpacingAxis; spacing: number; origin: NativeSizeOrigin; element: HTMLElement; restore: () => void;}

export function NativeObjectSizeEditor({hit, frame, helpHost, revision, scale, surface, device, screens, onChange,onLocate}: {
  onLocate?:(()=>void)|undefined;
  helpHost?: RefObject<HTMLDivElement | null> | undefined;
  hit: NativeObjectHit; frame: RefObject<HTMLIFrameElement | null>; revision: number; scale: number; surface: WebNativeRegionSurface; device: 'desktop' | 'mobile'; screens: WebPlayerScreens; onChange: (screens: WebPlayerScreens) => void;
}) {
  const gesture = useRef<Gesture | null>(null), [live, setLive] = useState<WebNativePartLayout | null>(null), [message, setMessage] = useState(''), [mode, setMode] = useState<'size' | 'spacing'>('size'),[gapDimension,setGapDimension]=useState<'auto'|'gap'|'rowGap'|'columnGap'>('auto'),[boxDimension,setBoxDimension]=useState<'auto'|BoxField>('auto');
  const key = JSON.stringify(screens), effective = webNativePartLayout(screens, surface, hit.part, hit.id, device === 'mobile');
  const cancel = () => {gesture.current?.restore(); gesture.current = null; setLive(null);};
  useLayoutEffect(() => {
    const blur = () => cancel(), visibility = () => {if (document.hidden) cancel();};
    const escape = (event: KeyboardEvent) => {if (event.key === 'Escape' && gesture.current) {event.preventDefault(); event.stopPropagation(); cancel(); setMessage('已取消本次排版调整，草稿未改变。');}};
    window.addEventListener('blur', blur); window.addEventListener('keydown', escape, true); document.addEventListener('visibilitychange', visibility);
    return () => {cancel(); window.removeEventListener('blur', blur); window.removeEventListener('keydown', escape, true); document.removeEventListener('visibilitychange', visibility);};
  }, [key, revision, scale, surface, device, hit.id]);
  const element = () => frame.current?.contentDocument?.querySelector<HTMLElement>(`[data-native-surface="${surface}"][data-panel-layout] [data-native-object="${hit.id}"]`);
  const spacingValue=(field:NativeSpacingAxis):number=>effective[field]??((field==='rowGap'||field==='columnGap')?effective.gap:undefined)??hit[field]??0;
  const activeGap:NativeSpacingAxis=gapDimension==='auto'?(hit.gapAxis==='x'&&effective.columnGap!==undefined?'columnGap':hit.gapAxis!=='x'&&effective.rowGap!==undefined?'rowGap':'gap'):gapDimension;
  const activeBox:BoxField=boxDimension==='auto'?(boxFields.filter(field=>field!=='marginBlock').find(field=>effective[field]!==undefined)??'marginBlock'):boxDimension;

  const begin = (event: ReactPointerEvent<HTMLButtonElement>, axis: NativeSizeAxis | NativeSpacingAxis) => {
    if (event.button !== 0 || event.isPrimary === false || gesture.current || scale <= 0) return;
    const target = element(), origin = target && measureOrigin(target); if (!target || !origin) return;
    event.preventDefault(); event.stopPropagation(); event.currentTarget.focus();
    gesture.current = {pointer: event.pointerId, x: event.clientX, y: event.clientY, axis, spacing:isSpacing(axis)?spacingValue(axis):0, origin, element: target, restore: rememberStyle(target)};
    event.currentTarget.setPointerCapture?.(event.pointerId); setMessage('');
  };
  const next = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const current = gesture.current; if (!current || current.pointer !== event.pointerId) return null;
    const dx=(event.clientX-current.x)/scale,dy=(event.clientY-current.y)/scale;
    if(isSpacing(current.axis)){const motion=spacingMotion(current.axis,hit);return nativeSpacingChange(current.spacing,current.axis,(motion.axis==='x'?dx:dy)*motion.sign);}return nativeSizeChange(current.origin,current.axis,dx,dy);
  };
  const commit = (change: WebNativePartLayout) => {
    const updated = replaceNativeObjectSize(screens, surface, hit, device, change);
    if (JSON.stringify(updated) !== key) {onChange(updated); setMessage('排版已写入外观草稿，可一次撤销。应用外观并保存工程后保留。');}
  };
  const handlers = {
    onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => {
      const change = next(event), target = gesture.current?.element; if (!change || !target) return;
      const set=(field:string,value:number)=>target.style.setProperty(field.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase()),value+(field==='width'?'%':'px'),'important');
      for(const [field,value] of Object.entries(change))if(typeof value==='number')set(field,value);
      // Reapply independent fields after editing a unified shorthand, matching the committed cascade.
      if(change.gap!==undefined||change.marginBlock!==undefined){const updated=replaceNativeObjectSize(screens,surface,hit,device,change),layout=webNativePartLayout(updated,surface,hit.part,hit.id,device==='mobile');for(const field of change.gap!==undefined?['rowGap','columnGap'] as const:['marginTop','marginBottom'] as const){const value=layout[field];if(value!==undefined)set(field,value);}}
      target.style.setProperty('box-sizing', 'border-box', 'important'); target.style.setProperty('max-width', '100%', 'important');
      setLive(change);
    },
    onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => {
      const change = next(event), current = gesture.current;
      cancel();
      if (change && current && Math.hypot(event.clientX - current.x, event.clientY - current.y) >= 2) commit(change);
    },
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
  };
  const handle = (axis: NativeSizeAxis, label: string, symbol: string) => <button type='button' className={'native-size-handle native-size-handle--' + axis} aria-label={`调整原生对象${label}：${hit.label}`} title={`${label} · 方向键细调，Shift加快，Esc取消拖动`} onPointerDown={event => begin(event, axis)} {...handlers} onKeyDown={event => {
    if (gesture.current || event.ctrlKey || event.metaKey || event.altKey) return;
    const horizontal = axis !== 'height' && ['ArrowLeft', 'ArrowRight'].includes(event.key), vertical = axis !== 'width' && ['ArrowUp', 'ArrowDown'].includes(event.key);
    if (!horizontal && !vertical) return;
    const target = element(), origin = target && measureOrigin(target); if (!origin) return;
    event.preventDefault(); event.stopPropagation();
    // Keyboard changes only one axis, even when used on the two-axis handle.
    // Use the current draft for repeated keystrokes while the iframe is still refreshing.
    const current = {...origin, width: effective.width === undefined ? origin.width : effective.width / 100 * origin.basis, height: effective.minHeight ?? origin.height};
    commit(nativeSizeChange(current, horizontal ? 'width' : 'height', horizontal ? (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 5 : 1) * origin.basis / 100 : 0, vertical ? (event.key === 'ArrowUp' ? -1 : 1) * (event.shiftKey ? 10 : 1) : 0));
  }}>{symbol}</button>;
  const spacingHandle=(field:NativeSpacingAxis)=>{const motion=spacingMotion(field,hit),label=WEB_NATIVE_LAYOUT_NUMBERS[field].label,gap=['gap','rowGap','columnGap'].includes(field),side=field.endsWith('Top')?'top':field.endsWith('Bottom')?'bottom':field.endsWith('Left')?'left':field.endsWith('Right')?'right':'';
   const position=gap?{left:'50%',top:'50%',transform:'translate(-50%,-50%)'}:side==='top'?{left:'50%',top:0,transform:'translateX(-50%)'}:side==='bottom'?{left:'50%',bottom:0,transform:'translateX(-50%)'}:side==='left'?{left:0,top:'50%',transform:'translateY(-50%)'}:side==='right'?{right:0,top:'50%',transform:'translateY(-50%)'}:{right:0,top:0};
   return <button type='button' className={'native-size-handle '+(gap?'native-spacing-handle--gap':'native-spacing-handle--box')} style={{...position,cursor:motion.axis==='x'?'ew-resize':'ns-resize'}} aria-label={`调整原生对象${label}：${hit.label}`} title={`${label} · 拖动或用方向键调整，Shift每次5px`} onPointerDown={event=>begin(event,field)} {...handlers} onKeyDown={event=>{if(gesture.current||event.ctrlKey||event.metaKey||event.altKey)return;const dx=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0,dy=event.key==='ArrowUp'?-1:event.key==='ArrowDown'?1:0,delta=(motion.axis==='x'?dx:dy)*motion.sign;if(!delta)return;event.preventDefault();event.stopPropagation();commit(nativeSpacingChange(spacingValue(field),field,delta*(event.shiftKey?5:1)));}}>{gap?(motion.axis==='x'?'↔':'↕'):(field.startsWith('padding')?'内':'外')+(motion.axis==='x'?'↔':'↕')}</button>;
  };
  const boxValue=live?.[activeBox]??spacingValue(activeBox),sideVisible=(field:BoxField)=>field.endsWith('Top')?hit.topVisible!==false:field.endsWith('Bottom')?hit.bottomVisible:field.endsWith('Left')?hit.leftVisible!==false:field.endsWith('Right')?hit.rightVisible:true;
  const boxBand=(side:'Top'|'Right'|'Bottom'|'Left',value:number,padding:boolean)=>{if(!value||!sideVisible(('margin'+side) as BoxField))return null;const amount=Math.abs(value)*scale,inside=padding||value<0,rect=side==='Top'?{left:hit.x,top:inside?hit.y:hit.y-amount,width:hit.width,height:amount}:side==='Bottom'?{left:hit.x,top:inside?hit.y+hit.height-amount:hit.y+hit.height,width:hit.width,height:amount}:side==='Left'?{left:inside?hit.x:hit.x-amount,top:hit.y,width:amount,height:hit.height}:{left:inside?hit.x+hit.width-amount:hit.x+hit.width,top:hit.y,width:amount,height:hit.height};return <div key={side} className={'native-object-box-band '+(padding?'is-padding':value<0?'is-overlap':'is-margin')} style={rect}/>;};
  const help=<div className='native-object-size-help'><div className='native-object-edit-modes' role='group' aria-label='原生对象画面编辑内容'><button type='button' aria-pressed={mode==='size'} onClick={()=>{cancel();setMode('size');setMessage('');}}>尺寸手柄</button><button type='button' aria-pressed={mode==='spacing'} onClick={()=>{cancel();setMode('spacing');setMessage('');}}>间距手柄</button>{onLocate&&<button type='button' onClick={()=>{cancel();onLocate();}}>定位当前对象</button>}</div>
   {mode==='spacing'&&<details className='native-object-spacing-options'><summary>维度与四边留白</summary><div><label>间隔手柄<select aria-label='画面间隔维度' disabled={hit.gapSupported===false} value={gapDimension} onChange={event=>{cancel();setGapDimension(event.target.value as typeof gapDimension);}}><option value='auto'>自动选择当前方向</option><option value='gap'>统一底值（独立行列优先）</option><option value='rowGap'>行间隔</option><option value='columnGap'>列间隔</option></select></label><label>留白手柄<select aria-label='画面留白维度' value={boxDimension} onChange={event=>{cancel();setBoxDimension(event.target.value as typeof boxDimension);}}><option value='auto'>自动选择独立边或上下外距</option>{boxFields.map(field=><option value={field} key={field}>{WEB_NATIVE_LAYOUT_NUMBERS[field].label}</option>)}</select></label></div></details>}
   <strong>{hit.label} · {mode==='size'?<>宽度 {live?.width??effective.width??'自动'}{(live?.width??effective.width)!==undefined?'%':''} · 最小高度 {live?.minHeight??effective.minHeight??'自动'}{(live?.minHeight??effective.minHeight)!==undefined?'px':''}</>:<>{WEB_NATIVE_LAYOUT_NUMBERS[activeGap].label} {live?.[activeGap]??spacingValue(activeGap)}px · {WEB_NATIVE_LAYOUT_NUMBERS[activeBox].label} {boxValue}px</>}</strong><span>实际 {Math.round(hit.renderedWidth)} × {Math.round(hit.renderedHeight)} px · 拖动或用方向键细调，Shift加快，Esc取消。</span><span>{mode==='size'?'高度随内容撑开；可切换间距手柄调整留白。':hit.gapSupported===false?'此对象没有可分隔的内部内容；可调整四边留白。':'彩色标记显示所选间隔与留白；松开写入一次。'}{!hit.rightVisible||!hit.bottomVisible?'对象部分被遮挡，可用“定位当前对象”重新居中。':''}</span><span role='status'>{message}</span></div>;
  return <><div className='native-object-sizing-canvas' role='group' aria-label={'画面调整原生对象尺寸：' + hit.label}>
    {mode==='spacing'&&<>{activeBox==='marginBlock'?<>{boxBand('Top',boxValue,false)}{boxBand('Bottom',boxValue,false)}</>:boxBand(activeBox.endsWith('Top')?'Top':activeBox.endsWith('Bottom')?'Bottom':activeBox.endsWith('Left')?'Left':'Right',boxValue,activeBox.startsWith('padding'))}{hit.gapMarkers?.filter(rect=>activeGap==='gap'||rect.axis===undefined||rect.axis===(activeGap==='columnGap'?'x':'y')).map((rect,index)=><div key={index} className='native-object-gap-band' style={{left:rect.x,top:rect.y,width:rect.width,height:rect.height}}/>)}</>}
    <div className='native-object-size-outline' style={{left: hit.x, top: hit.y, width: hit.width, height: hit.height}}>
      <span className='native-object-size-label'>{hit.label} · {device === 'mobile' ? '手机覆盖' : '共用'}</span>
      {mode==='size'?<>{hit.rightVisible && handle('width', '宽度', '↔')}{hit.bottomVisible && handle('height', '最小高度', '↕')}{hit.rightVisible && hit.bottomVisible && hit.width >= 56 && hit.height >= 56 && handle('both', '尺寸', '↘')}</>:<>{hit.gapSupported!==false&&spacingHandle(activeGap)}{sideVisible(activeBox)&&spacingHandle(activeBox)}</>}
    </div>
  </div>{helpHost?.current ? createPortal(help, helpHost.current) : help}</>;
}
