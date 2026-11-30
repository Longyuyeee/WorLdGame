import {resolveWebReadingDeviceSkin,resolveWebReadingPerformanceSkin,WEB_READING_DEVICE_PARTS,WEB_READING_DEVICES,WEB_READING_ENSEMBLE_TARGETS,WEB_READING_MOTION_UNTIL,WEB_READING_MOTION_WHEN,type WebReadingDevice,type WebReadingDeviceAppearanceField,type WebReadingEnsembleTarget} from "@world-studio/project-domain";
import {ReadingBatchRuleFields as ReadingSharedRuleFields,ReadingLineRuleExceptionFields,ReadingRuleFieldControls,ReadingTimingComparison} from "./ReadingTimingReuseFields";
import {replaceReadingBatchRuleFields,type ReadingBatchRuleFields} from "./reading-batch-rules";
import {WorkspaceDialog} from "./WorkspaceDialog";
import type {ReadingBatchRuleOperations} from "./reading-line-batch";
import {useEffect,useMemo,useRef,useState} from "react";
import {webReadingLineKey,type CanonicalProject,type WebPlayerSkin,type WebReadingLineScope,type WebReadingLineValue} from "@world-studio/project-domain";
import type {AssetLibraryReader} from "./asset-library-card";
import {PlayerSkinPreview} from "./player-skin-preview";
import {READING_LINE_PARTS,readingLinePartOwned,readingLineStatements,sameReadingPart,type ReadingLinePart} from "./reading-line-performance";
import {READING_ENSEMBLE_STARTS} from "./reading-ensemble";
import {applyReadingLineBatch,readingBatchPart,readingBatchPreview,readingBatchRuleFieldPlan,readingBatchSource,readingEditingSkin,READING_BATCH_LIMIT,ReadingBatchRuleConflictsError,type ReadingBatchRuleConflict,type ReadingBatchOperations,type ReadingBatchOperation,type ReadingBatchLineException} from "./reading-line-batch";
import {
  readingDeviceBatchEdits,readingDeviceBatchEditKey,readingDeviceRuleSource,readingDeviceTextSource,
  type ReadingDeviceBatchEdit,type ReadingDeviceRuleSelections,type ReadingDeviceTextSelections,
} from "./reading-line-batch-devices";
import {ReadingTextParameterPicker} from "./ReadingTextParameterPicker";
import {ReadingBatchTextSourcesDialog} from "./ReadingBatchTextSources";
import {ReadingBatchRecipeDialog} from "./ReadingBatchRecipeDialog";
import {
  batchTextSourcesForPreset, captureReadingBatchRecipe, EMPTY_READING_BATCH_LAYER, isReadingBatchRecipeWrite, readReadingBatchRecipes,
  readingBatchCombinedText, resolveReadingBatchRecipe, writeReadingBatchRecipes, type ReadingBatchRecipe, type ReadingBatchRecipeDevices,
  type ReadingBatchRecipeSetup, type ReadingBatchTextSources,
} from "./reading-batch-recipes";
import {READING_TEXT_EFFECT_PARTS} from "./reading-text-preset";
import {downloadSkinBundle} from "./player-skin-bundle";
import {exportReadingTextPresetBundle,readingBundleRequiredPresets} from "./reading-text-preset-bundle";
import {WEB_READING_TEXT_EFFECT_PART_LABELS,type WebReadingTextEffect} from "@world-studio/project-domain";
import {
  availableReadingTextParameterFields,hasReadingTextParameters,isReadingRevealAppearanceField,isReadingTextParameterGroup,
  READING_TEXT_PARAMETER_GROUPS,READING_TEXT_PARAMETER_SETTINGS,
  readingTextParameterValue,type ReadingTextParameterGroup,type ReadingTextParameterSelections,
} from "./reading-text-parameter-reuse";
import "./styles/reading-line-batch.css";

const operationLabels = { keep: "保留当前设置", replace: "取用来源", clear: "明确清除", inherit: "恢复继承" } satisfies Record<ReadingBatchOperation, string>;
type ReadingBatchRow = ReturnType<typeof readingLineStatements>[number] & { index: number };
type ReviewFilter = "all" | "changed" | "unchanged";
type ComparisonKind = "rules" | "text";
export interface ReadingDraftReuse {
  readonly skin: WebPlayerSkin;
  readonly operations: ReadingBatchOperations;
  readonly textParameters: ReadingTextParameterSelections;
  readonly ruleOperations: ReadingBatchRuleOperations;
  readonly deviceEdits: readonly ReadingDeviceBatchEdit[];
  readonly deviceTextParameters: ReadingDeviceTextSelections;
  readonly deviceRuleOperations: ReadingDeviceRuleSelections;
  readonly previewDevice: WebReadingDevice;
}
const noException: ReadingBatchLineException = { preserve: false, operations: {} };
const combinedSourceId = "combined-body-presets";
const rowKey = (row: ReadingBatchRow) => webReadingLineKey(row.scope);
const rowCaption = (row: ReadingBatchRow) => `${row.index + 1}. ${row.sceneTitle} · ${row.text.slice(0, 36)}`;
const deviceNames = { desktop: "桌面", mobile: "手机" } satisfies Record<WebReadingDevice, string>;
const objectNames = { text: "正文", dialogue: "对白窗体", name: "姓名", indicator: "继续提示" };
const appearanceLabels = {
  font: "字体", fontSize: "字号", fontWeight: "字重", color: "文字颜色", background: "背景",
  borderColor: "边框色", radius: "圆角", padding: "内边距", borderWidth: "边框宽度", opacity: "不透明度", align: "对齐",
} satisfies Record<WebReadingDeviceAppearanceField, string>;

function ReadingDeviceBatchChoices({
  edits, checkedKeys, onToggle, onDevice, onParameters, selectedParameters, batchParameters,
  selectedRules, batchRules, onRules, original, review, preserve = false,
}: {
  edits: readonly ReadingDeviceBatchEdit[];
  checkedKeys: readonly string[];
  onToggle: (key: string, checked: boolean) => void;
  onDevice?: (keys: readonly string[], checked: boolean) => void;
  onParameters: (key: string, fields: readonly string[] | undefined) => void;
  selectedParameters: ReadingDeviceTextSelections;
  batchParameters?: ReadingDeviceTextSelections;
  selectedRules: ReadingDeviceRuleSelections;
  batchRules?: ReadingDeviceRuleSelections;
  onRules: (key:string,fields:ReadingBatchRuleFields|undefined) => void;
  original?: WebPlayerSkin;
  review?: ReadingBatchRuleConflict|undefined;
  preserve?: boolean;
}) {
  const [parameterEdit,setParameterEdit] = useState<{ edit:ReadingDeviceBatchEdit;fields:readonly string[] }|null>(null);
  const [ruleEdit,setRuleEdit] = useState<{edit:ReadingDeviceBatchEdit;fields:ReadingBatchRuleFields}|null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const openedReview=useRef<ReadingBatchRuleConflict|null>(null);
  const closeParameters = () => {
    setParameterEdit(null);
    requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  };
  const parameterSource = parameterEdit && readingDeviceTextSource(parameterEdit.edit);
  const originalDeviceText = preserve && original && parameterSource
    ? resolveWebReadingDeviceSkin(original, parameterSource.device).readingObjects?.text : undefined;
  const ruleSource=ruleEdit && readingDeviceRuleSource(ruleEdit.edit);
  const ruleKey=ruleEdit?readingDeviceBatchEditKey(ruleEdit.edit):"";
  const closeRules=()=>{
    setRuleEdit(null);
    requestAnimationFrame(()=>groupRef.current?.querySelector<HTMLButtonElement>(`[data-device-rule="${ruleKey}"]`)?.focus({preventScroll:true}));
  };
  useEffect(()=>{
    if(!review?.device || openedReview.current===review)return;
    openedReview.current=review;
    const part=`${review.target}:timing`;
    const item=edits.find(edit=>edit.device===review.device && edit.part===part);
    if(item)setRuleEdit({edit:item,fields:selectedRules[readingDeviceBatchEditKey(item)] ?? {}});
  },[review,edits,selectedRules]);
  const ruleLabel=ruleSource?`${deviceNames[ruleSource.device]}${objectNames[ruleSource.target]}`:"";
  if (!edits.length) return null;
  return <div className="reading-batch-device-groups" ref={groupRef}>
    {WEB_READING_DEVICES.map(device => {
      const deviceEdits = edits.filter(edit => edit.device === device);
      if (!deviceEdits.length) return null;
      const keys = deviceEdits.map(readingDeviceBatchEditKey);
      const allChecked = keys.every(key => checkedKeys.includes(key));
      return <fieldset className="reading-batch-device-group" key={device}>
        <legend>{deviceNames[device]}{preserve ? " · 本句例外" : "独立演出"}</legend>
        {onDevice && keys.length > 1 && <button className="reading-batch-device-toggle" type="button"
          onClick={() => onDevice(keys, !allChecked)}>{allChecked ? `清空${deviceNames[device]}勾选` : `全选${deviceNames[device]}项目`}</button>}
        {deviceEdits.map(edit => {
          const key = readingDeviceBatchEditKey(edit);
          const object = edit.part.split(":")[0] as keyof typeof objectNames;
          const source = readingDeviceTextSource(edit);
          const label = edit.field ? `${objectNames[object]}${appearanceLabels[edit.field]}`
            : source?.group === "reveal" && source.text.reveal?.effect === "custom" ? "逐字呈现" : WEB_READING_DEVICE_PARTS[edit.part];
          const action = edit.value === undefined ? "恢复设备继承" : edit.value === false ? "跟随共用" : edit.value === null ? "明确清除" : "取用独立设置";
          const rule = readingDeviceRuleSource(edit);
          const chosenRule = selectedRules[key];
          const picked = selectedParameters[key];
          const checked = checkedKeys.includes(key);
          const parameterNames = source && picked?.length && picked.length<=2
            ? picked.map(field=>READING_TEXT_PARAMETER_SETTINGS[source.group].fields[field]).join("、") : "";
          const details = chosenRule ? `${preserve?"本句规则例外":"逐项取用"} · ${Object.keys(chosenRule).length} 项`
            : preserve ? picked?.length ? `保留 ${parameterNames || `${picked.length} 项参数`}` : "保留本句设置"
            : picked ? `逐项取用 · ${parameterNames || `${picked.length} 项`}` : action;
          return <div className="reading-batch-device-item" key={key}>
            <label>
              <input type="checkbox" aria-label={`${preserve ? "保留" : "套用"}${deviceNames[device]} · ${label}`}
                checked={checked} onChange={event => onToggle(key, event.target.checked)} />
              <span>{label}<small>{details}</small></span>
            </label>
            {source && (!preserve || !!batchParameters?.[key]?.length) &&
              <button type="button" aria-haspopup="dialog" disabled={preserve && checked}
                aria-label={`逐项${preserve ? "保留":"取用"}${deviceNames[device]} · ${label}`}
                onClick={event=>{
                  trigger.current=event.currentTarget;
                  setParameterEdit({edit,fields:picked ?? (preserve?[]:READING_TEXT_PARAMETER_SETTINGS[source.group].defaultFields)});
                }}>
                {preserve?"保留部分参数":picked?"调整参数":"逐项选择"}
              </button>}
            {rule && <button type="button" aria-haspopup="dialog" disabled={preserve && checked} data-device-rule={key}
              aria-label={`逐项${preserve?"设置":"取用"}${deviceNames[device]} · ${label}${preserve?"例外":""}`}
              onClick={()=>setRuleEdit({edit,fields:chosenRule ?? (preserve?{}:{when:"replace"})})}>
              {preserve?"规则例外":chosenRule?"调整规则":"逐项选择"}
            </button>}
          </div>;
        })}
      </fieldset>;
    })}
    {parameterEdit && parameterSource && <WorkspaceDialog
      title={`${deviceNames[parameterSource.device]} · ${parameterSource.group === "reveal" && parameterSource.text.reveal?.effect === "custom" ? "逐字呈现" : READING_TEXT_PARAMETER_SETTINGS[parameterSource.group].label}${preserve?"保留参数":"逐项取用"}`}
      className="reading-batch-rule-dialog reading-device-parameter-dialog" onClose={closeParameters} closeLabel="取消">
      <ReadingTextParameterPicker group={parameterSource.group} picked={parameterEdit.fields}
        fields={preserve ? batchParameters?.[readingDeviceBatchEditKey(parameterEdit.edit)] ?? []
          : availableReadingTextParameterFields(parameterSource.text,parameterSource.group)}
        formatValue={preserve ? undefined : field=>readingTextParameterValue(parameterSource.text,parameterSource.group,field)}
        formatOriginalValue={preserve ? field=>readingTextParameterValue(originalDeviceText,parameterSource.group,field) : undefined}
        scopeLabel={deviceNames[parameterSource.device]}
        onChange={fields=>setParameterEdit({...parameterEdit,fields})}/>
      {!preserve && <p>{READING_TEXT_PARAMETER_SETTINGS[parameterSource.group].help}</p>}
      {!preserve && parameterEdit.fields.some(isReadingRevealAppearanceField) && parameterSource.group === "reveal" &&
        <small>单字入场外观只取用到启用自定单字入场的台词。</small>}
      <div className="reading-batch-actions reading-device-parameter-actions">
        {!preserve && selectedParameters[readingDeviceBatchEditKey(parameterEdit.edit)] && <button type="button"
          onClick={()=>{onParameters(readingDeviceBatchEditKey(parameterEdit.edit),undefined);closeParameters();}}>恢复整组取用</button>}
        <button type="button" className="studio-primary" disabled={!preserve && !parameterEdit.fields.length}
          onClick={()=>{onParameters(readingDeviceBatchEditKey(parameterEdit.edit),parameterEdit.fields);closeParameters();}}>
          {preserve?"保存本句例外":"确认取用参数"}
        </button>
      </div>
    </WorkspaceDialog>}
    {ruleEdit && ruleSource && <WorkspaceDialog
      title={`${deviceNames[ruleSource.device]} · ${WEB_READING_DEVICE_PARTS[ruleSource.part]}${preserve?"例外":"逐项取用"}`}
      className="reading-batch-rule-dialog reading-device-parameter-dialog" onClose={closeRules} closeLabel="取消"
      initialFocusLabel={preserve?`${ruleLabel}本句规则：结束时机`:`${ruleLabel}规则维度：开始时机`}>
      <ReadingRuleFieldControls label={ruleLabel} value={ruleEdit.fields}
        current={preserve && original?resolveWebReadingDeviceSkin(original,ruleSource.device).readingObjects?.[ruleSource.target]?.motionTiming:ruleSource.timing}
        batch={preserve?batchRules?.[ruleKey] ?? replaceReadingBatchRuleFields():undefined}
        currentValueLabel={preserve?"本句原值":"来源值"}
        onChange={fields=>setRuleEdit({...ruleEdit,fields:fields ?? {}})}/>
      <div className="reading-batch-actions reading-device-parameter-actions">
        {!preserve && selectedRules[ruleKey] && <button type="button" onClick={()=>{onRules(ruleKey,undefined);closeRules();}}>恢复整组取用</button>}
        <button type="button" className="studio-primary" disabled={!preserve && !Object.keys(ruleEdit.fields).length}
          onClick={()=>{onRules(ruleKey,Object.keys(ruleEdit.fields).length?ruleEdit.fields:undefined);closeRules();}}>
          {preserve?"保存本句规则例外":"确认取用规则维度"}
        </button>
      </div>
    </WorkspaceDialog>}
  </div>;
}

function ReadingLineExceptionEditor({ rows, target, exception, source, original, operations, ruleOperations, parts, deviceEdits, textParameters, deviceTextParameters, deviceRuleOperations, review, onTarget, onEdit }: {
  rows: readonly ReadingBatchRow[];
  target: ReadingBatchRow | undefined;
  exception: ReadingBatchLineException;
  source: WebReadingLineValue;
  original: WebPlayerSkin;
  operations: ReadingBatchOperations;
  ruleOperations: ReadingBatchRuleOperations;
  parts: readonly ReadingLinePart[];
  deviceEdits: readonly ReadingDeviceBatchEdit[];
  textParameters: ReadingTextParameterSelections;
  deviceTextParameters: ReadingDeviceTextSelections;
  deviceRuleOperations: ReadingDeviceRuleSelections;
  review?: ReadingBatchRuleConflict | undefined;
  onTarget: (key: string) => void;
  onEdit: (exception: ReadingBatchLineException) => void;
}) {
  const [showExtraCategories,setShowExtraCategories] = useState(false);
  if (!target) return <p>请先勾选要套用的台词。</p>;
  const hasPartialEdits = Object.values(textParameters).some(fields=>fields.length>0) || Object.keys(deviceTextParameters).length>0 ||
    Object.keys(ruleOperations).length>0 || Object.keys(deviceRuleOperations).length>0 ||
    Object.keys(exception.deviceRuleOperations ?? {}).length>0 || !!review ||
    WEB_READING_ENSEMBLE_TARGETS.some(target=>operations[`${target}:timing`]==="replace" || exception.ruleOperations?.[target]);
  const activeParts = hasPartialEdits ? parts.filter(part =>
    exception.operations[part.id] !== undefined ||
    operations[part.id] !== undefined && operations[part.id] !== "keep" ||
    isReadingTextParameterGroup(part.field) && !!textParameters[part.field]?.length ||
    part.field === "timing" && !!ruleOperations[part.target as WebReadingEnsembleTarget],
  ) : parts;
  const shownParts = showExtraCategories ? parts : activeParts;
  const originalSkin=resolveWebReadingPerformanceSkin(original,target.scope,target.speakerId);
  const originalObjects=originalSkin.readingObjects;
  return <section className="reading-batch-exception" aria-label="单句例外">
    <label>例外台词<select aria-label="例外台词" value={rowKey(target)} onChange={event => onTarget(event.target.value)}>
      {rows.map(row => <option key={rowKey(row)} value={rowKey(row)}>{rowCaption(row)}</option>)}
    </select></label>
    <blockquote>{target.text}</blockquote>
    <div className="reading-batch-actions">
      <label><input type="checkbox" checked={exception.preserve}
        onChange={event => onEdit({ ...exception, preserve: event.target.checked })} />整句保留当前设置</label>
      <button type="button" disabled={!hasReadingLineException(exception)}
        onClick={() => onEdit(noException)}>沿用本批设置</button>
    </div>
    {!exception.preserve && <>
      <ReadingDeviceBatchChoices edits={deviceEdits} checkedKeys={exception.keepDeviceEdits ?? []} preserve
        selectedRules={exception.deviceRuleOperations ?? {}} batchRules={deviceRuleOperations} original={originalSkin} review={review}
        onRules={(key,fields)=>{
          const next={...exception.deviceRuleOperations};
          if(fields)next[key]=fields;else delete next[key];
          onEdit({...exception,deviceRuleOperations:next});
        }}
        selectedParameters={exception.keepDeviceTextParameters ?? {}} batchParameters={deviceTextParameters}
        onParameters={(key,fields)=>onEdit({...exception,keepDeviceTextParameters:{...exception.keepDeviceTextParameters,[key]:fields ?? []}})}
        onToggle={(key, checked) => onEdit({ ...exception, keepDeviceEdits: checked
          ? [...(exception.keepDeviceEdits ?? []), key]
          : exception.keepDeviceEdits?.filter(value => value !== key) ?? [] })} />
      <div className="reading-batch-parts">
      {shownParts.map(part => {
        const group = isReadingTextParameterGroup(part.field) ? part.field : undefined;
        const picked = group ? textParameters[group] : undefined;
        const ruleTarget = part.field==="timing" ? part.target as WebReadingEnsembleTarget : undefined;
        const track = ruleTarget && source.tracks?.find(item=>item.target===ruleTarget);
        const individual = exception.operations[part.id];
        const rulePlan = ruleTarget && readingBatchRuleFieldPlan(track,individual ?? operations[part.id],individual===undefined?ruleOperations[ruleTarget]:undefined);
        const common = picked
          ? "逐项取用"
          : part.field === "timing" && ruleOperations[part.target as WebReadingEnsembleTarget]
          ? "逐维度处理"
          : operationLabels[operations[part.id] ?? "keep"];
        return <div className="reading-batch-part" key={part.id}><label>
          <span>{part.label}</span>
          <select aria-label={`本句例外：${part.label}`} value={exception.operations[part.id] ?? ""}
            onChange={event => {
              const next = { ...exception.operations };
              if (event.target.value) next[part.id] = event.target.value as ReadingBatchOperation;
              else delete next[part.id];
              onEdit({ ...exception, operations: next });
            }}>
            <option value="">沿用本批 · {common}</option>
            <option value="keep">{operationLabels.keep}</option>
            <option value="replace" disabled={!readingBatchPart(source, part).present}>{operationLabels.replace}</option>
            <option value="inherit">{operationLabels.inherit}</option>
            <option value="clear">{operationLabels.clear}</option>
          </select>
        </label>
        {group && !!picked?.length && exception.operations[part.id] === undefined &&
          <ReadingTextParameterPicker group={group} fields={picked} picked={exception.keepTextParameters?.[group] ?? []}
            formatOriginalValue={field=>readingTextParameterValue(originalObjects?.text,group,field)}
            onChange={value => onEdit({ ...exception, keepTextParameters: {...exception.keepTextParameters,[group]:value} })} />}
        {ruleTarget && rulePlan &&
          <ReadingLineRuleExceptionFields label={part.label.replace("触发规则","")} current={originalObjects?.[ruleTarget]?.motionTiming}
            source={track} batch={rulePlan} value={exception.ruleOperations?.[ruleTarget]}
            review={!review?.device && review?.target===ruleTarget?review:undefined}
            onChange={value=>{
              const next={...exception.ruleOperations};
              if(value)next[ruleTarget]=value;else delete next[ruleTarget];
              onEdit({...exception,ruleOperations:next});
            }}/>}
        </div>;
      })}
      </div>
      {activeParts.length < parts.length && <button type="button" aria-expanded={showExtraCategories}
        onClick={()=>setShowExtraCategories(!showExtraCategories)}>
        {showExtraCategories ? "收起未选类别" : "显示其余例外类别"}
      </button>}
    </>}
  </section>;
}

function hasReadingLineException(exception: ReadingBatchLineException): boolean {
  return exception.preserve || Object.keys(exception.operations).length > 0 ||
    !!exception.keepDeviceEdits?.length || Object.values(exception.keepTextParameters ?? {}).some(fields=>fields.length>0) ||
    Object.values(exception.keepDeviceTextParameters ?? {}).some(fields=>fields && fields.length>0) ||
    Object.keys(exception.ruleOperations ?? {}).length>0 || Object.keys(exception.deviceRuleOperations ?? {}).length>0;
}

export function ReadingLineBatchDialog({project,scope,initialTargets,reader,draftReuse,onApply,onClose,onRecipeProjectChange}:{
  project:CanonicalProject;scope:WebReadingLineScope;initialTargets:readonly WebReadingLineScope[];
  reader:AssetLibraryReader|null;draftReuse?:ReadingDraftReuse;onApply:(skin:WebPlayerSkin)=>void;onClose:()=>void;
  onRecipeProjectChange?:(project:CanonicalProject)=>void;
}){
 const dialog=useRef<HTMLDialogElement>(null),[base]=useState(project),[skin]=useState(()=>readingEditingSkin(project));
 const rows=useMemo(()=>readingLineStatements(base).map((row,index)=>({...row,index})),[base]);
 const sourceKey=webReadingLineKey(scope),workingSkin=draftReuse?.skin ?? skin;
 const [targets,setTargets]=useState(()=>initialTargets.map(webReadingLineKey).filter(key=>!draftReuse||key!==sourceKey)),[sourceId,setSourceId]=useState("current");
 const [textSources, setTextSources] = useState<ReadingBatchTextSources>({});
 const [combinedDeviceLayers, setCombinedDeviceLayers] = useState<ReadingBatchRecipeDevices>({});
 const [textSourcesDraft, setTextSourcesDraft] = useState<ReadingBatchTextSources>();
 const textSourcesTrigger = useRef<HTMLButtonElement>(null);
 const [recipeOpen,setRecipeOpen] = useState(false);
 const [recipeId,setRecipeId] = useState("");
 const [recipeNotice,setRecipeNotice] = useState("");
 const recipeTrigger = useRef<HTMLButtonElement>(null);
 const expectedRecipeWrite = useRef<CanonicalProject | undefined>(undefined);
 const [operations,setOperations]=useState<ReadingBatchOperations>(()=>draftReuse?.operations ?? {"text:reveal":"replace"});
 const [textParameters, setTextParameters] = useState<ReadingTextParameterSelections>(()=>draftReuse?.textParameters ?? {});
 const [deviceParameterPicks,setDeviceParameterPicks] = useState<ReadingDeviceTextSelections>(()=>draftReuse?.deviceTextParameters ?? {});
 const [deviceRulePicks,setDeviceRulePicks] = useState<ReadingDeviceRuleSelections>(()=>draftReuse?.deviceRuleOperations ?? {});
 const [deviceKeys, setDeviceKeys] = useState(() => draftReuse?.deviceEdits.map(readingDeviceBatchEditKey) ?? []);
 const [deviceChoicesOpen, setDeviceChoicesOpen] = useState(false);
 const [task,setTask]=useState<"targets"|"parts"|"exceptions">("targets"),[scene,setScene]=useState(scope.sceneId),[speaker,setSpeaker]=useState("all"),[query,setQuery]=useState(""),[page,setPage]=useState(0),[active,setActive]=useState(sourceKey),[after,setAfter]=useState(false),[error,setError]=useState(""),[plan,setPlan]=useState<ReturnType<typeof applyReadingLineBatch>|null>(null);
 const [ruleOperations,setRuleOperations]=useState<ReadingBatchRuleOperations>(()=>draftReuse?.ruleOperations ?? {}),[comparisonTarget,setComparisonTarget]=useState<WebReadingEnsembleTarget>("dialogue");
 const [comparison,setComparison]=useState<ComparisonKind|null>(null);
 const [ruleConflicts,setRuleConflicts]=useState<readonly ReadingBatchRuleConflict[]>([]);
 const [showRuleConflicts,setShowRuleConflicts]=useState(false);
 const [ruleReview,setRuleReview]=useState<ReadingBatchRuleConflict|null>(null);
 const ruleConflictButton=useRef<HTMLButtonElement>(null);
 const [comparisonGroup,setComparisonGroup]=useState<ReadingTextParameterGroup>("textEntrance");
 const [exceptions, setExceptions] = useState<ReadonlyMap<string, ReadingBatchLineException>>(() => new Map());
 const [exceptionKey, setExceptionKey] = useState("");
 const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
 const comparisonButton = useRef<HTMLButtonElement>(null);
 const draftCommonCount = Object.keys(draftReuse?.operations ?? {}).length;
 const draftDeviceCount = draftReuse?.deviceEdits.length ?? 0;
 const draftPartialCount = Object.keys(draftReuse?.textParameters ?? {}).length +
   Object.keys(draftReuse?.deviceTextParameters ?? {}).length + Object.keys(draftReuse?.ruleOperations ?? {}).length +
   Object.keys(draftReuse?.deviceRuleOperations ?? {}).length;
 const hasDraftChanges = draftCommonCount + draftDeviceCount > 0;
 const [showAllParts, setShowAllParts] = useState(!hasDraftChanges);
 const [compactPane, setCompactPane] = useState<"settings" | "preview">("settings");
 const [previewDevice, setPreviewDevice] = useState<WebReadingDevice>(draftReuse?.previewDevice ?? "desktop");
 const stale=useMemo(()=>project!==base && !isReadingBatchRecipeWrite(project,expectedRecipeWrite.current),[project,base]);
 const anchor=rows.find(row=>rowKey(row)===sourceKey),speakerName=(id:string|null)=>id===null?"旁白":String(base.characters.characters.find(row=>row.id===id)?.displayName ?? id),selected=rows.filter(row=>targets.includes(rowKey(row))),filtered=rows.filter(row=>(!draftReuse || rowKey(row)!==sourceKey) && (!scene || row.scope.sceneId===scene) && (speaker==="all" || JSON.stringify(row.speakerId)===speaker) && `${row.text} ${speakerName(row.speakerId)}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())),pages=Math.max(1,Math.ceil(filtered.length/50)),shown=filtered.slice(Math.min(page,pages-1)*50,(Math.min(page,pages-1)+1)*50);
 const exceptionTarget = selected.find(row => rowKey(row) === exceptionKey) ?? selected[0];
 const exceptionCount = selected.filter(row => exceptions.has(rowKey(row))).length;
 const activeRow = rows.find(row => rowKey(row) === active);
 const changed = new Set(plan?.changedScopes.map(webReadingLineKey));
 const skippedGroups = plan?.skippedTextParameterScopes;
 const skippedDevices = plan?.skippedDeviceTextParameterScopes;
 const skippedAppearance = plan?.skippedAppearanceScopes;
 const skippedRows = new Set([
   ...READING_TEXT_PARAMETER_GROUPS.flatMap(group=>skippedGroups?.[group] ?? []),
   ...WEB_READING_DEVICES.flatMap(device=>skippedDevices?.[device] ?? []),
   ...Object.values(skippedAppearance ?? {}).flat(),
 ].map(webReadingLineKey));
 const skipSummary = [
   skippedGroups?.textEntrance.length ? `逐项入场跳过 ${skippedGroups.textEntrance.length} 句未开启的台词。` : "",
   skippedGroups?.reveal.length ? `逐字节奏跳过 ${skippedGroups.reveal.length} 句沿用作品设置或立即显示的台词。` : "",
   skippedGroups?.textMotion.length ? `连续动效跳过 ${skippedGroups.textMotion.length} 句静止的台词。` : "",
   ...WEB_READING_DEVICES.map(device=>skippedDevices?.[device].length
     ? `${deviceNames[device]}逐项取用跳过 ${skippedDevices[device].length} 句未启用相应效果的台词。`:""),
   ...(["common", ...WEB_READING_DEVICES] as const).map(device=>skippedAppearance?.[device].length
     ? `${device === "common" ? "共用" : deviceNames[device]}有 ${skippedAppearance[device].length} 句未使用自定单字入场，已跳过其入场外观。`:""),
 ].join("");
 const previewRows = plan && reviewFilter !== "all"
   ? selected.filter(row => changed.has(rowKey(row)) === (reviewFilter === "changed"))
   : [...selected, ...(activeRow && !targets.includes(active) ? [activeRow] : []), ...(!selected.length && !activeRow && anchor ? [anchor] : [])];
 const current = previewRows.find(row => rowKey(row) === active) ?? previewRows[0];
 const previewStatus = (row: ReadingBatchRow) => !targets.includes(rowKey(row)) ? "未选入本批"
   : changed.has(rowKey(row)) ? "有变化" : exceptions.get(rowKey(row))?.preserve ? "整句保留"
   : skippedRows.has(rowKey(row)) ? "跳过未启用的效果" : "无变化";
 const textPresets = useMemo(() => skin.readingEffectPresets?.filter(row => row.kind === "text") ?? [], [skin]);
 const combined = useMemo(() => readingBatchCombinedText(textPresets, textSources), [textPresets, textSources]);
 const combinedDevices = useMemo(() => resolveReadingBatchRecipe(textPresets, {
   ...EMPTY_READING_BATCH_LAYER, devices: combinedDeviceLayers,
 }), [textPresets,combinedDeviceLayers]);
 const usingCombined = sourceId === combinedSourceId;
 const selectedTextPreset=textPresets.find(row=>row.id===sourceId);
 const recipeLibrary=useMemo(()=>{
   try { return { items: readReadingBatchRecipes(project), error: "" }; }
   catch(error) { return { items: [], error: (error as Error).message }; }
 },[project]);
 const source=useMemo(()=>{
   if (usingCombined) return {value: combined.text ? {text: combined.text} as WebReadingLineValue : {}, error: combined.text || combinedDevices.hasEffects ? "" : "请选择有效的组合来源。"};
   try{return {value:readingBatchSource(base,workingSkin,scope,sourceId),error:""};}catch(error){return {value:{},error:(error as Error).message};}
 },[base,workingSkin,scope,sourceId,usingCombined,combined.text,combinedDevices.hasEffects]);
 const availableDeviceEdits = useMemo(() => draftReuse?.deviceEdits ?? (usingCombined ? combinedDevices.deviceEdits : readingDeviceBatchEdits(source.value.devices)),
   [draftReuse, usingCombined, combinedDevices.deviceEdits, source.value.devices]);
 const deviceEdits = availableDeviceEdits.filter(edit => deviceKeys.includes(readingDeviceBatchEditKey(edit)));
 const deviceTextParameters:ReadingDeviceTextSelections = Object.fromEntries(
   Object.entries(deviceParameterPicks).filter(([key])=>deviceKeys.includes(key)),
 );
 const deviceRuleOperations:ReadingDeviceRuleSelections=Object.fromEntries(
   Object.entries(deviceRulePicks).filter(([key])=>deviceKeys.includes(key)),
 );
 const comparedDeviceGroups = deviceEdits.flatMap(edit=>{
   const source=readingDeviceTextSource(edit);
   if(!source)return [];
   const fields=deviceTextParameters[readingDeviceBatchEditKey(edit)]
     ?? (usingCombined ? availableReadingTextParameterFields(source.text, source.group) : []);
   return fields.length ? [{device:source.device,group:source.group,fields}] : [];
 });
 const preview=useMemo(()=>{try{return {project:current?readingBatchPreview(base,plan && after?plan.skin:skin,current.scope):null,error:""};}catch(error){return {project:null,error:(error as Error).message};}},[base,skin,plan,after,current?.scope.sceneId,current?.scope.textId]);
 const beforeSkin=plan&&current?resolveWebReadingPerformanceSkin(skin,current.scope,current.speakerId):undefined;
 const afterSkin=plan&&current?resolveWebReadingPerformanceSkin(plan.skin,current.scope,current.speakerId):undefined;
 const beforeObjects=beforeSkin && resolveWebReadingDeviceSkin(beforeSkin,previewDevice).readingObjects;
 const afterObjects=afterSkin && resolveWebReadingDeviceSkin(afterSkin,previewDevice).readingObjects;
 const changedRules=WEB_READING_ENSEMBLE_TARGETS.filter(target=>!sameReadingPart(beforeObjects?.[target]?.motionTiming,afterObjects?.[target]?.motionTiming));
 const hasRuleComparison = plan && current && (comparison==="rules" || changedRules.length > 0 ||
   deviceEdits.some(edit => edit.part.endsWith(":timing")) ||
   WEB_READING_ENSEMBLE_TARGETS.some(target => operations[`${target}:timing`] && operations[`${target}:timing`] !== "keep" || ruleOperations[target]));
 const comparedRuleDevices=WEB_READING_DEVICES.filter(device=>deviceEdits.some(edit=>edit.device===device && edit.part===`${comparisonTarget}:timing`));
 const sharedRuleOperation=operations[`${comparisonTarget}:timing`];
 const ruleScopes=[
   ...(ruleOperations[comparisonTarget] || sharedRuleOperation && sharedRuleOperation!=="keep"?["共用"]:[]),
   ...comparedRuleDevices.map(device=>deviceNames[device]),
 ];
 const comparisonCommonFields = (group: ReadingTextParameterGroup) => textParameters[group] ??
   (usingCombined && operations[`text:${group}`] === "replace"
     ? availableReadingTextParameterFields(source.value.text, group) : []);
 const comparedGroups=READING_TEXT_PARAMETER_GROUPS.filter(group=>comparisonCommonFields(group).length || comparedDeviceGroups.some(item=>item.group===group));
 const comparisonFields=new Set([
   ...comparisonCommonFields(comparisonGroup),
   ...comparedDeviceGroups.filter(item=>item.group===comparisonGroup).flatMap(item=>item.fields),
 ]);
 const comparisonScopes=[
   ...(comparisonCommonFields(comparisonGroup).length?["共用"]:[]),
   ...WEB_READING_DEVICES.filter(device=>comparedDeviceGroups.some(item=>item.device===device && item.group===comparisonGroup)).map(device=>deviceNames[device]),
 ];
 const comparedRevealFields = [...comparisonCommonFields("reveal"), ...comparedDeviceGroups.filter(item=>item.group === "reveal").flatMap(item=>item.fields)];
 const revealComparisonLabel = comparedRevealFields.some(isReadingRevealAppearanceField)
   ? comparedRevealFields.every(isReadingRevealAppearanceField) ? "单字入场外观" : "逐字节奏与单字入场"
   : READING_TEXT_PARAMETER_SETTINGS.reveal.label;
 const groupLabel = (group: ReadingTextParameterGroup) => group === "reveal" ? revealComparisonLabel : READING_TEXT_PARAMETER_SETTINGS[group].label;
 const textComparisonTitle=comparedGroups.length===1 ? `${groupLabel(comparedGroups[0]!)}参数对照` : "正文参数对照";
 const hasTextComparison=plan && current && comparedGroups.length>0;
 const comparisonDeviceLabel=comparison==="rules"?"对照规则设备":comparedGroups.length===1 && comparedGroups[0]==="textEntrance"?"对照入场设备":"对照正文设备";
 const reviewStatus = plan && current && (deviceEdits.length && targets.includes(rowKey(current))
   ? `${deviceNames[previewDevice]}演出${sameReadingPart(beforeObjects, afterObjects) ? "保持" : "有变化"}`
   : previewStatus(current));
 useEffect(()=>{dialog.current?.showModal();},[]);
 const invalidate=()=>{setPlan(null);setAfter(false);setReviewFilter("all");setComparison(null);setRuleConflicts([]);setShowRuleConflicts(false);setError("");};
 const resetDeviceSource = () => {
   setDeviceKeys([]);
   setDeviceParameterPicks({});
   setDeviceRulePicks({});
   setDeviceChoicesOpen(false);
 };
 const selectCombined = (sources: ReadingBatchTextSources, text: WebReadingTextEffect | undefined, setup?: ReadingBatchRecipeSetup) => {
   const parts = READING_TEXT_EFFECT_PARTS.filter(part => text && Object.hasOwn(text, part));
   const ids = new Set(parts.map(part => `text:${part}`));
   const nextOperations: Record<string, ReadingBatchOperation> = {};
   const nextParameters: Partial<Record<ReadingTextParameterGroup, readonly string[]>> = {};
   for (const part of parts) {
     const id = `text:${part}`;
     // A new category starts with the whole effect. Existing parameter picks stay narrow after a source swap.
     const retained = !setup && usingCombined && combined.text && Object.hasOwn(combined.text, part);
     nextOperations[id] = retained ? operations[id] ?? "keep" : "replace";
     const picked = retained && isReadingTextParameterGroup(part) ? textParameters[part] : undefined;
     if (picked && isReadingTextParameterGroup(part)) {
       const fields = availableReadingTextParameterFields(text, part, picked);
       if (fields.length) nextParameters[part] = fields;
       else nextOperations[id] = "keep";
     }
   }
   setExceptions(previous => new Map([...previous].flatMap(([key, exception]) => {
     const operations = usingCombined && !setup ? Object.fromEntries(Object.entries(exception.operations).filter(([id]) => ids.has(id))) : {};
     const keepTextParameters = usingCombined && !setup ? Object.fromEntries(READING_TEXT_PARAMETER_GROUPS.flatMap(group => {
       const fields = exception.keepTextParameters?.[group]?.filter(field => nextParameters[group]?.includes(field));
       return fields?.length ? [[group, fields] as const] : [];
     })) : {};
     const next = usingCombined && !setup ? { ...exception, operations, keepTextParameters }
       : { preserve: exception.preserve, operations, keepTextParameters };
     return hasReadingLineException(next) ? [[key, next] as const] : [];
   })));
   setSourceId(combinedSourceId);
   setTextSources(sources);
   setOperations(setup?.operations ?? nextOperations);
   setTextParameters(setup?.textParameters ?? nextParameters);
   setRuleOperations({});
   if (!usingCombined && !setup) {
     resetDeviceSource();
     setDeviceKeys(combinedDevices.deviceEdits.map(readingDeviceBatchEditKey));
     setDeviceParameterPicks(combinedDevices.deviceTextParameters);
     setDeviceChoicesOpen(combinedDevices.hasEffects);
   }
   invalidate();
 };
 const changeSource = (value: string) => {
   if (value === combinedSourceId && (combined.text || combinedDevices.hasEffects)) {
     selectCombined(textSources, combined.text);
     return;
   }
   setSourceId(value);
   resetDeviceSource();
   setOperations(previous => usingCombined ? {"text:reveal":"replace"}
     : {...previous,...Object.fromEntries(Object.keys(textParameters).map(group=>[`text:${group}`,"keep"]))});
   setTextParameters({});
   setExceptions(previous => new Map([...previous].flatMap(([key, exception]) => {
     const operations = usingCombined ? {} : exception.operations;
     return exception.preserve || Object.keys(operations).length
       ? [[key, { preserve: exception.preserve, operations }] as const] : [];
   })));
   invalidate();
 };
 const openTextSources = (trigger: HTMLButtonElement) => {
   textSourcesTrigger.current = trigger;
   setTextSourcesDraft(selectedTextPreset ? batchTextSourcesForPreset(selectedTextPreset) : textSources);
 };
 const closeTextSources = () => {
   setTextSourcesDraft(undefined);
   requestAnimationFrame(() => textSourcesTrigger.current?.focus({preventScroll:true}));
 };
 const closeRecipes = () => {
   setRecipeOpen(false);
   requestAnimationFrame(() => recipeTrigger.current?.focus({preventScroll:true}));
 };
 const writeRecipes = (recipes: readonly ReadingBatchRecipe[], id: string, message: string, keepOpen = false) => {
   if (stale || !onRecipeProjectChange || recipeLibrary.error) throw Error("工程已改变，请重新打开批量套用。");
   const next = writeReadingBatchRecipes(project, recipes);
   const previous = expectedRecipeWrite.current;
   expectedRecipeWrite.current = next;
   try { onRecipeProjectChange(next); }
   catch (error) { expectedRecipeWrite.current = previous; throw error; }
   setRecipeId(id);
   setRecipeNotice(message);
   if(!keepOpen)closeRecipes();
 };
 const loadRecipe = (recipe: ReadingBatchRecipe) => {
   const loaded=resolveReadingBatchRecipe(textPresets,recipe);
   if (!loaded.hasEffects || stale) return;
   selectCombined(loaded.sources,loaded.text,loaded);
   setCombinedDeviceLayers(recipe.devices ?? {});
   resetDeviceSource();
   setDeviceKeys(loaded.deviceEdits.map(readingDeviceBatchEditKey));
   setDeviceParameterPicks(loaded.deviceTextParameters);
   setDeviceChoicesOpen(!!loaded.deviceEdits.length);
   setRecipeId(recipe.id);
   setRecipeNotice(`已载入「${recipe.name}」的 ${loaded.choices.length + loaded.deviceEdits.length} 项效果。${loaded.issues.length ? `已跳过 ${loaded.issues.length} 项。` : ""}`);
   closeRecipes();
 };
 const toggleDeviceEdits = (keys: readonly string[], checked: boolean) => {
   setDeviceKeys(previous => checked ? [...new Set([...previous, ...keys])] : previous.filter(key => !keys.includes(key)));
   invalidate();
 };
 const chooseDeviceParameters = (key:string,fields:readonly string[]|undefined) => {
   setDeviceParameterPicks(previous=>{
     const next={...previous};
     if(fields)next[key]=fields;else delete next[key];
     return next;
   });
   toggleDeviceEdits([key],true);
 };
 const chooseDeviceRules=(key:string,fields:ReadingBatchRuleFields|undefined)=>{
   setDeviceRulePicks(previous=>{
     const next={...previous};
     if(fields)next[key]=fields;else delete next[key];
     return next;
   });
   toggleDeviceEdits([key],true);
 };
 const openComparison = (kind: ComparisonKind, trigger: HTMLButtonElement) => {
   comparisonButton.current=trigger;
   if (kind==="rules" && changedRules.length && !changedRules.includes(comparisonTarget)) setComparisonTarget(changedRules[0]!);
   if (kind==="text" && !comparedGroups.includes(comparisonGroup)) setComparisonGroup(comparedGroups[0]!);
   setComparison(kind);
 };
 const closeComparison = () => {
   setComparison(null);
   requestAnimationFrame(() => {
     const trigger=comparisonButton.current;
     if(trigger?.isConnected)trigger.focus({preventScroll:true});
     else dialog.current?.querySelector<HTMLElement>('[aria-label="外观预览设备"]')?.focus({preventScroll:true});
   });
 };
 const select=(keys:string[])=>{if(keys.length>READING_BATCH_LIMIT){setError(`一次最多选择${READING_BATCH_LIMIT}句，当前选择保持。`);return;}setTargets(keys);if(keys.length && !keys.includes(active))setActive(keys[0]!);invalidate();};
 const visibleParts=usingCombined ? READING_LINE_PARTS.filter(part=>readingBatchPart(source.value,part).present)
   : showAllParts?READING_LINE_PARTS:READING_LINE_PARTS.filter(part=>draftReuse?.operations[part.id] || operations[part.id] && operations[part.id]!=="keep" || ruleOperations[part.target as WebReadingEnsembleTarget] && part.field==="timing" || isReadingTextParameterGroup(part.field) && textParameters[part.field]);
 const exceptionParts = READING_LINE_PARTS.filter(part =>
   visibleParts.includes(part) || exceptionTarget && exceptions.get(rowKey(exceptionTarget))?.operations[part.id] !== undefined);
 const setPart=(id:string,value:ReadingBatchOperation)=>{setOperations({...operations,[id]:value});invalidate();};
 const quick=(all:boolean)=>{setRuleOperations({});setTextParameters({});setOperations(Object.fromEntries(READING_LINE_PARTS.map(part=>[part.id,readingBatchPart(source.value,part).present && (all || part.target==="text")?"replace":"keep"])));invalidate();};
 const chooseTextParameters = (group: ReadingTextParameterGroup, fields: readonly string[] | undefined) => {
   const next={...textParameters};
   if(fields)next[group]=fields;else delete next[group];
   setTextParameters(next);
   invalidate();
 };
 const chooseExceptionTarget = (key: string) => { setRuleReview(null); setExceptionKey(key); setActive(key); setReviewFilter("all"); };
 const editException = (exception: ReadingBatchLineException) => {
   if (!exceptionTarget) return;
   const key = rowKey(exceptionTarget);
   const next = new Map(exceptions);
   if (hasReadingLineException(exception)) next.set(key, exception);
   else next.delete(key);
   setExceptions(next);
   setRuleReview(null);
   invalidate();
 };
 const generate=()=>{try{
   if(stale)throw Error("工程已改变，请关闭后重新打开批量套用。");
   const selectedExceptions = new Map([...exceptions].filter(([key]) => targets.includes(key)));
   const result = applyReadingLineBatch(base, workingSkin, source.value, selected.map(row => row.scope), operations, ruleOperations, selectedExceptions, {deviceEdits,textParameters,deviceTextParameters,deviceRuleOperations});
   if(current)readingBatchPreview(base,result.skin,current.scope);
   setPlan(result);setAfter(true);setReviewFilter("all");setRuleConflicts([]);setShowRuleConflicts(false);setError("");setCompactPane("preview");
 }catch(error){
   setError((error as Error).message);
   setPlan(null);
   if(error instanceof ReadingBatchRuleConflictsError){
     setRuleConflicts(error.conflicts);
     setShowRuleConflicts(true);
   }else{
     setRuleConflicts([]);
     setShowRuleConflicts(false);
   }
 }};
 const deviceChoices = <ReadingDeviceBatchChoices edits={availableDeviceEdits} checkedKeys={deviceKeys}
   selectedParameters={deviceParameterPicks} onParameters={chooseDeviceParameters}
   selectedRules={deviceRulePicks} onRules={chooseDeviceRules}
   onToggle={(key, checked) => toggleDeviceEdits([key], checked)} onDevice={toggleDeviceEdits} />;
 const textSourceSummary = !draftReuse && textPresets.length > 0 && <div className="reading-batch-source reading-batch-text-source-summary">
   <div>
     <strong>{usingCombined ? "本批组合来源" : "按类别组合正文预设"}</strong>
     {usingCombined && <ul>{combined.choices.map(({part,preset}) => <li key={part}>
       <span>{WEB_READING_TEXT_EFFECT_PART_LABELS[part]}</span><strong>{preset.name}</strong>
     </li>)}</ul>}
     {usingCombined && !!deviceEdits.length && <small>{deviceEdits.length} 项分端正文效果</small>}
   </div>
   <button type="button" aria-haspopup="dialog" onClick={event => openTextSources(event.currentTarget)}>
     {usingCombined ? "调整组合来源" : "组合正文预设"}
   </button>
 </div>;
 const recipeControl = !draftReuse && onRecipeProjectChange && (textPresets.length > 0 || recipeLibrary.items.length > 0 || recipeLibrary.error) &&
   <div className="reading-batch-actions">
     <button type="button" aria-haspopup="dialog" ref={recipeTrigger} disabled={stale} onClick={() => setRecipeOpen(true)}>
       正文批量方案{recipeLibrary.items.length > 0 && ` · ${recipeLibrary.items.length}`}
     </button>
     {recipeNotice && <small role="status">{recipeNotice}</small>}
   </div>;
 return <dialog ref={dialog} className="reading-motion-trigger-dialog reading-line-batch-dialog" aria-label="多句正文与反馈套用" onCancel={event=>{if(event.target!==event.currentTarget)return;event.preventDefault();event.stopPropagation();onClose();}}>
  <header><div><small>{draftReuse?"本句草稿":"READING · REUSE"}</small><h2>{draftReuse?"用本句草稿编辑多句":"把演出套用到多句台词"}</h2>
    <p>{draftReuse?"先选其他台词，再逐句静音试读。确认时本句草稿和所选台词一次采用。":"逐类保留、取用、清除或恢复继承。预览后一次采用；正文、角色默认和未选台词保留。"}</p></div><button type="button" onClick={onClose}>{draftReuse?"返回本句草稿":"取消批量套用"}</button></header>
  <div className="reading-line-batch-body" data-compact-pane={compactPane}>
   <nav className="reading-batch-compact-nav" aria-label="批量设置与试读">
    <button type="button" aria-pressed={compactPane==="settings"} onClick={()=>setCompactPane("settings")}>套用设置</button>
    <button type="button" aria-pressed={compactPane==="preview"} onClick={()=>setCompactPane("preview")}>静音试读</button>
   </nav>
   <section className="reading-line-batch-inspector"><nav aria-label="批量套用步骤"><button type="button" aria-pressed={task==="targets"} onClick={()=>setTask("targets")}>{draftReuse?"1 选择台词":"1 选择来源与台词"}</button><button type="button" aria-pressed={task==="parts"} onClick={()=>setTask("parts")}>2 设置套用类别</button><button type="button" aria-pressed={task==="exceptions"} onClick={()=>{if(exceptionTarget)chooseExceptionTarget(rowKey(exceptionTarget));setTask("exceptions");}}>3 单句例外{exceptionCount > 0 && ` · ${exceptionCount}`}</button></nav>
   {task==="targets"?<>
    {!draftReuse && <label>演出来源<select aria-label="批量演出来源" value={sourceId} onChange={event=>changeSource(event.target.value)}>
      <option value="current">当前这句的实际演出（含本句覆盖）</option>
      <option value="defaults">当前角色／旁白默认（含统一设置）</option>
      {(combined.text || combinedDevices.hasEffects) && <option value={combinedSourceId}>本批组合的正文效果</option>}
      <optgroup label="阅读搭配">
        {READING_ENSEMBLE_STARTS.map(row=><option key={row.id} value={row.id}>{row.name} · 内置</option>)}
        {skin.readingEnsemblePresets?.map(row=><option key={row.id} value={row.id}>{row.name} · 我的搭配</option>)}
      </optgroup>
      {!!skin.readingEffectPresets?.some(row=>row.kind==="text") && <optgroup label="正文效果预设">
        {skin.readingEffectPresets.filter(row=>row.kind==="text").map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
      </optgroup>}
    </select></label>}
    {textSourceSummary}
    {recipeControl}
    <p className="reading-batch-source">{draftReuse ? "当前草稿" : sourceId === "current" ? "来源台词" : "基准台词"} · {anchor?speakerName(anchor.speakerId):"已失效"} · {anchor?.text}
      {draftReuse && <small>{hasDraftChanges
        ? `默认勾选本次改动：${draftCommonCount} 类共用设置、${draftDeviceCount} 项分端设置。${draftPartialCount ? `其中 ${draftPartialCount} 项只取用改过的参数。` : ""}`
        : "请在下一步选择要从本句取用的类别。"}可逐项取消或设为单句例外。</small>}
      {!draftReuse && availableDeviceEdits.length > 0 && <small>所选来源有 {availableDeviceEdits.length} 项分端设置，可在下一步勾选。</small>}
    </p>
    <div className="reading-batch-filters"><label>场景<select aria-label="套用目标场景" value={scene} onChange={event=>{setScene(event.target.value);setPage(0);}}><option value="">所有场景</option>{base.scenes.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}</select></label><label>说话人<select aria-label="套用目标说话人" value={speaker} onChange={event=>{setSpeaker(event.target.value);setPage(0);}}><option value="all">全部角色与旁白</option>{[...new Set(rows.map(row=>JSON.stringify(row.speakerId)))].map(id=><option key={id} value={id}>{speakerName(JSON.parse(id) as string|null)}</option>)}</select></label></div><label>查找台词<input aria-label="查找套用目标" value={query} onChange={event=>{setQuery(event.target.value);setPage(0);}} placeholder="按正文或角色名称筛选"/></label>
    <div className="reading-batch-actions"><strong>已选{selected.length}句 · 匹配{filtered.length}句</strong><button type="button" disabled={!filtered.length || stale} onClick={()=>select([...new Set([...targets,...filtered.map(row=>webReadingLineKey(row.scope))])])}>勾选全部匹配</button><button type="button" disabled={!selected.length} onClick={()=>select([])}>清空目标</button></div>
    <div className="reading-batch-targets" aria-label="套用目标台词">{!shown.length&&<p>当前筛选没有可选台词，可切换场景或清除搜索。</p>}{shown.map(row => {
      const key = rowKey(row), isSelected = targets.includes(key), exception = exceptions.get(key);
      const count = READING_LINE_PARTS.filter(part => readingLinePartOwned(skin, row.scope, part)).length;
      return <div className="reading-batch-target" key={key}>
        <label><input type="checkbox" aria-label={`套用第${row.index + 1}段：${speakerName(row.speakerId)} · ${row.text.slice(0, 32)}`} checked={isSelected} disabled={stale}
          onChange={event => select(event.target.checked ? [...targets, key] : targets.filter(id => id !== key))} />
          <span><strong>{String(row.index + 1).padStart(2, "0")} · {speakerName(row.speakerId)} <small>{row.sceneTitle}</small></strong><span>{row.text}</span>
          <small>{isSelected && exception ? exception.preserve ? "整句保留" : "有单句例外" : count ? `本句独立${count}类` : "继承角色／旁白或统一设置"}</small></span>
        </label>
        <button type="button" onClick={() => { setActive(key); setReviewFilter("all"); setCompactPane("preview"); }}>试读</button>
        {isSelected && <button type="button" aria-label={`编辑第${row.index + 1}段例外`}
          onClick={() => { chooseExceptionTarget(key); setTask("exceptions"); }}>例外</button>}
      </div>;
    })}</div>
    {pages>1 && <div className="reading-batch-actions"><button type="button" disabled={!page} onClick={()=>setPage(page-1)}>上一页</button><span>{Math.min(page+1,pages)}/{pages}</span><button type="button" disabled={page>=pages-1} onClick={()=>setPage(page+1)}>下一页</button></div>}<button type="button" disabled={!selected.length} onClick={()=>setTask("parts")}>继续设置套用类别</button>
   </>:task==="parts"?<>
    <p>已选{selected.length}句。{draftDeviceCount ? "分端勾选要套用的演出改动。" : "取用来源会成为各句独立设置，恢复继承则使用各自上层的设置。"}</p>
    <div className="reading-batch-actions">
      {draftReuse ? <button type="button" onClick={() => {
        setOperations(draftReuse.operations);
        setDeviceKeys(draftReuse.deviceEdits.map(readingDeviceBatchEditKey));
        setDeviceParameterPicks(draftReuse.deviceTextParameters);
        setDeviceRulePicks(draftReuse.deviceRuleOperations);
        setRuleOperations(draftReuse.ruleOperations);
        setTextParameters(draftReuse.textParameters);
        setShowAllParts(!hasDraftChanges);
        invalidate();
      }}>仅套用本次改动</button> : <button type="button" onClick={() => quick(false)}>仅取正文效果</button>}
      <button type="button" onClick={() => quick(true)}>{draftDeviceCount ? "取用共用项" : "取用正文与反馈"}</button>
      <button type="button" onClick={() => { setOperations({}); setDeviceKeys([]); setDeviceParameterPicks({}); setDeviceRulePicks({}); setRuleOperations({}); setTextParameters({}); invalidate(); }}>全部保留</button>
      {draftReuse && <button type="button" aria-pressed={showAllParts} onClick={() => setShowAllParts(!showAllParts)}>
        {showAllParts ? "收起本次未改类别" : "显示全部类别"}
      </button>}
    </div>
    {usingCombined && textSourceSummary}
    {recipeControl}
    {draftReuse ? deviceChoices : availableDeviceEdits.length > 0 && <details className="reading-batch-device-source" key={sourceId}
      open={deviceChoicesOpen} onToggle={event => setDeviceChoicesOpen(event.currentTarget.open)}>
      <summary>双端独立演出 · 已选 {deviceKeys.length} / {availableDeviceEdits.length}</summary>
      {deviceChoices}
    </details>}
    <div className="reading-batch-parts">{visibleParts.map(part => {
      const item = readingBatchPart(source.value,part);
      const timingTarget = part.field==="timing" ? part.target as WebReadingEnsembleTarget : undefined;
      const timingSource = timingTarget && source.value.tracks?.find(row=>row.target===timingTarget);
      const detail = timingSource?.timingFields
        ? `来源仅携带${timingSource.timingFields.length}维，其他目标值保持`
        : item.present ? item.value===null ? "来源明确清除" : "来源已携带" : "来源未携带，取用时保留目标";
      const group = isReadingTextParameterGroup(part.field) ? part.field : undefined;
      const picked = group ? textParameters[group] : undefined;
      const editingFields = picked !== undefined || timingTarget && !!ruleOperations[timingTarget];
      const restoringWhole = draftReuse && (group || timingTarget) && operations[part.id]==="replace" && !editingFields;
      return <div className="reading-batch-part" key={part.id}>
        <label><span>{part.label}<small>{restoringWhole ? "按整组取用" : detail}</small></span>
          <select aria-label={`套用类别：${part.label}`} disabled={!!editingFields} value={editingFields ? "fields" : operations[part.id] ?? "keep"}
            onChange={event=>setPart(part.id,event.target.value as ReadingBatchOperation)}>
            {editingFields && <option value="fields">{timingTarget ? "逐维度处理" : "逐项取用"}</option>}
            <option value="keep">保留目标</option><option value="replace" disabled={!item.present}>取用来源</option>
            <option value="clear">明确清除，不继承</option><option value="inherit">恢复继承</option>
          </select>
        </label>
        {timingTarget && <ReadingSharedRuleFields target={timingTarget} label={part.label.replace("触发规则","")}
          source={timingSource} value={ruleOperations[timingTarget]} onChange={value=>{
            const next={...ruleOperations};
            if(value)next[timingTarget]=value;else delete next[timingTarget];
            setRuleOperations(next);
            invalidate();
          }}/>}
        {group && hasReadingTextParameters(source.value.text,group) && <section className="reading-batch-text-parameters">
          <label><input type="checkbox" checked={picked!==undefined} onChange={event=>
            chooseTextParameters(group,event.target.checked?READING_TEXT_PARAMETER_SETTINGS[group].defaultFields:undefined)
          }/>逐项取用{group === "reveal" && source.value.text?.reveal?.effect === "custom" ? "逐字呈现" : READING_TEXT_PARAMETER_SETTINGS[group].label}参数</label>
          {picked && <>
            <ReadingTextParameterPicker group={group} fields={availableReadingTextParameterFields(source.value.text,group)} picked={picked}
              formatValue={field=>readingTextParameterValue(source.value.text,group,field)}
              onChange={value=>chooseTextParameters(group,value)}/>
            <small>调整共用效果。{READING_TEXT_PARAMETER_SETTINGS[group].help}</small>
            {group === "reveal" && picked.some(isReadingRevealAppearanceField) && <small>单字入场外观只取用到启用自定单字入场的台词。</small>}
          </>}
        </section>}
      </div>;
    })}</div>
    <details><summary>清除与继承有什么区别？</summary><p>清除会保存本句的明确空值：逐字设置回到游戏文字参数，装饰／重点词／连续效果移除，反馈动作关闭，触发规则回到对象出现时。恢复继承则移除本句这一类覆盖，让角色／旁白和统一设置继续生效。</p></details>
   </>
   : <ReadingLineExceptionEditor rows={selected} target={exceptionTarget} exception={exceptionTarget ? exceptions.get(rowKey(exceptionTarget)) ?? noException : noException}
       source={source.value} original={skin} operations={operations} ruleOperations={ruleOperations} parts={exceptionParts} deviceEdits={deviceEdits}
       textParameters={textParameters} deviceTextParameters={deviceTextParameters} deviceRuleOperations={deviceRuleOperations}
       review={ruleReview && exceptionTarget && webReadingLineKey(ruleReview.scope)===rowKey(exceptionTarget)?ruleReview:undefined}
       onTarget={chooseExceptionTarget} onEdit={editException} />}
   {(error || source.error || preview.error) && <p role="alert">{error || source.error || preview.error}</p>}{stale && <p role="alert">工程已改变，请关闭后重新打开，当前预览不会写入工程。</p>}
  </section><section className="reading-line-batch-preview"><div className="reading-batch-preview-tools">
    <label>试读目标<select aria-label="批量演出试读目标" disabled={!previewRows.length} value={current ? rowKey(current) : ""} onChange={event => setActive(event.target.value)}>
      {!previewRows.length && <option value="">当前筛选没有台词</option>}
      {previewRows.map(row => <option key={rowKey(row)} value={rowKey(row)}>{rowCaption(row)}{plan && ` · ${previewStatus(row)}`}</option>)}
    </select></label>
    <div><button type="button" aria-pressed={!after} onClick={()=>setAfter(false)}>原设置</button><button type="button" aria-pressed={after} disabled={!plan} onClick={()=>setAfter(true)}>套用后</button></div>
  </div>
  <div className="reading-batch-review">
    <p>{current ? `静音预览 · ${plan && after ? "套用后" : "原设置"}${reviewStatus ? ` · ${reviewStatus}` : ""}` : "当前筛选没有台词。"}</p>
    {plan && <label><span className="sr-only">筛选试读结果</span><select aria-label="筛选试读结果" value={reviewFilter} onChange={event => setReviewFilter(event.target.value as ReviewFilter)}>
      <option value="all">全部试读目标</option><option value="changed">有变化 · {changed.size}</option><option value="unchanged">保持原样 · {selected.length - changed.size}</option>
    </select></label>}
  </div>
   {(hasRuleComparison || hasTextComparison) && <div className="reading-batch-comparison-actions">
     {hasRuleComparison && <button type="button" aria-haspopup="dialog" aria-expanded={comparison==="rules"}
       onClick={event=>openComparison("rules",event.currentTarget)}>反馈规则前后对照</button>}
     {hasTextComparison && <button type="button" aria-haspopup="dialog" aria-expanded={comparison==="text"}
       onClick={event=>openComparison("text",event.currentTarget)}>{textComparisonTitle}</button>}
   </div>}
    <PlayerSkinPreview key={current ? rowKey(current) : "no-target"} project={preview.project} reader={reader}
      surface="reading" setSurface={()=>{}} fixedSurface fitHeight readingScope={current?.scope} readingLineBase={skin.libraryOnly}
      previewDevice={previewDevice} onPreviewDevice={setPreviewDevice} readingObject={{target:"text",state:"normal"}} previewLabel="多句套用 · 静音预览"/>
  </section></div>
  <footer><div><button type="button" disabled={!selected.length || stale || !!source.error} onClick={generate}>生成套用预览</button>
    {!!ruleConflicts.length && <button ref={ruleConflictButton} type="button" aria-haspopup="dialog"
      onClick={()=>setShowRuleConflicts(true)}>查看 {ruleConflicts.length} 处反馈规则冲突</button>}
    {!ruleConflicts.length && <small role="status">{plan?`已选${selected.length}句，实际修改${changed.size}句，${selected.length - changed.size}句保持原样。${skipSummary}采用后可一次撤销。`:"更改来源、目标或操作后，请先生成预览。"}</small>}</div><button type="button" disabled={!changed.size || stale || !!preview.error} onClick={()=>{if(plan){onApply(plan.skin);onClose();}}}>{draftReuse?`采用本句并套用到 ${changed.size || selected.length} 句`:`采用到${changed.size || selected.length}句`}</button></footer>
  {textSourcesDraft && <ReadingBatchTextSourcesDialog presets={textPresets} initial={textSourcesDraft} onClose={closeTextSources}
    onApply={(sources, text) => { selectCombined(sources, text); closeTextSources(); }}/>}
  {recipeOpen && <ReadingBatchRecipeDialog library={recipeLibrary.items} libraryError={recipeLibrary.error} presets={textPresets}
    preview={stale ? undefined : { project: base, skin, scope: (current ?? anchor)?.scope ?? scope,
      sample: (current ?? anchor)?.text ?? "", reader, device: previewDevice }}
    initialId={recipeId} draft={captureReadingBatchRecipe(usingCombined ? textSources
      : selectedTextPreset ? batchTextSourcesForPreset(selectedTextPreset) : {}, {operations,textParameters},
      usingCombined ? {layers:combinedDeviceLayers, edits:deviceEdits, fields:deviceTextParameters} : undefined)}
    onWrite={writeRecipes} onLoad={loadRecipe} onClose={closeRecipes} onExport={async(recipe,signal)=>{
      if(stale)throw Error("工程已改变，请重新打开批量套用。");
      const required=readingBundleRequiredPresets([recipe]);
      const bytes=await exportReadingTextPresetBundle(project,textPresets.filter(row=>required.has(row.id)),reader,{recipes:[recipe],signal});
      signal.throwIfAborted();
      downloadSkinBundle(bytes,recipe.name,"worldtextpreset.zip");
    }}/>}
  {showRuleConflicts && !!ruleConflicts.length && <WorkspaceDialog title="检查反馈规则冲突"
    className="reading-batch-rule-dialog" onClose={()=>{
      setShowRuleConflicts(false);
      requestAnimationFrame(()=>ruleConflictButton.current?.focus({preventScroll:true}));
    }}>
    <p>以下台词合并后，效果会在开始前或开始时结束。可逐句调整开始或结束时机，再生成预览。</p>
    <ul className="reading-batch-rule-conflicts">
      {ruleConflicts.map(item=>{
        const key=webReadingLineKey(item.scope),row=rows.find(row=>rowKey(row)===key);
        const label=objectNames[item.target];
        const deviceLabel=item.device?deviceNames[item.device]:"";
        return <li key={`${key}:${item.device ?? "shared"}:${item.target}`}>
          <div><strong>{deviceLabel && `${deviceLabel} · `}{label}</strong>{row && <p>{rowCaption(row)}</p>}
            <small>开始 · {WEB_READING_MOTION_WHEN[item.when]}<br/>结束 · {WEB_READING_MOTION_UNTIL[item.until ?? "condition"]}</small>
          </div>
          <button type="button" aria-label={`设置第 ${(row?.index ?? 0) + 1} 段${deviceLabel}${label}例外`} onClick={()=>{
            setShowRuleConflicts(false);
            chooseExceptionTarget(key);
            setRuleReview({...item});
            if(item.device)setPreviewDevice(item.device);
            setComparisonTarget(item.target);
            setTask("exceptions");
            setCompactPane("settings");
          }}>设置例外</button>
        </li>;
      })}
    </ul>
  </WorkspaceDialog>}
  {comparison && plan && current && <WorkspaceDialog title={comparison==="rules"?"反馈规则前后对照":textComparisonTitle} location={current.sceneTitle}
    className="reading-batch-rule-dialog" onClose={closeComparison} initialFocusLabel={comparisonDeviceLabel}>
    <div className="reading-batch-rule-selectors">
      <label>设备<select aria-label={comparisonDeviceLabel} value={previewDevice} onChange={event => setPreviewDevice(event.target.value as WebReadingDevice)}>
        {WEB_READING_DEVICES.map(device => <option key={device} value={device}>{deviceNames[device]}</option>)}
      </select></label>
      {comparison==="rules" && <label>对象<select aria-label="对照规则对象" value={comparisonTarget} onChange={event => setComparisonTarget(event.target.value as WebReadingEnsembleTarget)}>
        {WEB_READING_ENSEMBLE_TARGETS.map(target => <option key={target} value={target}>{objectNames[target]}</option>)}
      </select></label>}
      {comparison==="text" && comparedGroups.length>1 && <label>参数组<select aria-label="对照正文参数组" value={comparisonGroup}
        onChange={event=>setComparisonGroup(event.target.value as ReadingTextParameterGroup)}>
        {comparedGroups.map(group=><option key={group} value={group}>{groupLabel(group)}</option>)}
      </select></label>}
    </div>
    {comparison==="rules" ? <>
      {!!comparedRuleDevices.length && <p>本批规则取用范围 · {ruleScopes.join("、")}</p>}
      <ReadingTimingComparison before={beforeObjects?.[comparisonTarget]?.motionTiming} after={afterObjects?.[comparisonTarget]?.motionTiming}/>
    </>
      : <>
      {comparedDeviceGroups.some(item=>item.group===comparisonGroup) && <p>本批取用范围 · {comparisonScopes.join("、")}</p>}
      <table className="reading-timing-comparison">
        <thead><tr><th>参数</th><th>原设置</th><th>套用后</th></tr></thead>
        <tbody>{[...comparisonFields].map(field=>{
          const before=readingTextParameterValue(beforeObjects?.text,comparisonGroup,field);
          const after=readingTextParameterValue(afterObjects?.text,comparisonGroup,field);
          return <tr key={field} data-text-parameter-change={before!==after || undefined}>
            <th scope="row">{READING_TEXT_PARAMETER_SETTINGS[comparisonGroup].fields[field]}</th>
            <td>{before}</td><td>{after}</td>
          </tr>;
        })}</tbody>
      </table>
      </>}
  </WorkspaceDialog>}
 </dialog>;
}
