import { useState } from "react";
import { WEB_READING_OBJECT_LABELS, WEB_READING_PART_LABELS, type WebReadingObjectTarget, type WebReadingPart, type WebReadingStyleSelection } from "@world-studio/project-domain";
import { ReadingStyleSelectionFields } from "./ReadingStyleSelectionFields";
import { readingMotionFields, READING_EFFECT_FIELDS, type ReadingEffectField } from "./reading-effect-selection";
import { WorkspaceDialog } from "./WorkspaceDialog";

export interface ReadingObjectReuseScope {
  readonly parts: readonly WebReadingPart[];
  readonly merge: boolean;
  readonly style: WebReadingStyleSelection;
  readonly motion: readonly ReadingEffectField[];
}

export function readingObjectPartApplies(part: WebReadingPart, target: WebReadingObjectTarget): boolean {
  if (part === "options") return target === "choice" || target === "choiceNumber";
  if (part === "content") return target === "indicator" || target === "choicePrompt" || target === "choiceNumber";
  return true;
}

const sections = [
  { id: "parts", label: "套用类别" },
  { id: "style", label: "细选外观属性与状态", part: "style" },
  { id: "motion", label: "细分要借用的动效参数", part: "motion" },
] as const;

export function ReadingObjectReuseOptions({ target, scope, onApply, onClose }: {
  target: WebReadingObjectTarget;
  scope: ReadingObjectReuseScope;
  onApply(scope: ReadingObjectReuseScope): void;
  onClose(): void;
}) {
  const [draft, setDraft] = useState(scope);
  const [section, setSection] = useState<(typeof sections)[number]["id"]>("parts");
  const parts = (Object.entries(WEB_READING_PART_LABELS) as [WebReadingPart, string][])
    .filter(([part]) => readingObjectPartApplies(part, target));
  return <WorkspaceDialog title="选择套用的参数" location={WEB_READING_OBJECT_LABELS[target]} className="reading-reuse-options-dialog" onClose={onClose}>
    <nav className="reading-reuse-options-tabs" aria-label="套用参数分区">
      {sections.map(item => <button key={item.id} type="button" aria-pressed={item.id === section}
        disabled={"part" in item && !draft.parts.includes(item.part)} onClick={() => setSection(item.id)}>{item.label}</button>)}
    </nav>
    <div className="reading-reuse-options-fields" key={section}>
      {section === "parts" && <>
        <fieldset className="reading-effect-field-grid">
          <legend>只套用这些类别</legend>
          {parts.map(([part, label]) => <label className="reading-text-check" key={part}>
            <input type="checkbox" aria-label={`对象样式参数：${label}`} checked={draft.parts.includes(part)} onChange={event => {
              const checked = event.target.checked;
              setDraft(current => ({ ...current, parts: checked ? [...current.parts, part] : current.parts.filter(value => value !== part) }));
            }} />{label}
          </label>)}
        </fieldset>
        <label className="reading-text-check"><input type="checkbox" aria-label="对象样式只叠加已设置参数" checked={draft.merge}
          onChange={event => { const merge = event.target.checked; setDraft(current => ({ ...current, merge })); }} />只叠加已设置参数</label>
        <small>套用所选类别时，未设置字段默认恢复继承。勾选叠加可保留未配置字段，外观按状态合并。</small>
      </>}
      {section === "style" && <ReadingStyleSelectionFields expanded prefix="对象样式" value={draft.style} targets={[target]}
        onChange={style => setDraft(current => ({ ...current, style }))} />}
      {section === "motion" && <>
        <fieldset className="reading-effect-field-grid">
          <legend>保留未勾选的文字与阶段参数</legend>
          {readingMotionFields(target).map(key => <label className="reading-text-check" key={key}>
            <input type="checkbox" aria-label={`对象取用参数：${READING_EFFECT_FIELDS[key]}`} checked={draft.motion.includes(key)} onChange={event => {
              const checked = event.target.checked;
              setDraft(current => ({ ...current, motion: checked ? [...current.motion, key] : current.motion.filter(value => value !== key) }));
            }} />{READING_EFFECT_FIELDS[key]}
          </label>)}
        </fieldset>
        <small>只叠加与恢复继承沿用套用类别的设置。具体选项按场景、分支和选项身份对应，跨工程可只借用统一状态。选项按钮反馈按完整阶段取用。</small>
      </>}
    </div>
    <footer className="reading-reuse-options-actions">
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" onClick={() => onApply(draft)}>确认取用范围</button>
    </footer>
  </WorkspaceDialog>;
}
