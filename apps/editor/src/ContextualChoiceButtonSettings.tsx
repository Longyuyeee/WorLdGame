import { useMemo, useRef, useState } from "react";
import {
  WEB_LAYOUT_CHOICE_BINDING_LIMIT,
  type CanonicalProject,
  type WebChoiceOptionScope,
  type WebLayoutComponent,
} from "@world-studio/project-domain";
import { choiceEffectBranches, choiceEffectBranchKey } from "./choice-option-effects";
import { componentLabel } from "./layout-component-authoring";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function ContextualChoiceButtonSettings({ component, project, onApply }: {
  component: WebLayoutComponent;
  project: CanonicalProject;
  onApply: (bindings: readonly WebChoiceOptionScope[] | undefined, only: boolean | undefined) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<WebChoiceOptionScope[] | null>(null);
  const [branchKey, setBranchKey] = useState("");
  const [optionId, setOptionId] = useState("");
  const [only, setOnly] = useState(false);
  const open = draft !== null;
  const branches = useMemo(() => open ? choiceEffectBranches(project) : [], [open, project]);
  const branch = branches.find(row => choiceEffectBranchKey(row) === branchKey);
  const existing = draft?.find(row => choiceEffectBranchKey(row) === branchKey);
  const canAdd = !!branch && !!branch.options.some(option => option.id === optionId) &&
    (existing ? existing.optionId !== optionId : (draft?.length ?? 0) < WEB_LAYOUT_CHOICE_BINDING_LIMIT);
  const close = () => {
    setDraft(null);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const count = component.choiceBindings?.length ?? 0;
  return (
    <div className="layout-contextual-item-button">
      <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => {
        setDraft([...(component.choiceBindings ?? [])]);
        setBranchKey("");
        setOptionId("");
        setOnly(component.choiceBindingsOnly === true);
      }}>
        {count > 0 ? `剧情选项 · 已绑定 ${count} 个` : "绑定剧情选项"}
      </button>
      {draft && <WorkspaceDialog className="contextual-item-dialog contextual-choice-dialog"
        title="绑定剧情选项" location={`阅读页 · ${componentLabel(component)}`} onClose={close}>
        <label>剧情分支
          <select aria-label="剧情分支" value={branchKey} onChange={event => {
            const key = event.currentTarget.value;
            const selected = branches.find(row => choiceEffectBranchKey(row) === key);
            const previous = draft.find(row => choiceEffectBranchKey(row) === key)?.optionId ?? "";
            setBranchKey(key);
            setOptionId(selected?.options.some(option => option.id === previous) ? previous : "");
          }}>
            <option value="">选择分支</option>
            {branches.map(row => <option key={choiceEffectBranchKey(row)} value={choiceEffectBranchKey(row)}>
              {row.title === row.prompt ? row.title : `${row.title} · ${row.prompt.slice(0, 45)}`}
            </option>)}
          </select>
        </label>
        <label>这个按钮执行的选项
          <select aria-label="这个按钮执行的选项" value={optionId} disabled={!branch} onChange={event => setOptionId(event.currentTarget.value)}>
            <option value="">选择选项</option>
            {branch?.options.map((option, index) => <option key={option.id} value={option.id}>{index + 1}. {option.label}</option>)}
          </select>
        </label>
        <button type="button" disabled={!canAdd} onClick={() => {
          if (!branch || !canAdd) return;
          const target = { sceneId: branch.sceneId, choiceId: branch.choiceId, optionId };
          setDraft(existing ? draft.map(row => row === existing ? target : row) : [...draft, target]);
        }}>{existing && existing.optionId !== optionId ? "替换绑定" : "添加绑定"}</button>
        {draft.length > 0 && <fieldset className="layout-contextual-item-list">
          <legend>已绑定选项</legend>
          {draft.map(row => {
            const key = choiceEffectBranchKey(row);
            const source = branches.find(value => choiceEffectBranchKey(value) === key);
            const option = source?.options.find(value => value.id === row.optionId);
            return <div className="contextual-choice-binding-row" key={key}>
              <span>{source?.title ?? "原剧情分支已不存在"}<small>{option?.label ?? "原选项已不存在"}</small></span>
              <button type="button" aria-label={`移除绑定：${option?.label ?? source?.title ?? row.optionId}`}
                onClick={() => setDraft(draft.filter(value => value !== row))}>移除</button>
            </div>;
          })}
        </fieldset>}
        {draft.length >= WEB_LAYOUT_CHOICE_BINDING_LIMIT && <small>此按钮的绑定数量已达上限。</small>}
        <label className="contextual-choice-binding-toggle">
          <input type="checkbox" checked={only} disabled={!draft.length} onChange={event => setOnly(event.currentTarget.checked)} />
          只在命中绑定时显示
        </label>
        <p>同一分支绑定一个选项。按钮使用自己的位置、文字和外观。若此按钮在当前设备隐藏或不可用，玩家仍可点原选项。</p>
        <footer>
          <button type="button" onClick={close}>取消</button>
          <button type="button" className="studio-primary" onClick={() => {
            onApply(draft.length ? draft : undefined, draft.length && only ? true : undefined);
            close();
          }}>采用到页面草稿</button>
        </footer>
      </WorkspaceDialog>}
    </div>
  );
}
