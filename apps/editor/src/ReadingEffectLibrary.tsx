import { useReadingReuseView } from "./reading-reuse-view";
import { useRef, useState } from "react";
import { WEB_READING_EFFECT_PRESET_LIMIT, captureWebReadingTextEffect,captureWebReadingEmphasisStyle,applyWebReadingTextEffect,isWebReadingEffectPresets,WEB_READING_TEXT_EFFECT_PART_LABELS,type WebReadingEffectPreset,type WebReadingObject,type WebReadingEmphasisRule,type WebReadingTextEffectPart } from "@world-studio/project-domain";
import { applyReadingEffectFields,applyWordEffectFields,READING_EFFECT_FIELDS,TEXT_EFFECT_FIELDS,WORD_EFFECT_FIELDS,readingEffectChanges,type ReadingEffectField,type WordEffectField,type ReadingObjectPreview } from "./reading-effect-selection";
import { ReadingReuseComparison } from "./ReadingReuseComparison";
import { ReadingTextParameterPicker } from "./ReadingTextParameterPicker";
import { ReadingTextPresetEditor } from "./ReadingTextPresetEditor";
import type { ReadingTextPresetPreview } from "./ReadingTextPresetPreview";
import type { ReadingPartFontOption } from "./ReadingRevealPartAppearance";
import {
  availableReadingTextParameterFields, hasReadingTextParameters, READING_TEXT_PARAMETER_SETTINGS, readingTextParameterValue, takeReadingTextParameters,
  type ReadingTextParameterSelections,
} from "./reading-text-parameter-reuse";

type TextTakeMode = "groups" | "fields" | "entrance" | "reveal" | "textMotion";

const configuredGroups=(row:WebReadingEffectPreset|undefined):readonly WebReadingTextEffectPart[]=>row?.kind === "text"?(Object.keys(WEB_READING_TEXT_EFFECT_PART_LABELS) as WebReadingTextEffectPart[]).filter(part=>part !== "emphasis" && row.value[part] !== undefined):[];
function EffectSwatch({row}:{row:WebReadingEffectPreset}){
 const style=row.kind === "text"?row.value.typography:undefined,word=row.kind === "emphasis"?row.value:undefined,motion=row.kind === "text"?row.value.textMotion:row.kind === "emphasis"?row.value.motion:undefined;
 const entrance = row.kind === "text" ? row.value.textEntrance : undefined;
 const description = entrance ? `整段入场 · ${entrance.duration}ms${entrance.delay ? ` · 等待 ${entrance.delay}ms` : ""}`
  : motion ? `${{none:"静止",wave:"波浪",float:"浮动",shake:"轻颤",glow:"柔光"}[motion.effect]} · ${motion.period}ms`
  : row.kind === "text" && row.value.reveal ? `${row.value.reveal.interval}ms / 字` : "文字外观";
 return <span className="reading-effect-swatch" aria-hidden="true"><span style={{color:word?.color ?? "#775b9c",background:word?.background,fontWeight:word?.bold?700:500,textDecoration:word?.underline?"underline":undefined,WebkitTextStroke:style?.stroke?`${style.stroke.width}px ${style.stroke.color}`:undefined,textShadow:style?.shadow?`${style.shadow.x}px ${style.shadow.y}px ${style.shadow.blur}px ${style.shadow.color}`:undefined}}>雨后的光</span><small>{description}</small></span>;
}
export function ReadingEffectLibrary({ library, onLibraryChange, object, onObjectChange, word, onWordChange, onPreview, presetPreview,
  sample = "雨停了，窗外亮起一束温柔的光。", fonts }: {
  library: readonly WebReadingEffectPreset[];
  onLibraryChange: (library: readonly WebReadingEffectPreset[]) => void;
  object: WebReadingObject;
  onObjectChange: (object: WebReadingObject) => void;
  word?: WebReadingEmphasisRule;
  onWordChange?: (word: WebReadingEmphasisRule) => void;
  onPreview?: ReadingObjectPreview | undefined;
  presetPreview?: ReadingTextPresetPreview | undefined;
  sample?: string;
  fonts?: readonly ReadingPartFontOption[] | undefined;
}) {
 const kind=word?"emphasis":"text",label=word?"重点词":"正文",rows=library.filter(row=>row.kind === kind);
 const scope=`${kind}:${word?.id ?? "body"}`;
 const [selection,setSelection]=useReadingReuseView(`${scope}:selected`,""),[name,setName]=useReadingReuseView(`${scope}:name`,rows[0]?.name ?? (word?"我的重点词表现":"我的文字表现")),[parts,setParts]=useReadingReuseView<readonly WebReadingTextEffectPart[]>(`${scope}:groups`,configuredGroups(rows[0])),[message,setMessage]=useReadingReuseView(`${scope}:message`,"");
 const [mode,setMode]=useReadingReuseView<TextTakeMode>(`${scope}:mode`,"groups"),[fields,setFields]=useReadingReuseView<readonly ReadingEffectField[]>(`${scope}:fields`,["stroke","shadow"]),[wordFields,setWordFields]=useReadingReuseView<readonly WordEffectField[]>(`${scope}:word-fields`,Object.keys(WORD_EFFECT_FIELDS) as WordEffectField[]),[keep,setKeep]=useReadingReuseView(`${scope}:keep`,false),[query,setQuery]=useReadingReuseView(`${scope}:query`,"");
 const [textParameters, setTextParameters] = useReadingReuseView<ReadingTextParameterSelections>(`${scope}:text-parameters`, {});
 const [editorOpen, setEditorOpen] = useState(false);
 const editButton = useRef<HTMLButtonElement>(null);
 const closeEditor = () => {
   setEditorOpen(false);
   requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }));
 };
 const selected=rows.find(row=>row.id === selection) ?? rows[0];
 const textSource = selected?.kind === "text" ? selected.value : undefined;
 const requestedGroup = mode === "entrance" ? "textEntrance" : mode === "reveal" || mode === "textMotion" ? mode : undefined;
 const group = requestedGroup && hasReadingTextParameters(textSource, requestedGroup) ? requestedGroup : undefined;
 const activeMode = requestedGroup && !group ? "groups" : mode;
 const sourceFields = group ? availableReadingTextParameterFields(textSource, group) : [];
 const available = group && hasReadingTextParameters(object, group) ? availableReadingTextParameterFields(object, group, sourceFields) : sourceFields;
 const picked = group ? (textParameters[group] ?? READING_TEXT_PARAMETER_SETTINGS[group].defaultFields).filter(field=>available.includes(field)) : [];
 const resetPreview=()=>onPreview?.(undefined),select=(id:string)=>{const row=rows.find(row=>row.id === id)!;setSelection(id);setName(row.name);setParts(configuredGroups(row));setMessage("");resetPreview();};
 const snapshot=(id:string,presetName:string):WebReadingEffectPreset=>word?{id,name:presetName,kind:"emphasis",value:captureWebReadingEmphasisStyle(word)}:{id,name:presetName,kind:"text",value:captureWebReadingTextEffect(object)};
 const valid=isWebReadingEffectPresets([snapshot("readingfx_validation","效果")]),duplicate=rows.some(row=>row.name === name.trim()),conflict=rows.some(row=>row.id !== selected?.id && row.name === name.trim());
 const asObject=(value:WebReadingEmphasisRule)=>({...object,emphasis:(object.emphasis ?? []).map(row=>row.id === value.id?value:row)});
 let result:WebReadingObject|undefined,source=object,error="",nextWord:WebReadingEmphasisRule|undefined;
 if(selected)try{if(selected.kind === "text"){
   source=applyWebReadingTextEffect(object,selected.value,Object.keys(WEB_READING_TEXT_EFFECT_PART_LABELS) as WebReadingTextEffectPart[]);
   if(group) {
     const title = READING_TEXT_PARAMETER_SETTINGS[group].label;
     if(!picked.length) throw Error(`请至少选择一项${title}参数。`);
     if(!hasReadingTextParameters(object,group)) throw Error(`当前${title}处于关闭或继承状态。可按效果组取用来开启。`);
     result=takeReadingTextParameters(object,selected.value,group,picked);
   } else if(activeMode === "fields")result=applyReadingEffectFields(object,selected.value,fields,"text",keep);
   else {if(!parts.length)throw Error("请至少选择一组文字效果。");result=applyWebReadingTextEffect(object,selected.value,parts);}
 }else if(selected.kind === "emphasis" && word){source=asObject(applyWordEffectFields(word,selected.value,Object.keys(WORD_EFFECT_FIELDS) as WordEffectField[]));nextWord=applyWordEffectFields(word,selected.value,wordFields,keep);result=asObject(nextWord);}}catch(e){error=(e as Error).message;}
 const changes=result?readingEffectChanges(object,result):[];
 return <section className="reading-effect-library" aria-label={`${label}效果库`}>
  <p>{word?"为当前词选择外观和动效；匹配文字、范围、启停与规则顺序保留。":"选择来源后按组或按参数取用，先对照和静音试看；正文内容、字体与其他对象保持。"}</p>
  <details className="reading-effect-save" open={!rows.length}><summary>保存当前{label}效果</summary><label>{label}效果名称<input type="text" aria-label={`${label}效果名称`} maxLength={48} value={name} onChange={event=>setName(event.target.value)}/></label>
  <button type="button" disabled={!valid || !name.trim() || duplicate || library.length>=WEB_READING_EFFECT_PRESET_LIMIT} onClick={()=>{const id=`readingfx_${crypto.randomUUID().replaceAll("-","")}`;const row=snapshot(id,name.trim());onLibraryChange([...library,row]);setParts(configuredGroups(row));setSelection(id);setMessage("已存入工程效果库；应用外观后随工程保存。当前对象与库保持独立。");}}>保存{label}效果预设</button>
  {!valid && <small>先为当前{word?"词语":"正文"}设置有效的外观与动效，再保存。</small>}{duplicate && <small>名称已存在，可修改名称另存或更新所选预设。</small>}</details>
  {selected && <><details className="reading-effect-gallery"><summary>浏览与查找效果 · {rows.length}份</summary><label>查找效果<input type="search" aria-label={`搜索${label}效果`} value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="reading-effect-cards" role="group" aria-label={`${label}效果视觉选择`}>{rows.filter(row=>row.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map(row=><button type="button" key={row.id} aria-label={`选择${label}效果：${row.name}`} aria-pressed={selected.id === row.id} onClick={()=>select(row.id)}><EffectSwatch row={row}/><strong>{row.name}</strong></button>)}</div><small>静态文字装饰示意；运动、出现节奏及重点词匹配请看真实播放器。</small></details>
    <label>选择{label}效果预设<select aria-label={`选择${label}效果预设`} value={selected.id} onChange={event=>select(event.target.value)}>{rows.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label><EffectSwatch row={selected}/>
    {selected.kind === "text" && <button ref={editButton} type="button" aria-haspopup="dialog" onClick={() => {
      resetPreview(); setEditorOpen(true);
    }}>编辑所选正文预设</button>}
    {selected.kind === "text" && <label>如何取用<select aria-label="正文效果取用方式" value={activeMode} onChange={e=>{setMode(e.target.value as TextTakeMode);resetPreview();}}>
      <option value="groups">按效果组取用</option><option value="fields">自选细分参数</option>
      <option value="entrance" disabled={!hasReadingTextParameters(textSource,"textEntrance")}>逐项取用整段入场</option>
      <option value="reveal" disabled={!hasReadingTextParameters(textSource,"reveal")}>逐项取用逐字节奏</option>
      <option value="textMotion" disabled={!hasReadingTextParameters(textSource,"textMotion")}>逐项取用连续动效</option>
    </select></label>}
    {group ? <ReadingTextParameterPicker group={group} fields={available} picked={picked} formatValue={field=>readingTextParameterValue(textSource,group,field)}
      onChange={value=>{setTextParameters({...textParameters,[group]:value});resetPreview();}}/>
    : selected.kind === "text" && activeMode === "groups"?<fieldset className="reading-group-options"><legend>套用哪些文字效果</legend>{Object.entries(WEB_READING_TEXT_EFFECT_PART_LABELS).map(([key,title])=><label className="reading-text-check" key={key}><input type="checkbox" aria-label={`正文预设参数：${title}`} checked={parts.includes(key as WebReadingTextEffectPart)} onChange={event=>{setParts(event.target.checked?[...parts,key as WebReadingTextEffectPart]:parts.filter(part=>part !== key));resetPreview();}}/>{title}</label>)}</fieldset>:<>
    <fieldset className="reading-effect-field-grid"><legend>只取用勾选参数</legend>{selected.kind === "text"?TEXT_EFFECT_FIELDS.map(key=><label className="reading-text-check" key={key}><input type="checkbox" aria-label={`正文取用参数：${READING_EFFECT_FIELDS[key]}`} checked={fields.includes(key)} onChange={e=>{setFields(e.target.checked?[...fields,key]:fields.filter(p=>p !== key));resetPreview();}}/>{READING_EFFECT_FIELDS[key]}</label>):(Object.entries(WORD_EFFECT_FIELDS) as [WordEffectField,string][]).map(([key,title])=><label className="reading-text-check" key={key}><input type="checkbox" aria-label={`重点词取用参数：${title}`} checked={wordFields.includes(key)} onChange={e=>{setWordFields(e.target.checked?[...wordFields,key]:wordFields.filter(p=>p !== key));resetPreview();}}/>{title}</label>)}</fieldset>
    <label className="reading-text-check"><input type="checkbox" aria-label={`${label}只叠加已设置参数`} checked={keep} onChange={e=>{setKeep(e.target.checked);resetPreview();}}/>只叠加来源已设置参数</label><small>未勾选参数保留。未设置的所选项默认恢复继承；目标未配置整组时，以编辑器默认参数补齐，不复制其他来源值。只借周期不会开启原本静止的动效。</small></>}
    <small>{word?`将应用到“${word.phrase || "当前重点词"}”。`:group
      ?"未勾选的参数沿用当前设置。"
      :"默认勾选来源包含的效果组；可自行调整。重点词会带入来源词语，默认不取用。"}</small>
    <ReadingReuseComparison current={object} source={source} result={result} error={error} label={selected.name} onPreview={onPreview}/>
    <button type="button" disabled={!result || !changes.length} onClick={()=>{if(!result)return;resetPreview();if(selected.kind === "text")onObjectChange(result);else if(nextWord)onWordChange?.(nextWord);setMessage(`已套用“${selected.name}”，可调参、重播或撤销。`);}}>使用{label}效果预设</button>
    <details><summary>更新名称与管理效果</summary><label>预设名称<input aria-label={`${label}预设新名称`} maxLength={48} value={name} onChange={e=>setName(e.target.value)}/></label><button type="button" disabled={!valid || !name.trim() || conflict} onClick={()=>{resetPreview();onLibraryChange(library.map(row=>row.id === selected.id?snapshot(row.id,name.trim()):row));setMessage("已更新名称与效果，已使用的对象保持独立。");}}>更新所选{label}效果</button><button type="button" onClick={()=>{resetPreview();onLibraryChange(library.filter(row=>row.id !== selected.id));setMessage("已移除预设，当前对象保持原样；可撤销。");}}>删除所选{label}效果</button></details>
  </>}
  {editorOpen && selected?.kind === "text" && <ReadingTextPresetEditor preset={selected} library={library} onLibraryChange={onLibraryChange}
    object={object} preview={presetPreview} sample={sample} fonts={fonts} onClose={closeEditor} onSave={(next, row) => {
      onLibraryChange(next);
      setSelection(row.id);
      setName(row.name);
      setParts(configuredGroups(row));
      setMessage(`已保存「${row.name}」。`);
      closeEditor();
    }}/>}
  <small>工程文字效果库共{library.length}/{WEB_READING_EFFECT_PRESET_LIMIT}份，可随皮肤配置或素材包复用。</small>{message && <p role="status">{message}</p>}
 </section>;
}
