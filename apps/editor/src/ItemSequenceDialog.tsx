import { useState } from "react";
import {
  createStableId, createVariableEntity, itemOutcomeProblem, sharedItemClockVariables,
  type CanonicalProject, type ItemCommandRoute, type JsonObject, type SharedInventory,
} from "@world-studio/project-domain";
import { buildItemSequenceRoutes, type ItemSequenceDraft, type ItemSequenceStep } from "./item-sequence-rules";
import { ItemCostField } from "./ItemCostField";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/item-sequence-dialog.css";

const newVariable = "@new";
type StepRow = ItemSequenceStep & { id: number };
const emptyStep = (id: number): StepRow => ({ id, itemId: "", feedback: "", consume: false });

export function ItemSequenceDialog({ label, project, inventory, routes, onLine, onApply, onClose }: {
  label: string;
  project: CanonicalProject;
  inventory: SharedInventory;
  routes: readonly ItemCommandRoute[];
  onLine: boolean;
  onApply: (generated: ItemCommandRoute[], variable: JsonObject | undefined) => void;
  onClose: () => void;
}) {
  const [generatedId] = useState(() => createStableId("item_sequence", crypto.randomUUID()));
  const [steps, setSteps] = useState<StepRow[]>([emptyStep(1), emptyStep(2)]);
  const [nextId, setNextId] = useState(3);
  const [selectedVariable, setSelectedVariable] = useState(newVariable);
  const [name, setName] = useState("出示阶段");
  const [start, setStart] = useState(0);
  const [completeSceneId, setCompleteSceneId] = useState("");
  const [wrongFeedback, setWrongFeedback] = useState("这份资料无法核对当前问题。");
  const [decoys, setDecoys] = useState<string[]>([]);
  const [penaltyId, setPenaltyId] = useState("");
  const [deduction, setDeduction] = useState(1);
  const [failureSceneId, setFailureSceneId] = useState("");
  const [error, setError] = useState("");
  const numbers = sharedItemClockVariables(project, inventory).filter(row => row.type === "number" && row.scope === "story");
  const correct = new Set(steps.map(step => step.itemId));
  const selectedItems = new Set([...correct, ...decoys]);
  const replaced = routes.filter(route => !route.categoryId && selectedItems.has(route.itemId))
    .map(route => inventory.items.find(item => item.id === route.itemId)?.name ?? route.itemId);
  const ready = steps.every(step => inventory.items.some(item => item.id === step.itemId)) &&
    Number.isSafeInteger(start) && Number.isSafeInteger(start + steps.length) &&
    (selectedVariable !== newVariable || !!name.trim()) &&
    (!penaltyId || Number.isSafeInteger(deduction) && deduction > 0);

  function modify(id: number, patch: Partial<ItemSequenceStep>) {
    setSteps(rows => rows.map(row => row.id === id ? { ...row, ...patch } : row));
    setError("");
  }
  function move(index: number, offset: -1 | 1) {
    const next = [...steps];
    const to = index + offset;
    [next[index], next[to]] = [next[to]!, next[index]!];
    setSteps(next);
  }
  function adopt() {
    const variable = selectedVariable === newVariable ? createVariableEntity(generatedId, name.trim(), "number", start, "story") : undefined;
    const draft: ItemSequenceDraft = {
      variableId: variable ? generatedId : selectedVariable, start, steps,
      decoys: decoys.filter(itemId => !correct.has(itemId)), completeSceneId, wrongFeedback,
      ...(penaltyId ? { penalty: { variableId: penaltyId, amount: deduction, failureSceneId } } : {}),
    };
    const generated = buildItemSequenceRoutes(draft);
    const prepared = variable ? { ...project, variables: { ...project.variables, variables: [...project.variables.variables, variable] } } : project;
    for (const route of generated) {
      const problem = itemOutcomeProblem(prepared, inventory.items, route.outcomes!, onLine, route);
      if (problem) {
        setError(problem);
        return;
      }
    }
    onApply(generated, variable);
  }

  return <WorkspaceDialog title="按阶段编排出示" location={label} className="item-sequence-dialog"
    initialFocusLabel="第 1 阶段正确出示" onClose={onClose}
    footer={<footer><button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!ready} onClick={adopt}>采用阶段规则</button></footer>}>
    <section aria-label="出示顺序" className="item-sequence-steps">
      {steps.map((row, index) => {
        const phase = `第 ${index + 1} 阶段`;
        const profile = inventory.items.find(item => item.id === row.itemId)?.profile;
        return <article key={row.id}>
          <header><h3>{phase}</h3>
            <div className="item-sequence-actions">
              <button type="button" aria-label={`上移${phase}`} disabled={index === 0} onClick={() => move(index, -1)}>上移</button>
              <button type="button" aria-label={`下移${phase}`} disabled={index === steps.length - 1} onClick={() => move(index, 1)}>下移</button>
              <button type="button" aria-label={`移除${phase}`} disabled={steps.length === 2}
                onClick={() => setSteps(rows => rows.filter(step => step.id !== row.id))}>移除</button>
            </div>
          </header>
          <label>正确出示<select aria-label={phase + "正确出示"} value={row.itemId}
            onChange={event => modify(row.id, { itemId: event.target.value, consume: false })}>
            <option value="">请选择道具或人物档案</option>
            {inventory.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label>命中反馈<input aria-label={phase + "命中反馈"} maxLength={220} value={row.feedback}
            onChange={event => modify(row.id, { feedback: event.target.value })}/></label>
          {row.itemId && !profile && <ItemCostField cost={row} label={"第 " + (index + 1) + " 步"}
            onChange={next => { setSteps(rows => rows.map(r => r === row ? next : r)); setError(""); }} />}
        </article>;
      })}
      <button type="button" onClick={() => { setSteps(rows => [...rows, emptyStep(nextId)]); setNextId(nextId + 1); }}>添加阶段</button>
    </section>
    <section aria-label="阶段参数" className="item-sequence-parameters">
      <label>阶段变量<select aria-label="阶段变量" value={selectedVariable} onChange={event => {
        const id = event.target.value;
        setSelectedVariable(id);
        if (penaltyId === id) setPenaltyId("");
        const value = project.variables.variables.find(variable => variable.id === id)?.defaultValue;
        setStart(typeof value === "number" ? value : 0);
      }}>
        <option value={newVariable}>新建数值变量</option>
        {numbers.map(variable => <option key={variable.id} value={variable.id}>{variable.name}</option>)}
      </select></label>
      {selectedVariable === newVariable && <label>新变量名称<input aria-label="新阶段变量名称" value={name} maxLength={60}
        onChange={event => setName(event.target.value)}/></label>}
      <label>起始阶段值<input type="number" value={Number.isFinite(start) ? start : ""} onChange={event => setStart(event.target.valueAsNumber)}/></label>
      {selectedVariable !== newVariable && <small>开始这一轮时，剧情要把阶段变量设到这个值。</small>}
      <label>完成后前往<select aria-label="完成后前往" value={completeSceneId} onChange={event => setCompleteSceneId(event.target.value)}>
        <option value="">留在当前处</option>
        {project.scenes.map(scene => <option key={scene.id} value={scene.id}>{scene.title}</option>)}
      </select></label>
      <label>错误出示反馈<input aria-label="错误出示反馈" value={wrongFeedback} maxLength={220} onChange={event => setWrongFeedback(event.target.value)}/></label>
      <div className="item-sequence-fields">
        <label>错误扣减<select aria-label="错误扣减变量" value={penaltyId} onChange={event => setPenaltyId(event.target.value)}>
          <option value="">不扣减</option>
          {numbers.filter(variable => variable.id !== selectedVariable).map(variable => <option key={variable.id} value={variable.id}>{variable.name}</option>)}
        </select></label>
        {penaltyId && <label>每次扣减<input type="number" min={1} value={Number.isFinite(deduction) ? deduction : ""} onChange={event => setDeduction(event.target.valueAsNumber)}/></label>}
      </div>
      {penaltyId && <>
        <label>扣尽后前往<select aria-label="扣尽后前往" value={failureSceneId} onChange={event => setFailureSceneId(event.target.value)}>
          <option value="">留在当前处</option>
          {project.scenes.map(scene => <option key={scene.id} value={scene.id}>{scene.title}</option>)}
        </select></label>
      </>}
      <details><summary>允许出示的干扰项</summary>
        <p>选中的道具也会出现在选物窗口，出示后走错误结果。</p>
        {inventory.items.filter(item => !correct.has(item.id)).map(item => <label key={item.id} className="item-sequence-check">
          <input type="checkbox" checked={decoys.includes(item.id)} onChange={event =>
            setDecoys(ids => event.target.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))}/>
          {item.name}
        </label>)}
      </details>
      <p>答对进入下一阶段。答错保留阶段。采用后可继续编辑生成的道具规则。</p>
      {!!replaced.length && <p>这些道具已有使用结果，采用后会替换它们的结果：{replaced.join("、")}。</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  </WorkspaceDialog>;
}
