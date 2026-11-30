import {ObjectEditingTaskBar,type ObjectEditingTask} from './ObjectEditingTaskBar';
import { ReadingEnsembleDialog } from "./ReadingEnsembleDialog";
import { ChoiceOptionCustomizer } from "./ChoiceOptionCustomizer";
import type { AssetLibraryReader } from "./asset-library-card";
import { ReadingNativeMotionSettings } from "./ReadingNativeMotionSettings";
import { WEB_READING_MOTION_WHEN, WEB_CHOICE_MOTION_WHEN, webReadingObjectHasNativeMotion } from "@world-studio/project-domain";
import { webPlayerFontAssets } from "@world-studio/project-domain";
import { ReadingReuseViewContext } from "./reading-reuse-view";
import { applyReadingEffectFields,readingMotionFields,type ReadingEffectField,type ReadingObjectPreview } from "./reading-effect-selection";
import { ReadingObjectPresetPreview } from "./ReadingObjectPresetPreview";
import { ReadingObjectReuseOptions, readingObjectPartApplies } from "./ReadingObjectReuseOptions";
import { DEFAULT_WEB_READING_STYLE_SELECTION, webReadingStyleSelectionActive, type WebReadingStyleSelection } from "@world-studio/project-domain";
import { ReadingGroupSettings } from "./ReadingGroupSettings";
import { ReadingGroupPositionSettings } from "./ReadingGroupPositionSettings";
import type { LayoutDevice } from "./player-layout-edit";
import { applyWebReadingObjectParts, type WebReadingPart } from "@world-studio/project-domain";
import { ReadingChoiceMotionSettings } from "./ReadingChoiceMotionSettings";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import { ReadingObjectContentSettings } from "./ReadingObjectContentSettings";
import { ReadingTextEffectSettings, type ReadingTextMode } from "./ReadingTextEffectSettings";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { WEB_READING_OBJECT_LABELS, defaultWebPlayerSkinTemplate, webReadingObjectComponent, type CanonicalProject, type WebPlayerSkin, type WebReadingObject, type WebReadingObjectTarget, type WebLayoutVisualState, type WebReadingGroupPreset } from "@world-studio/project-domain";
import { LayoutComponentStyleSettings, LAYOUT_STATE_LABELS } from "./LayoutComponentStyleSettings";
import { PlayerSkinTemplateSettings } from "./PlayerSkinTemplateSettings";
import { applyReadingLook as applyLook, readingLooks as looks } from "./reading-look-presets";
import "./styles/player-reading-objects.css";

type Task = "layout" | "style" | "text" | "motion" | "feedback" | "reuse";
export interface ReadingPresetRequest {
  target: WebReadingObjectTarget;
  trigger: HTMLButtonElement;
}
const tasks = { layout: "布局与文字", style: "外观与状态", text: "文字效果", motion: "入场动效", feedback: "交互与退场", reuse: "保存与复用" } as const;
const ranges = {
  dialogue: [["对白框宽度", "width", 60, 96, 1, "%"], ["对白框不透明度", "opacity", 0, 100, 1, "%"], ["对白框圆角", "radius", 0, 40, 1, "px"], ["对白框内边距", "padding", 12, 40, 1, "px"]],
  text: [["正文基础字号", "fontSize", 16, 32, 1, "px"], ["正文行高", "lineHeight", 1.2, 2.5, .05, ""], ["正文字距", "letterSpacing", 0, .2, .01, "em"]],
  name: [["姓名字号", "nameSize", 12, 28, 1, "px"]],
  indicator: [], choicePrompt: [], choiceNumber: [],
  choice: [["选项按钮圆角", "choiceRadius", 0, 40, 1, "px"]]
} as const;
export function PlayerReadingObjectSettings({ project, skin, target, state, onSelect, onState, onChange, onAdoptPreset, onReplay, onOpenAssets, onEditLayout, onMotionPreview,onObjectPreview, projectForReadingPreview, onCustomizeChoice, presetRequest, onPresetRequestHandled, onQuickBarPreset, onSelectionPreset, onEditRecipe, onCompareGroups, reader, pageTools, device = "desktop", onDevice = () => {} }: {
  pageTools?: ReactNode;
  presetRequest?: ReadingPresetRequest | undefined;
  onPresetRequestHandled?: (()=>void) | undefined;
  onQuickBarPreset?: ((trigger:HTMLButtonElement)=>void) | undefined;
  onSelectionPreset?: ((trigger:HTMLButtonElement)=>void) | undefined;
  onEditRecipe?: ((group:WebReadingGroupPreset,trigger:HTMLButtonElement)=>void) | undefined;
  onCompareGroups?: ((group:WebReadingGroupPreset,trigger:HTMLButtonElement)=>void) | undefined;
  onCustomizeChoice?:((target:"choice"|"choiceNumber",trigger:HTMLButtonElement,startAtPresets?:boolean)=>void)|undefined;
  reader?:AssetLibraryReader|null|undefined; onObjectPreview?:ReadingObjectPreview|undefined;
  projectForReadingPreview?: ((object:WebReadingObject,target:WebReadingObjectTarget)=>CanonicalProject) | undefined;
  device?: LayoutDevice; onDevice?: (device: LayoutDevice) => void;
  onMotionPreview?: ((preview: LayoutMotionPreview | undefined) => void) | undefined;
  project: CanonicalProject; skin: WebPlayerSkin; target: WebReadingObjectTarget; state: WebLayoutVisualState;
  onSelect: (target: WebReadingObjectTarget) => void; onState: (state: WebLayoutVisualState) => void;
  onChange: (skin: WebPlayerSkin) => void; onReplay: () => void; onEditLayout: () => void; onOpenAssets?: (() => void) | undefined;
  onAdoptPreset?:((skin:WebPlayerSkin)=>void)|undefined;
}) {
  const reuseView=useRef(new Map<string,unknown>());
  const sampleText = useMemo(() => { const rows = project.scenes.flatMap(scene => project.scripts[scene.id]?.statements ?? []), row = rows.find(row => row.kind === "dialogue") ?? rows.find(row => row.kind === "narration"); return typeof row?.text === "string" ? row.text : "雨停了，窗外亮起一束温柔的光。这是一段阅读样式示例。"; }, [project.scenes, project.scripts]);
  const [ensembleOpen,setEnsembleOpen]=useState(false),ensembleEntry=useRef<HTMLButtonElement>(null);
  const [optionLooksOpen,setOptionLooksOpen] = useState<"edit"|"combination"|null>(null);
  const optionLooksEntry = useRef<HTMLButtonElement>(null);
  const [task, setTask] = useState<Task>("layout"), [presetName, setPresetName] = useState("我的阅读样式"), [message, setMessage] = useState("");
  const [reuseMode,setReuseMode] = useState<"object"|"group">("object"), [objectParts,setObjectParts] = useState<readonly WebReadingPart[]>(["style","motion","content","options"]), [objectMerge,setObjectMerge]=useState(false);
  const [motionFields,setMotionFields]=useState<Partial<Record<WebReadingObjectTarget,readonly ReadingEffectField[]>>>({});
  const [scopeOpen, setScopeOpen] = useState(false);
  const selectedMotionFields=motionFields[target] ?? readingMotionFields(target);
  const [presetPreview,setPresetPreview]=useState<string>();
  const [lookPreview, setLookPreview] = useState<typeof looks[number]>();
  const [textMode,setTextMode]=useState<ReadingTextMode>("decoration");
  const [styleSelections,setStyleSelections]=useState<Partial<Record<WebReadingObjectTarget,WebReadingStyleSelection>>>({});
  const styleSelection=styleSelections[target] ?? DEFAULT_WEB_READING_STYLE_SELECTION;
  const activeTask = (task === "feedback" && target !== "choice") || task === "text" && target === "dialogue" ? "layout" : task === "motion" && target === "text" ? "text" : task;
  const object = skin.readingObjects?.[target] ?? {}, component = webReadingObjectComponent(target, object), template = skin.template ?? defaultWebPlayerSkinTemplate();
  const update = (next: WebReadingObject,adoptPreset=false) => (adoptPreset&&onAdoptPreset?onAdoptPreset:onChange)({ ...skin, readingObjects: { ...skin.readingObjects, [target]: next } });
  const field = (key: "entrance" | "duration" | "distance", value: string | number | undefined) => { const next = { ...object, [key]: value }; if (value === undefined) delete next[key]; update(next as WebReadingObject); };
  const activeObjectParts = objectParts.filter(part => readingObjectPartApplies(part, target)
    && (part !== "style" || webReadingStyleSelectionActive(styleSelection, [target])));
  const reuseObject=(source:WebReadingObject)=>{
    const base=applyWebReadingObjectParts(object,source,activeObjectParts.filter(p=>p !== "motion"),objectMerge,{...styleSelection,states:styleSelection.states.filter(state=>target === "choice" || state === "normal")});
    return activeObjectParts.includes("motion")?applyReadingEffectFields(base,source,selectedMotionFields,target,objectMerge):base;
  };
  const canReuse=(source:WebReadingObject)=>{try{reuseObject(source);return true;}catch{return false;}};
  const presets = (skin.readingObjectPresets ?? []).filter(row => row.target === target);
  const reuseHeading=useRef<HTMLHeadingElement>(null);
  const presetEntry = useRef<HTMLButtonElement>(null);
  const [presetSession, setPresetSession] = useState<(ReadingPresetRequest & { task: Task; mode: typeof reuseMode }) | null>(null);
  const activePresetSession = presetSession?.target === target ? presetSession : null;
  const clearPresetPreview = () => {
    setPresetPreview(undefined);
    setLookPreview(undefined);
    onObjectPreview?.(undefined);
  };
  const openPresets=(trigger: HTMLButtonElement)=>{
    onMotionPreview?.(undefined);
    clearPresetPreview();
    setPresetSession({ target, trigger, task: presetSession?.task ?? task, mode: presetSession?.mode ?? reuseMode });
    setTask("reuse");
    setReuseMode("object");
    setMessage("");
    requestAnimationFrame(()=>{
      reuseHeading.current?.scrollIntoView?.({block:"nearest"});
      reuseHeading.current?.focus({preventScroll:true});
    });
  };
  const returnFromPresets = () => {
    if (!activePresetSession) return;
    const { trigger, task: previousTask, mode } = activePresetSession;
    clearPresetPreview();
    setTask(previousTask);
    setReuseMode(mode);
    setPresetSession(null);
    setMessage("");
    requestAnimationFrame(() => {
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
      const button = trigger.ownerDocument.activeElement === trigger ? trigger : presetEntry.current;
      if (button !== trigger) button?.focus({ preventScroll: true });
      button?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    });
  };
  const applyPreset = (next: WebReadingObject, name: string) => {
    update(next,true);
    if (activePresetSession) returnFromPresets();
    else onObjectPreview?.(undefined);
    setMessage(`已套用“${name}”，可继续调参或撤销。`);
  };
  useEffect(() => {
    setPresetPreview(undefined);
    setLookPreview(undefined);
    if (presetSession && presetSession.target !== target) {
      setTask(presetSession.task);
      setReuseMode(presetSession.mode);
      setPresetSession(null);
    }
  }, [target]);
  useEffect(()=>{
    if(presetRequest?.target!==target)return;
    openPresets(presetRequest.trigger);
    onPresetRequestHandled?.();
  },[presetRequest,target]);
  const optionCombinationEntry=useRef<HTMLButtonElement>(null);
  const openChoiceEditor=(trigger:HTMLButtonElement,task:"edit"|"combination")=>{
    onMotionPreview?.(undefined);
    onObjectPreview?.(undefined);
    if(onCustomizeChoice)onCustomizeChoice(target==="choiceNumber"?"choiceNumber":"choice",trigger,task==="combination");
    else setOptionLooksOpen(task);
  };
  return <ReadingReuseViewContext.Provider value={reuseView.current}><section className="reading-object-editor" aria-label="阅读对象编辑">
    <header className="reading-object-header"><h4>阅读对象</h4>{pageTools}</header>
    <div className="reading-object-groups">{([{ label: "对白与阅读", ids: ["dialogue", "text", "name", "indicator"] }, { label: "分支与选项", ids: ["choicePrompt", "choice", "choiceNumber"] }] as const).map(group => <div key={group.label}><nav className="reading-object-picker" aria-label={group.label}>{group.ids.map(id => <button type="button" key={id} aria-pressed={target === id} onClick={() => { onSelect(id); setMessage(""); }}><span aria-hidden="true">{{ dialogue: "▤", text: "Aa", name: "✦", indicator: "▸", choicePrompt: "?", choice: "☷", choiceNumber: "01" }[id]}</span><strong>{WEB_READING_OBJECT_LABELS[id]}</strong></button>)}</nav></div>)}</div>
    <ObjectEditingTaskBar label='阅读对象编辑任务' objectName={WEB_READING_OBJECT_LABELS[target]} scope={activeTask==='layout'?(device==='mobile'?'手机布局':'共用布局'):'阅读外观与演出适用于两端'} value={activeTask} tasks={(Object.entries(tasks).filter(([id])=>(id!=='text'||target!=='dialogue')&&(id!=='motion'||target!=='text')&&(id!=='feedback'||target==='choice')).map(([id,label])=>({id:id as Task,label:id==='motion'&&webReadingObjectHasNativeMotion(target)?'阶段动效':label,icon:({layout:'appearance',style:'assets',text:'write',motion:'sparkles',feedback:'variables',reuse:'folder'} as const)[id as Task],description:({layout:'调整基础文字与阅读布局；手机位置可独立编辑。',style:'选择配色、字体与视觉状态，未覆盖字段继续继承。',text:'调整文字装饰、逐字节奏与关键词效果。',motion:'编辑阶段、参数与触发节奏，并静音试看。',feedback:'调整交互反馈与退场演出。',reuse:'选择复用范围，保存并取用阅读搭配。'} as const)[id as Task]}))) satisfies readonly ObjectEditingTask<Task>[]} onChange={id=>{if(id==='feedback'||task==='feedback'){onState(id==='feedback'?'hover':'normal');}onMotionPreview?.(undefined);clearPresetPreview();setPresetSession(null);setTask(id);}}/>
    <div className="reading-object-actions">
      <button ref={presetEntry} type="button" data-reading-preset-target={target} aria-label={`图层取用阅读预设：${WEB_READING_OBJECT_LABELS[target]}`} onClick={event=>openPresets(event.currentTarget)}>取用当前对象预设</button>
      {onSelectionPreset && <button type="button" data-reading-selection-entry onClick={event=>onSelectionPreset(event.currentTarget)}>为阅读选区取用预设</button>}
      {onQuickBarPreset && <button type="button" onClick={event=>onQuickBarPreset(event.currentTarget)}>快捷栏布局预设</button>}
    </div>
    {(["choice","choiceNumber"].includes(target)) && <div className="choice-option-entry"><button ref={optionLooksEntry} type="button" data-choice-customize-entry onClick={event=>openChoiceEditor(event.currentTarget,"edit")}>具体选项外观与编号</button><button ref={optionCombinationEntry} type="button" onClick={event=>openChoiceEditor(event.currentTarget,"combination")}>取用具体选项预设</button><small>选择分支和选项，调整或取用这一项的外观与演出。</small></div>}
    {optionLooksOpen && <ChoiceOptionCustomizer project={project} skin={skin} reader={reader ?? null} initialTarget={target === "choiceNumber" ? "choiceNumber" : "choice"} startAtPresets={optionLooksOpen==="combination"} onApply={onChange} onClose={()=>{const entry=optionLooksOpen==="combination"?optionCombinationEntry:optionLooksEntry;setOptionLooksOpen(null);requestAnimationFrame(()=>entry.current?.focus({preventScroll:true}));}}/>}
    {(["dialogue","name","indicator","text"].includes(target)) && <div className="choice-option-entry"><button ref={ensembleEntry} type="button" onClick={()=>{onMotionPreview?.(undefined);onObjectPreview?.(undefined);setEnsembleOpen(true);}}>阅读多对象共同演出</button><small>一起编辑正文节奏、窗体、姓名与提示，按真实文字完成试看反馈，分项保存和复用。</small></div>}
    {ensembleOpen && <ReadingEnsembleDialog initialText={target==="text"} project={project} skin={skin} reader={reader ?? null} initialTarget={target==="name" || target==="indicator"?target:"dialogue"} onApply={onChange} onClose={()=>{setEnsembleOpen(false);requestAnimationFrame(()=>ensembleEntry.current?.focus({preventScroll:true}));}}/>}
    <h4>{WEB_READING_OBJECT_LABELS[target]} · {activeTask === "motion" && webReadingObjectHasNativeMotion(target) ? "阶段动效" : tasks[activeTask]}</h4>
    {activeTask !== "reuse" && message && <p role="status">{message}</p>}
    {activeTask === "layout" && <>
      {["indicator", "choicePrompt", "choiceNumber"].includes(target) && <ReadingObjectContentSettings target={target} object={object} onChange={update} />}
      <ReadingGroupPositionSettings skin={skin} device={device} onDevice={onDevice} onChange={onChange} onEditLayout={onEditLayout} />
      {target === "dialogue" && !skin.layout?.reading.enabled && <label>对白框位置<select aria-label="对白框位置" value={skin.reading.position} onChange={event => onChange({ ...skin, reading: { ...skin.reading, position: event.target.value as "bottom" | "middle" | "top" } })}><option value="bottom">底部</option><option value="middle">中央</option><option value="top">顶部</option></select></label>}
      {ranges[target].filter(([, key]) => !(target === "dialogue" && skin.layout?.reading.enabled && key === "width")).map(([label, key, min, max, step, unit]) => <label className="skin-range" key={key}><span>{label}<span className="skin-range-value" aria-hidden="true">{skin.reading[key]}{unit}</span></span><input aria-label={label} type="range" min={min} max={max} step={step} value={skin.reading[key]} onChange={event => onChange({ ...skin, reading: { ...skin.reading, [key]: Math.round(Number(event.target.value) * 100) / 100 } })} /></label>)}
      {target === "choice" ? <label>选择布局<select aria-label="选择布局" value={skin.reading.choiceLayout} onChange={event => onChange({ ...skin, reading: { ...skin.reading, choiceLayout: event.target.value as "inherit" | "vertical" | "columns" } })}><option value="inherit">跟随游戏设置</option><option value="vertical">纵向排列</option><option value="columns">宽屏双列</option></select></label> : (target === "name" || target === "dialogue") ? <PlayerSkinTemplateSettings key={target} project={project} value={template} mode={target === "name" ? "name" : "window"} onChange={next => onChange({ ...skin, template: next })} windowAssetId={skin.reading.windowAssetId} onWindowAssetChange={windowAssetId => onChange({ ...skin, reading: { ...skin.reading, windowAssetId } })} /> : <small>在“外观与状态”中设置独立字体与局部样式，在“文字效果”中选择描边和阴影{target === "text" ? "，或调整正文逐字出现" : ""}。</small>}
      <small>局部外观中的字号、圆角等覆盖这里的基础值；关闭相应自定义即可恢复基础值。手机保留阅读安全区域。</small>
    </>}
    {activeTask === "style" && <><div className="reading-object-looks" role="group" aria-label="阅读对象配色起点">{looks.map(look => <button type="button" key={look.name} onClick={() => update(applyLook(object,target,look))}><span aria-hidden="true" style={{ background: look.background, color: look.color, border: `1px solid ${look.borderColor}` }}>Aa</span>{look.name}</button>)}</div><small>配色起点只调整当前对象的颜色、边框和圆角，保留字体、图片及动效，可继续细调或撤销。</small><p>当前对象：{WEB_READING_OBJECT_LABELS[target]}。未覆盖的参数继续使用作品基础样式。</p><LayoutComponentStyleSettings labelPrefix="对象" key={target} component={component} state={state} onState={onState} project={project} onOpenAssets={onOpenAssets} onChange={appearance => { const { appearance: _old, ...rest } = object; update({ ...rest, ...(appearance ? { appearance } : {}) }); }} /></>}
    {activeTask === "text" && <ReadingTextEffectSettings onObjectLibraryChange={(next, readingEffectPresets) => onChange({ ...skin, readingEffectPresets, readingObjects: { ...skin.readingObjects, [target]: next } })} fonts={webPlayerFontAssets(project).map(row=>({id:String(row.assetId ?? row.id),name:String(row.displayName ?? row.assetId ?? row.id)}))} key={target} onPreview={onObjectPreview} presetPreview={projectForReadingPreview?{projectFor:next=>projectForReadingPreview(next,target),reader:reader ?? null,device}:undefined} selectedMode={textMode} onModeChange={setTextMode} effectPresets={skin.readingEffectPresets ?? []} onEffectPresetsChange={readingEffectPresets=>onChange({...skin,readingEffectPresets})} sampleText={sampleText} object={object} target={target} onChange={update} onReplay={onReplay} />}
    {activeTask === "motion" && <>{webReadingObjectHasNativeMotion(target) && <ReadingNativeMotionSettings reader={reader} key={target} target={target} object={object} skin={skin} project={project} onChange={update} onSkinChange={onChange} onPreview={onMotionPreview} onReplay={onReplay} />}<section hidden={webReadingObjectHasNativeMotion(target) && object.motion !== undefined} aria-label="原入场设置">{target === "choice" && <div className="reading-object-looks" role="group" aria-label="选项入场起点">{([{ name: "依次淡入", entrance: "fade", delay: 120 }, { name: "轻盈展开", entrance: "scale", delay: 90 }, { name: "逐项浮现", entrance: "rise", delay: 100 }] as const).map(preset => <button type="button" key={preset.name} onClick={() => update({ ...object, entrance: preset.entrance, duration: 450, distance: 24, stagger: { enabled: true, delay: preset.delay, order: "forward" } })}>{preset.name}</button>)}</div>}<p>为当前对象设置独立入场。仅调整效果，不修改对白内容或选项跳转。</p><label>对象入场效果<select aria-label="对象入场效果" value={object.entrance ?? "inherit"} onChange={event => field("entrance", event.target.value === "inherit" ? undefined : event.target.value)}><option value="inherit">跟随作品动效</option><option value="none">无动效</option><option value="fade">柔和淡入</option><option value="rise">向上浮现</option><option value="scale">轻盈放大</option></select></label>
      <label>对象动效时长 ms<input aria-label="对象动效时长" type="number" min={100} max={1600} step={50} value={object.duration ?? skin.motion.duration} onChange={event => field("duration", event.target.value === "" ? NaN : Number(event.target.value))} /></label>
      {object.entrance === "rise" && <label>浮现距离 px<input aria-label="浮现距离" type="number" min={0} max={80} value={object.distance ?? 24} onChange={event => field("distance", event.target.value === "" ? NaN : Number(event.target.value))} /></label>}
      {target === "choice" && <section className="reading-text-effects" aria-label="选项序列入场"><label className="reading-text-check"><input type="checkbox" aria-label="选项依次入场" checked={object.stagger?.enabled ?? false} disabled={!object.entrance || object.entrance === "none"} onChange={event => update({ ...object, stagger: { delay: 120, order: "forward", ...object.stagger, enabled: event.target.checked } })} />选项依次入场</label>{object.stagger?.enabled && <><label>选项入场间隔 ms<input aria-label="选项入场间隔" type="number" min={0} max={240} value={object.stagger.delay} onChange={event => update({ ...object, stagger: { ...object.stagger!, delay: event.target.value === "" ? NaN : Number(event.target.value) } })} /></label><label>选项入场顺序<select aria-label="选项入场顺序" value={object.stagger.order} onChange={event => update({ ...object, stagger: { ...object.stagger!, order: event.target.value as "forward" | "reverse" } })}><option value="forward">从上到下</option><option value="reverse">从下到上</option></select></label></>}<small>先选择入场效果，再调整序列。总等待最多1.2秒；键盘操作时立即显示全部选项，减少动态效果时直接显示全部。</small></section>}
      <button type="button" onClick={onReplay}>重播对象动效</button><small>减少动态效果的玩家设置优先。窗体和继续提示随阅读框显示；姓名框随角色显示；选项、提问和编号随分支出现。</small></section>
    </>}
    {activeTask === "feedback" && <ReadingChoiceMotionSettings project={project} object={object} skin={skin} onChange={update} onSkinChange={onChange} onState={onState} onPreview={onMotionPreview} onReplay={onReplay} />}
    {activeTask === "reuse" && <>
      {activePresetSession && <button type="button" onClick={returnFromPresets}>返回所选对象</button>}
      <nav className="reading-object-tasks" aria-label="阅读样式复用范围"><button type="button" aria-pressed={reuseMode === "object"} onClick={()=>setReuseMode("object")}>当前对象样式</button><button type="button" aria-pressed={reuseMode === "group"} onClick={()=>setReuseMode("group")}>对话组合</button></nav>{reuseMode === "group" ? null : <><h4 ref={reuseHeading} tabIndex={-1}>{WEB_READING_OBJECT_LABELS[target]} · 预设与复用</h4><p>只保存当前对象的局部外观、状态图片、字体、文字装饰、正文出现、标点节奏、重点词、连续文字、序列入场、对象阶段、阅读触发、分支联动与各状态独立效果、选项交互／退场参数。提示显示、编号格式和等待提示文字也会保存。正文内容、角色头像和分支行为继续使用当前作品设置。</p><label>阅读样式名称<input type="text" aria-label="阅读样式名称" maxLength={48} value={presetName} onChange={event => setPresetName(event.target.value)} /></label><button type="button" disabled={!presetName.trim() || (skin.readingObjectPresets?.length ?? 0) >= 16 || !Object.keys(object).length} onClick={() => { onChange({ ...skin, readingObjectPresets: [...(skin.readingObjectPresets ?? []), { id: `reading_${crypto.randomUUID().replaceAll("-", "")}`, name: presetName.trim(), target, object: structuredClone(object) }] }); setMessage("已保存到作品的阅读样式库；应用外观后随工程保存。可通过皮肤配置或素材包跨工程复用。"); }}>保存当前对象样式</button>
      <button type="button" className="reading-reuse-options-trigger" aria-label="选择套用的参数" aria-haspopup="dialog" onClick={() => setScopeOpen(true)}>
        <span>选择套用的参数</span><small>{activeObjectParts.length} 类 · {objectMerge ? "叠加" : "替换"}</small>
      </button>
      {scopeOpen && <ReadingObjectReuseOptions key={target} target={target} scope={{ parts: objectParts, merge: objectMerge, style: styleSelection, motion: selectedMotionFields }}
        onClose={() => setScopeOpen(false)} onApply={scope => {
          onObjectPreview?.(undefined);
          setObjectParts(scope.parts);
          setObjectMerge(scope.merge);
          setStyleSelections(current => ({ ...current, [target]: scope.style }));
          setMotionFields(current => ({ ...current, [target]: scope.motion }));
          setScopeOpen(false);
        }} />}
      {!activeObjectParts.length && <small role="status">请选择适用的参数类别和外观属性／状态后套用。</small>}
      <div className="reading-object-looks" role="group" aria-label="内置阅读配色">
        {looks.map(look => <button type="button" key={look.name} aria-label={`预览阅读配色：${look.name}`}
          aria-pressed={lookPreview === look} onClick={()=>{clearPresetPreview();setLookPreview(look);}}>
          <span aria-hidden="true" style={{background:look.background,color:look.color,border:`1px solid ${look.borderColor}`}}>Aa</span>{look.name}
        </button>)}
      </div>
      {lookPreview && <ReadingObjectPresetPreview current={object} source={applyLook({},target,lookPreview)}
        target={target} name={lookPreview.name} build={()=>applyLook(object,target,lookPreview)}
        scopeNote="这组配色调整颜色、边框和圆角，保留当前字体、图片与动效。"
        onPreview={onObjectPreview} onClose={clearPresetPreview} onApply={next=>applyPreset(next,lookPreview.name)}/>}
      {presets.map(row => <div className="reading-object-preset" key={row.id}><strong>{row.name}</strong><button type="button" aria-label={`查看与试看阅读样式：${row.name}`} onClick={()=>{clearPresetPreview();setPresetPreview(row.id);}}>查看取用对照与试看</button>{presetPreview === row.id && <ReadingObjectPresetPreview current={object} source={row.object} target={target} name={row.name} build={()=>{if(!activeObjectParts.length)throw Error("请至少勾选一项套用参数。");return reuseObject(row.object);}} onPreview={onObjectPreview} onClose={()=>{setPresetPreview(undefined);onObjectPreview?.(undefined);}} onApply={next=>applyPreset(next,row.name)}/>}<small>{Object.keys(row.object.appearance ?? {}).map(key => LAYOUT_STATE_LABELS[key as WebLayoutVisualState]).join(" / ") || "继承作品外观"} · {row.target === "text" ? row.object.reveal ? ({ instant: "立即显示", typewriter: "打字机", fade: "柔和逐字", rise: "轻盈浮现", custom: "自定单字入场" } as const)[row.object.reveal.effect] : "跟随游戏文字设置" : row.object.motion ? Object.keys(row.object.motion).length ? `${Object.keys(row.object.motion).length}个对象阶段` : "对象保持静止" : row.object.choiceButtonStateMotion?.enabled ? "按钮独立状态" : ({ none: "无动效", fade: "柔和淡入", rise: "向上浮现", scale: "轻盈放大" } as const)[row.object.entrance ?? "none"]}{row.target !== "text" && !row.object.motion && !row.object.entrance && !row.object.choiceButtonStateMotion?.enabled ? "（跟随作品）" : ""}{row.object.typography?.stroke ? " · 描边" : ""}{row.object.typography?.shadow ? " · 阴影" : ""}{row.object.reveal?.rhythm ? " · 标点节奏" : ""}{row.object.emphasis?.length ? ` · ${row.object.emphasis.length}个重点词` : ""}{row.object.textMotion && row.object.textMotion.effect !== "none" ? " · 连续文字" : ""}{row.object.motionTiming ? ` · ${WEB_READING_MOTION_WHEN[row.object.motionTiming.when]}` : ""}{row.object.choiceOptionStates?.length ? ` · ${row.object.choiceOptionStates.length}项局部覆盖` : ""}{row.object.choiceOptionButtonStates?.length ? ` · ${row.object.choiceOptionButtonStates.length}项按钮状态覆盖` : ""}{row.object.choiceButtonStateMotion && !row.object.choiceButtonStateMotion.enabled ? " · 按钮状态已保留" : ""}{row.object.choiceStateMotion ? ` · 独立状态${row.object.choiceStateMotion.enabled ? "已启用" : "已保留"}` : ""}{row.object.choiceMotionTiming && !row.object.choiceStateMotion?.enabled ? ` · ${WEB_CHOICE_MOTION_WHEN[row.object.choiceMotionTiming.when]}` : ""}{row.object.feedback ? " · 交互／退场" : row.object.motion ? " · 对象多阶段动效" : ""}{row.object.stagger?.enabled ? ` · 逐项${row.object.stagger.delay}ms` : ""}</small><button type="button" disabled={!activeObjectParts.length || !canReuse(row.object)} aria-label={`使用阅读样式：${row.name}`} onClick={() => { try{applyPreset(reuseObject(row.object),row.name);}catch(e){setMessage((e as Error).message);} }}>使用</button><button type="button" aria-label={`更新阅读样式：${row.name}`} onClick={() => { onChange({ ...skin, readingObjectPresets: skin.readingObjectPresets!.map(item => item.id === row.id ? { ...item, object: structuredClone(object) } : item) }); setMessage("已更新样式，已使用它的对象保持独立。"); }}>更新为当前样式</button><button type="button" aria-label={`删除阅读样式：${row.name}`} onClick={() => onChange({ ...skin, readingObjectPresets: skin.readingObjectPresets!.filter(item => item.id !== row.id) })}>删除</button></div>)}
      {!presets.length && <p>此类对象还没有保存的样式。可以先试用内置配色，调整后再保存为自己的样式。</p>}
      <button type="button" disabled={!Object.keys(object).length} onClick={() => { const next = { ...skin.readingObjects }; delete next[target]; onChange({ ...skin, readingObjects: next }); setMessage("当前对象已恢复作品基础样式，其他对象和已保存样式保持独立。"); }}>恢复当前对象继承</button>{message && <p role="status">{message}</p>}
    </>}</>}
    <section hidden={activeTask !== "reuse" || reuseMode !== "group"}><ReadingGroupSettings skin={skin} onChange={onChange} onEditRecipe={onEditRecipe} onCompareGroups={onCompareGroups} /></section>
  </section></ReadingReuseViewContext.Provider>;
}
