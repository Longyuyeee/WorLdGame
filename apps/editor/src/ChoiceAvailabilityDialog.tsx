import { useEffect, useMemo, useRef, useState } from "react";
import { activityText, readActivityBoard, type CanonicalProject } from "@world-studio/project-domain";
import type { StoryVariable } from "@world-studio/story-core";
import { CHOICE_AVAILABILITY_FIELDS, parseTypedExpression } from "@world-studio/story-language";
import type { AssetLibraryReader } from "./asset-library-card";
import type { ChoiceDraft } from "./choice-edit";
import { choiceAvailabilityError, choiceAvailabilityPreview, choiceAvailabilityResult, choiceTrialDefaults, readChoiceTrial } from "./choice-availability";
import { choiceConditionSource, readChoiceCondition, type ChoiceConditionInput } from "./choice-condition-rules";
import { CHOICE_CONDITION_LABELS, ChoiceConditionControl, type ChoiceConditionField } from "./ChoiceConditionControl";
import { ChoiceTrialComparisonDialog, type ChoiceTrialCases } from "./ChoiceTrialComparisonDialog";
import { PlayerSkinPreview } from "./player-skin-preview";
import "./styles/choice-availability.css";

const fields = ["visibleWhen", "enabledWhen"] as const;
type ConditionOption = Omit<ChoiceDraft["options"][number], ChoiceConditionField | "disabledReason"> & {
  readonly visibleWhen?: ChoiceConditionInput | undefined;
  readonly enabledWhen?: ChoiceConditionInput | undefined;
  readonly disabledReason?: string | undefined;
};
type Pane = "rules" | "preview";
const readOption = ({ visibleWhen, enabledWhen, ...option }: ChoiceDraft["options"][number], variables: readonly StoryVariable[]): ConditionOption => ({
  ...option,
  ...(visibleWhen === undefined ? {} : { visibleWhen: readChoiceCondition(visibleWhen, variables) }),
  ...(enabledWhen === undefined ? {} : { enabledWhen: readChoiceCondition(enabledWhen, variables) }),
});
const writeOption = ({ visibleWhen, enabledWhen, disabledReason, ...option }: ConditionOption, variables: readonly StoryVariable[]): ChoiceDraft["options"][number] => ({
  ...option,
  ...(visibleWhen === undefined ? {} : { visibleWhen: choiceConditionSource(visibleWhen, variables) }),
  ...(enabledWhen === undefined ? {} : { enabledWhen: choiceConditionSource(enabledWhen, variables) }),
  ...(disabledReason === undefined ? {} : { disabledReason }),
});
const fieldInitial = (option: ConditionOption | undefined) => option?.visibleWhen && !option.enabledWhen ? "visibleWhen" : "enabledWhen";
const conditionSummary = (field: ChoiceConditionField, value: ChoiceConditionInput | undefined) =>
  value?.kind === "rules" ? `${value.rules.length} 条规则` : value ? "表达式" : field === "visibleWhen" ? "始终显示" : "始终可选";

export function ChoiceAvailabilityDialog({ project, reader, sceneId, choiceId, draft: initial, optionId, variables, pendingChanges = false, onApply, onClose }: {
  readonly project: CanonicalProject | null;
  readonly reader: AssetLibraryReader | null;
  readonly sceneId: string;
  readonly choiceId: string;
  readonly draft: ChoiceDraft;
  readonly optionId: string;
  readonly variables: readonly StoryVariable[];
  readonly pendingChanges?: boolean;
  readonly onApply: (draft: ChoiceDraft) => void;
  readonly onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const comparisonEntry = useRef<HTMLButtonElement>(null);
  const optionEntry = useRef<HTMLSelectElement>(null);
  const [history, setHistory] = useState(() => [initial.options.map(option => readOption(option, variables))]);
  const [cursor, setCursor] = useState(0);
  const [selected, setSelected] = useState(optionId);
  const [field, setField] = useState<ChoiceConditionField>(() => fieldInitial(history[0]!.find(option => option.id === optionId)));
  const [pane, setPane] = useState<Pane>("rules");
  const [targets, setTargets] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [values, setValues] = useState(() => choiceTrialDefaults(variables));
  const [comparison, setComparison] = useState<ChoiceTrialCases>();
  const [comparing, setComparing] = useState(false);
  const [activeTrial, setActiveTrial] = useState<keyof ChoiceTrialCases>();
  useEffect(() => { dialog.current?.showModal(); }, []);

  const options = history[cursor]!;
  const option = options.find(item => item.id === selected);
  const draft = useMemo<ChoiceDraft>(() => ({ prompt: initial.prompt, options: options.map(item => writeOption(item, variables)) }), [initial.prompt, options, variables]);
  const dirty = draft.options.some((item, index) => CHOICE_AVAILABILITY_FIELDS.some(name => item[name] !== initial.options[index]?.[name]));
  const problems = draft.options.map(item => choiceAvailabilityError(item, variables));
  const valid = problems.every(problem => !problem);
  const selectedProblem = problems[options.findIndex(item => item.id === selected)];
  const write = (next: ConditionOption[]) => {
    if (JSON.stringify(next) === JSON.stringify(options)) return;
    const rows = [...history.slice(0, cursor + 1), next].slice(-40);
    setHistory(rows);
    setCursor(rows.length - 1);
    setMessage("");
  };
  const patch = (change: Pick<ConditionOption, ChoiceConditionField | "disabledReason">) => write(options.map(item =>
    item.id === selected ? { ...item, ...change } : item));
  const selectOption = (id: string) => {
    setSelected(id);
    setField(fieldInitial(options.find(item => item.id === id)));
    setTargets([]);
    setMessage("");
  };
  const copyToSelected = () => {
    if (!option) return;
    const { visibleWhen, enabledWhen, disabledReason } = option;
    write(options.map(item => targets.includes(item.id) ? { ...item, visibleWhen, enabledWhen, disabledReason } : item));
    setMessage(`已复制到 ${targets.length} 项，可撤销。`);
  };

  const referenced = new Set(options.flatMap(item => fields.flatMap(name => {
    const condition = item[name];
    if (!condition) return [];
    return condition.kind === "rules" ? condition.rules.map(rule => rule.variable)
      : parseTypedExpression(condition.source).identifiers.map(reference => reference.name);
  })));
  const { values: trial, invalid } = readChoiceTrial(variables, values);
  const invalidTrial = invalid.size > 0;
  const results = draft.options.map(item => ({ ...choiceAvailabilityResult(item, trial, variables), option: item }));
  const available = results.filter(item => item.visible && item.enabled && !item.problem).length;
  const trialKey = JSON.stringify(trial);
  const board = useMemo(()=>project && readActivityBoard(project,{sceneId,choiceId}),[project,sceneId,choiceId]);
  const preview = useMemo(() => project && valid && !invalidTrial ? choiceAvailabilityPreview(project, sceneId, choiceId, draft, JSON.parse(trialKey)) : null,
    [project, valid, invalidTrial, sceneId, choiceId, draft, trialKey]);
  const updateValue = (id: string, value: string) => {
    setValues({ ...values, [id]: value });
    setActiveTrial(undefined);
  };
  const closeComparison = (focus: HTMLElement | null = comparisonEntry.current) => {
    setComparing(false);
    requestAnimationFrame(() => { if (focus?.isConnected) focus.focus({ preventScroll: true }); });
  };
  const trialField = (item: StoryVariable) => <label key={item.id}><span>{item.name}</span>{item.type === "boolean" ?
    <select aria-label={`试看 ${item.name}`} value={values[item.id] ?? String(item.defaultValue)}
      onChange={event => updateValue(item.id, event.currentTarget.value)}><option value="true">是</option><option value="false">否</option></select> :
    <input aria-label={`试看 ${item.name}`} type={item.type === "number" ? "number" : "text"} step="any"
      maxLength={item.type === "string" ? 200 : undefined} value={values[item.id] ?? String(item.defaultValue)}
      onChange={event => updateValue(item.id, event.currentTarget.value)}/>}</label>;

  return <dialog ref={dialog} className="reading-motion-trigger-dialog choice-availability-dialog" aria-label="选项显示与可选条件"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><h2>分支条件</h2><button type="button" onClick={onClose}>取消本轮条件</button></header>
    <nav className="choice-mobile-panes" aria-label="分支条件工作区">
      <button type="button" aria-pressed={pane === "rules"} onClick={() => setPane("rules")}>编辑规则</button>
      <button type="button" aria-pressed={pane === "preview"} onClick={() => setPane("preview")}>试看效果</button>
    </nav>
    <div className="reading-motion-trigger-body" data-pane={pane}>
      <section className="reading-motion-trigger-inspector" aria-label="分支规则设置">
        <label>编辑选项<select ref={optionEntry} autoFocus aria-label="条件编辑选项" value={selected} onChange={event => selectOption(event.currentTarget.value)}>
          {options.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.label}</option>)}
        </select></label>
        {option && <>
          <nav className="choice-condition-targets" aria-label="控制选项显示或可选">
            {fields.map(name => <button type="button" key={name} aria-label={CHOICE_CONDITION_LABELS[name]} aria-pressed={field === name} onClick={() => setField(name)}>
              <strong>{CHOICE_CONDITION_LABELS[name]}</strong><small>{conditionSummary(name, option[name])}</small>
            </button>)}
          </nav>
          <ChoiceConditionControl field={field} value={option[field]} variables={variables} trial={invalidTrial ? null : trial}
            onChange={value => patch({ [field]: value })}/>
          {field === "enabledWhen" && option.enabledWhen !== undefined && <label>不可选原因<input aria-label="不可选原因"
            value={option.disabledReason ?? ""} maxLength={500} placeholder="例如：先到潮汐记录核对灯号"
            onChange={event => patch({ disabledReason: event.currentTarget.value || undefined })}/></label>}
          {selectedProblem && <p role="alert">{selectedProblem}</p>}
          {!selectedProblem && !valid && <p role="status">其他选项的条件需要修正，可切换选项查看。</p>}
          <details className="choice-condition-copy"><summary>复用或重置条件</summary>
            {options.length > 1 && <><p>把显示条件、可选条件和锁定原因复制到所选项。</p>
              {options.filter(item => item.id !== selected).map(item => <label key={item.id}><input type="checkbox"
                checked={targets.includes(item.id)} onChange={event => setTargets(event.currentTarget.checked ? [...targets, item.id] : targets.filter(id => id !== item.id))}/>{item.label}</label>)}
              <button type="button" disabled={!valid || !targets.length} onClick={copyToSelected}>复制条件到所选项</button></>}
            <button type="button" disabled={!option.visibleWhen && !option.enabledWhen && !option.disabledReason}
              onClick={() => patch({ visibleWhen: undefined, enabledWhen: undefined, disabledReason: undefined })}>恢复本项始终显示与可选</button>
          </details>
        </>}
        <p role="status" className="choice-condition-message">{message}</p>
      </section>
      <section className="reading-motion-trigger-preview" aria-label="分支条件试看">
        {variables.length > 0 && <div className="choice-trial-comparison-entry">
          <button ref={comparisonEntry} type="button" onClick={() => {
            if (!comparison) setComparison({ A: choiceTrialDefaults(variables), B: values });
            setPane("preview");
            setComparing(true);
          }}>比较两组变量</button>
          {board && <small>{{journal:"日程手记",map:"地点地图",counter:"商店货架"}[board.layout]} · 临时变量</small>}
          {activeTrial && <small>舞台当前 · 情境 {activeTrial}</small>}
        </div>}
        <ul className="choice-condition-results" aria-label="条件试看结果">{results.map(item => <li key={item.option.id}
          data-result={item.problem ? "error" : !item.visible ? "hidden" : !item.enabled ? "locked" : "ready"}>
          <strong>{item.problem ? "条件有误" : !item.visible ? "隐藏" : !item.enabled ? "锁定" : "可选"}</strong><span>{activityText(item.option.label,trial)}</span>
          {item.visible && !item.enabled && !item.problem && <small>{activityText(item.option.disabledReason ?? "尚未满足选择条件",trial)}</small>}
        </li>)}</ul>
        {variables.length > 0 && <details className="choice-condition-variables">
          <summary>临时变量试看 · {available} 项可选</summary>
          <div className="choice-trial-fields">
            <p>只在当前分支测试这些值，作品的变量初始值继续保留。</p>
            {variables.filter(item => referenced.has(item.id)).map(trialField)}
            {variables.some(item => !referenced.has(item.id)) && <details><summary>{referenced.size ? "其他变量" : "选择试看的变量"}</summary>
              {variables.filter(item => !referenced.has(item.id)).map(trialField)}
            </details>}
            <button type="button" onClick={() => { setValues(choiceTrialDefaults(variables)); setActiveTrial(undefined); }}>恢复作品默认值</button>
          </div>
        </details>}
        {invalidTrial && <p role="alert">试看数值须为有限数字。</p>}
        {!invalidTrial && !available && valid && <p className="choice-condition-warning" role="status">当前试看没有可选项。可以保留一个始终可选的出口。</p>}
        {valid && available > 0 && options.every(item => item.visibleWhen || item.enabledWhen) &&
          <p className="choice-condition-warning">所有选项都受条件控制。可试不同的变量值，确认玩家始终有路可走。</p>}
        {preview && <PlayerSkinPreview project={project} storyPreview={preview} reader={reader} surface="choice" setSurface={() => undefined}
          fixedSurface fitHeight {...(board ? {readOnlyStage:true, activityTrial:{sceneId,choiceId,board}} :
            {readingObject:{target:"choice" as const,state:"normal" as const,appearanceOnly:true}})} storyPreviewLabel="当前分支 · 条件与临时变量"/>}
        {!valid && <p>修正条件后恢复真实播放器预览。</p>}
      </section>
    </div>
    <footer>
      <div>
        <button type="button" disabled={!cursor} onClick={() => { setCursor(cursor - 1); setMessage(""); }}>撤销条件调整</button>
        <button type="button" disabled={cursor === history.length - 1} onClick={() => { setCursor(cursor + 1); setMessage(""); }}>重做条件调整</button>
      </div>
      <button type="button" disabled={!valid || !(dirty || pendingChanges)} onClick={() => {
        try { onApply(draft); onClose(); }
        catch (reason) { setMessage(reason instanceof Error ? reason.message : String(reason)); setPane("rules"); }
      }}>应用条件与分支</button>
    </footer>
    {comparing && comparison && <ChoiceTrialComparisonDialog draft={draft} variables={variables} referenced={referenced} values={comparison}
      onChange={setComparison} onClose={() => closeComparison()} onTry={which => {
        setValues(comparison[which]); setActiveTrial(which); setPane("preview"); closeComparison();
      }} onEdit={(id, targetField) => {
        selectOption(id);
        setPane("rules");
        if (targetField) setField(targetField);
        closeComparison(targetField
          ? dialog.current?.querySelector<HTMLButtonElement>(`.choice-condition-targets button[aria-label="${CHOICE_CONDITION_LABELS[targetField]}"]`) ?? optionEntry.current
          : optionEntry.current);
      }}/>}
  </dialog>;
}
