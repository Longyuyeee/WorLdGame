import {useLayoutEffect,useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import {WEB_NATIVE_CONTENT_NUMBERS,webNativeStyleFieldValues,type WebNativeObjectStyle,type WebNativePartAppearance} from '@world-studio/project-domain';
import {NATIVE_BATCH_LAYOUT_FIELDS,NATIVE_BATCH_NUMBER_STYLES,nativeObjectFieldLabel,type NativeBatchChange} from './native-object-batch';
import {captureNativeStyleRecipe} from './native-object-styles';

type ValueText=(value:unknown,label:string,key:string)=>string;

function numericRange(key:string){
  const [area,scope,field]=key.split('.');
  if(area==='layout'||area==='mobileLayout')return NATIVE_BATCH_LAYOUT_FIELDS[scope as keyof typeof NATIVE_BATCH_LAYOUT_FIELDS];
  if(area==='content'||area==='mobileContent')return WEB_NATIVE_CONTENT_NUMBERS[field as keyof typeof WEB_NATIVE_CONTENT_NUMBERS];
  return NATIVE_BATCH_NUMBER_STYLES[field as keyof typeof NATIVE_BATCH_NUMBER_STYLES];
}

export function NativeStyleRecipeCapture({changes,focused,disabled,valueText,onSave,defaultName='',title='把候选改动保存为配方'}:{
  changes:readonly NativeBatchChange[];focused:string;disabled:boolean;valueText:ValueText;
  onSave:(id:string,name:string,values:Record<string,unknown>)=>void;defaultName?:string;title?:string;
}){
  const [target,setTarget]=useState(''),[name,setName]=useState(defaultName),[excluded,setExcluded]=useState<readonly string[]>([]);
  const row=changes.find(change=>change.id===target)??changes.find(change=>change.id===focused)??changes[0];
  if(!row)return null;
  const fields=row.fields.filter(field=>!excluded.includes(field.key));
  return <details className='native-style-recipe'>
    <summary>{title}</summary>
    <p>从一个对象取值，可只保存部分改动。保存配方后可在同类对象上取用。</p>
    <label>取值对象<select value={row.id} onChange={event=>{setTarget(event.target.value);setExcluded([]);}}>
      {changes.map(change=><option key={change.id} value={change.id}>{change.label}</option>)}
    </select></label>
    <ul>{row.fields.map(field=><li key={field.key}><label><input type='checkbox' checked={!excluded.includes(field.key)} onChange={event=>setExcluded(event.target.checked?excluded.filter(key=>key!==field.key):[...excluded,field.key])}/>{field.label} · {valueText(field.after,field.label,field.key)}</label></li>)}</ul>
    <label>原生配方名称<input maxLength={80} value={name} onChange={event=>setName(event.target.value)}/></label>
    <button type='button' disabled={disabled||!name.trim()||!fields.length} onClick={()=>onSave(row.id,name,Object.fromEntries(fields.map(field=>[field.key,field.after])))}>保存原生配方</button>
  </details>;
}

export function NativeStyleRecipeEditor({style,current,targetLabel,disabled,valueText,onDraft,onSave,onCancel,actionHost}:{
  style:WebNativeObjectStyle;current?:WebNativePartAppearance|undefined;targetLabel?:string|undefined;disabled:boolean;valueText:ValueText;
  onDraft:(draft:WebNativeObjectStyle|undefined)=>void;onSave:(draft:WebNativeObjectStyle,copy:boolean)=>void;onCancel:()=>void;
  actionHost?:HTMLElement|null;
}){
  const stored=useMemo(()=>webNativeStyleFieldValues(style),[style]),authored=useMemo(()=>webNativeStyleFieldValues(current),[current]);
  const [values,setValues]=useState<Record<string,unknown>>(()=>Object.fromEntries(style.recipe!.fields.map(key=>[key,stored[key]])));
  const [numbers,setNumbers]=useState<Record<string,string>>({});
  const [name,setName]=useState(style.name),[copyName,setCopyName]=useState((style.name.slice(0,75)+' · 变体').slice(0,80));
  const {draft,error}=useMemo(()=>{
    try{return {draft:captureNativeStyleRecipe(style.part,style.id,name,values),error:''};}
    catch(cause){return {draft:undefined,error:(cause as Error).message};}
  },[style,name,values]);
  useLayoutEffect(()=>{onDraft(draft);return()=>onDraft(undefined);},[onDraft,draft]);
  const setField=(key:string,value:unknown)=>{
    setValues(previous=>({...previous,[key]:value}));
    setNumbers(previous=>{const next={...previous};delete next[key];return next;});
  };
  const keys=[...new Set([...style.recipe!.fields,...Object.keys(values)])],addable=Object.keys(authored).filter(key=>!keys.includes(key));
  const actions=<div className='native-style-recipe-actions'>
    <button type='button' onClick={onCancel}>返回取用</button>
    <button type='button' disabled={disabled||!draft} onClick={()=>{if(draft)onSave(draft,false);}}>更新原生配方</button>
    <label>变体名称<input aria-label='变体名称' maxLength={80} value={copyName} onChange={event=>setCopyName(event.target.value)}/></label>
    <button type='button' disabled={disabled||!draft||!copyName.trim()} onClick={()=>{if(draft)onSave({...draft,name:copyName.trim()},true);}}>另存原生配方变体</button>
  </div>;
  return <section className='native-style-recipe' aria-label='编辑原生配方'>
    <p>调整候选后在右侧比较画面。保存后只更新库；已采用的对象可继续单独编辑。</p>
    <label>配方名称<input aria-label="配方名称" maxLength={80} value={name} onChange={event=>setName(event.target.value)}/></label>
    <ul>{keys.map(key=>{
      const label=nativeObjectFieldLabel(key),enabled=Object.hasOwn(values,key),value=values[key],range=numericRange(key);
      const color=/\.(color|background|borderColor)$/u.test(key),text=/\.(text|prefix|suffix)$/u.test(key);
      return <li key={key}><label><input type='checkbox' checked={enabled} onChange={event=>{
        if(event.target.checked)setField(key,Object.hasOwn(authored,key)&&!style.recipe!.fields.includes(key)?authored[key]:stored[key]);
        else setValues(previous=>{const next={...previous};delete next[key];return next;});
      }}/>{label}</label>{enabled&&<div>
        <small>{valueText(value,label,key)}</small>
        {range&&<input type='number' min={range.min} max={range.max} step={1} placeholder={`${range.min}–${range.max}`} aria-label={'配方'+label+'取值'} value={numbers[key]??(typeof value==='number'?value:'')} onChange={event=>{
          const raw=event.target.value;
          setField(key,raw.trim()?Number(raw):NaN);
          setNumbers(previous=>({...previous,[key]:raw}));
        }}/>}
        {color&&<div className='native-batch-color native-recipe-color'>
          <input type='color' aria-label={'配方'+label+'色板'} value={typeof value==='string'&&/^#[a-f\d]{6}$/iu.test(value)?value:'#7155b6'} onChange={event=>setField(key,event.target.value)}/>
          <input aria-label={'配方'+label+'取值'} value={typeof value==='string'?value:''} placeholder='如 #7155b6' onChange={event=>setField(key,event.target.value)}/>
        </div>}
        {text&&<input aria-label={'配方'+label+'取值'} maxLength={key.endsWith('.text')?200:80} value={typeof value==='string'?value:''} onChange={event=>setField(key,event.target.value)}/>}
        <div className='native-style-recipe-actions'>
          {style.recipe!.fields.includes(key)&&<button type='button' onClick={()=>setField(key,stored[key])}>库中取值</button>}
          {Object.hasOwn(authored,key)&&<button type='button' title={targetLabel} onClick={()=>setField(key,authored[key])}>对象取值</button>}
          <button type='button' onClick={()=>setField(key,undefined)}>恢复继承</button>
        </div>
      </div>}</li>;
    })}</ul>
    {!!addable.length&&<label>从「{targetLabel}」添加字段<select value='' onChange={event=>{const key=event.target.value;if(key)setField(key,authored[key]);}}><option value=''>选择对象已单独设置的字段</option>{addable.map(key=><option key={key} value={key}>{nativeObjectFieldLabel(key)}</option>)}</select></label>}
    {error&&<p role='alert'>{error} 画面暂用原配方。</p>}
    {actionHost?createPortal(actions,actionHost):actions}
  </section>;
}
