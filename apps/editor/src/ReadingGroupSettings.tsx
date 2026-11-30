import { ReadingStyleSelectionFields } from "./ReadingStyleSelectionFields";
import { DEFAULT_WEB_READING_STYLE_SELECTION, webReadingStyleSelectionActive, type WebReadingStyleSelection } from "@world-studio/project-domain";
import { useState } from "react";
import { restrictReadingGroup } from './reading-group-bundle';
import { applyWebReadingGroup, captureWebReadingGroup, isWebReadingGroupPresets, WEB_READING_GROUP_PART_LABELS, WEB_READING_TARGETS, WEB_READING_OBJECT_LABELS, type WebReadingObjectTarget, type WebReadingGroupPart, type WebPlayerSkin, type WebReadingGroupPreset } from "@world-studio/project-domain";
const defaultParts: readonly WebReadingGroupPart[] = ['style','motion','content','base','options'];
export function ReadingGroupSettings({skin,onChange,onEditRecipe,onCompareGroups}:{skin:WebPlayerSkin;onChange:(skin:WebPlayerSkin)=>void;
  onEditRecipe?:((group:WebReadingGroupPreset,trigger:HTMLButtonElement)=>void)|undefined;
  onCompareGroups?:((group:WebReadingGroupPreset,trigger:HTMLButtonElement)=>void)|undefined;
}) {
  const library=skin.readingGroupPresets ?? [];
  const [name,setName]=useState(library[0]?.name ?? "我的对话组合"),[selection,setSelection]=useState(""),[targets,setTargets]=useState<readonly WebReadingObjectTarget[]>(WEB_READING_TARGETS),[partOverride,setParts]=useState<readonly WebReadingGroupPart[]>(),[mergeOverride,setMerge]=useState<boolean>(),[message,setMessage]=useState("");
  const [query,setQuery]=useState('');
  const [styleSelection,setStyleSelection]=useState<WebReadingStyleSelection>(DEFAULT_WEB_READING_STYLE_SELECTION);
  const selected=library.find(row=>row.id === selection) ?? library[0], duplicate=library.some(row=>row.name === name.trim()), renameConflict=library.some(row=>row.id !== selected?.id && row.name === name.trim());
  const parts=partOverride??(selected?.recipe ? selected.scope!.parts : defaultParts), merge=mergeOverride??selected?.recipe?.merge??false;
  const matches=library.filter(row=>row.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const allowedTargets=selected?.scope?.targets??WEB_READING_TARGETS, activeTargets=targets.filter(target=>allowedTargets.includes(target));
  const currentValid=isWebReadingGroupPresets([captureWebReadingGroup(skin,"readinggroup_check","当前组合")]);
  const applicable=(part:WebReadingGroupPart)=>(!selected?.scope||selected.scope.parts.includes(part))&&(part === "options"?activeTargets.some(target=>["choicePrompt","choice","choiceNumber"].includes(target)):part === "placement"?activeTargets.includes("dialogue"):part === "content"?activeTargets.some(target=>["indicator","choicePrompt","choiceNumber"].includes(target)):part === "base"?activeTargets.some(target=>["dialogue","text","name","choice"].includes(target)):activeTargets.length > 0);
  const effectiveParts=parts.filter(applicable).filter(part=>part !== "style" || webReadingStyleSelectionActive(styleSelection,activeTargets,true));
  const save=()=>{if(!currentValid || !name.trim() || duplicate || library.length >= 8)return; const id=`readinggroup_${crypto.randomUUID().replaceAll("-","")}`;onChange({...skin,readingGroupPresets:[...library,captureWebReadingGroup(skin,id,name)]});setSelection(id);setMessage("已保存整组配置；应用外观后随工程保存，当前页面对象保持独立。");};
  return <section className="reading-group-editor" aria-label="对话组合样式库">
    <p>把七类阅读对象一起保存，再按需要套用。包含局部外观、文字与动效、提示、基础排版及桌面／手机窗体位置。继承的全局配色与字体继续跟随作品，角色头像和剧情保持当前作品配置。</p>
    <label>对话组合名称<input type="text" aria-label="对话组合名称" value={name} maxLength={48} onChange={event=>setName(event.target.value)} /></label>
    <button type="button" disabled={!currentValid || !name.trim() || duplicate || library.length >= 8} onClick={save}>保存为新对话组合</button>
    {!currentValid && <p role="alert">当前阅读或位置参数尚未完成，请先修正后保存组合。</p>}
    {duplicate && <small>名称已存在，可修改名称另存，或更新所选组合。</small>}
    <small>{library.length}/8 份组合。只保存库不会改变页面。</small>
    {library.length > 0 ? <>
      <label>查找对话组合<input type="search" aria-label="查找对话组合" value={query} onChange={event=>setQuery(event.target.value)} /></label>
      {matches.length === 0 && <small role="status">没有匹配的组合，当前选中项仍可编辑。</small>}
      <label>选择对话组合<select aria-label="选择对话组合" value={selected!.id} onChange={event=>{
        const next=library.find(row=>row.id===event.target.value)!;
        setSelection(next.id);setName(next.name);setMessage('');
        if(next.recipe||selected?.recipe){setParts(undefined);setTargets(WEB_READING_TARGETS);setMerge(undefined);}
      }}>{library.filter(row=>row.id===selected!.id||matches.includes(row)).map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <div className="reading-group-summary"><strong>▤ {selected!.name}</strong><small>{allowedTargets.length}类对象 · {selected!.recipe ? `${Object.values(selected!.recipe.fields).reduce((sum,fields)=>sum+(fields?.length??0),0)} 个配方字段` : `${selected!.objects.text?.emphasis?.length ?? 0}条重点词 · ${selected!.placement.mobile ? '独立手机位置' : '手机安全位置'}`}</small></div>
      <div className="reading-bundle-actions">
        {selected!.recipe && onEditRecipe && <button type="button" onClick={event=>onEditRecipe(selected!,event.currentTarget)}>编辑配方或另存变体</button>}
        {library.length > 1 && onCompareGroups && <button type="button" onClick={event=>onCompareGroups(selected!,event.currentTarget)}>对照两套工程组合</button>}
      </div>
      <fieldset className="reading-group-options reading-group-targets"><legend>套用哪些对象</legend>{allowedTargets.map(target=><label className="reading-text-check" key={target}><input type="checkbox" aria-label={`组合对象：${WEB_READING_OBJECT_LABELS[target]}`} checked={targets.includes(target)} onChange={event=>setTargets(event.target.checked?[...targets,target]:targets.filter(row=>row !== target))}/>{WEB_READING_OBJECT_LABELS[target]}</label>)}</fieldset>
      <fieldset className="reading-group-options"><legend>套用哪些参数</legend>{Object.entries(WEB_READING_GROUP_PART_LABELS).map(([key,label])=><label className="reading-text-check" key={key}><input type="checkbox" aria-label={`组合参数：${label}`} disabled={!applicable(key as WebReadingGroupPart)} checked={applicable(key as WebReadingGroupPart) && parts.includes(key as WebReadingGroupPart)} onChange={event=>setParts(event.target.checked?[...parts,key as WebReadingGroupPart]:parts.filter(row=>row !== key))}/>{label}</label>)}</fieldset>
      {parts.includes("style") && <ReadingStyleSelectionFields prefix="组合样式" includeWindowImages value={styleSelection} targets={activeTargets} onChange={setStyleSelection} />}
      <small>位置默认不套用；勾选对白窗体后可选择。保留附加组件，只替换窗体与操作区的位置。不适用的类别随对象选择自动停用。</small>
      <label>组合套用方式<select aria-label="组合套用方式" value={merge?"merge":"replace"} onChange={event=>setMerge(event.target.value === "merge")}><option value="replace">替换所选类别（含继承关系）</option><option value="merge">仅叠加已设置的参数</option></select></label>
      <p role="status">将套用{activeTargets.length}类对象、{effectiveParts.length}类参数。对象：{activeTargets.map(target=>WEB_READING_OBJECT_LABELS[target]).join("、") || "未选择"}。参数：{effectiveParts.map(part=>WEB_READING_GROUP_PART_LABELS[part]).join("、") || "未选择"}。{merge?"未设置的字段保留当前值。":"组合中未设置的所选字段恢复继承。"}套用后可在真实预览查看，整次操作可以撤销。</p>
      <button type="button" disabled={!activeTargets.length || !effectiveParts.length} onClick={()=>{onChange(applyWebReadingGroup(skin,selected!,activeTargets,effectiveParts,merge,styleSelection));setMessage(`已套用“${selected!.name}”的所选部分；可继续调参、撤销，再应用到工程。`);}}>套用所选组合部分</button>
      <details><summary>更新名称与管理组合</summary><p>使用上方名称重命名，组合参数与取用配方保持原样。</p>
        <button type="button" disabled={!name.trim() || renameConflict || name.trim()===selected!.name} onClick={()=>{
          onChange({...skin,readingGroupPresets:library.map(row=>row.id===selected!.id?{...row,name:name.trim()}:row)});setMessage('已重命名所选组合。');
        }}>重命名所选对话组合</button>
        {!selected!.recipe && <button type="button" disabled={!currentValid || !name.trim() || renameConflict} onClick={()=>{onChange({...skin,readingGroupPresets:library.map(row=>row.id === selected!.id?(row.scope?restrictReadingGroup(captureWebReadingGroup(skin,row.id,name),row.scope):captureWebReadingGroup(skin,row.id,name)):row)});setMessage("已更新组合名称与配置，其他页面实例保持独立。");}}>更新所选对话组合</button>}
        <button type="button" onClick={()=>{onChange({...skin,readingGroupPresets:library.filter(row=>row.id !== selected!.id)});setMessage("已从库中移除组合，当前页面保持原样；可撤销。");}}>删除所选对话组合</button></details>
    </> : <p>先把当前对话保存为组合，再选择要复用的对象与参数。</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
