import { useState } from "react";
import { investigationObjectIcons, type InvestigationObjectAction } from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function InvestigationObjectActionsDialog({owner, options, initial, onApply, onClose}: {
  owner: string;
  options: readonly {id: string; label: string}[];
  initial: readonly InvestigationObjectAction[] | undefined;
  onApply: (value: readonly InvestigationObjectAction[] | undefined) => void;
  onClose: () => void;
}) {
  const [actions, setActions] = useState<readonly InvestigationObjectAction[]>(initial ?? [{optionId:owner, icon:"inspect", label:"观察"}]);
  const label = (id: string) => options.find(option => option.id === id)?.label ?? id;
  const available = options.filter(option => !actions.some(action => action.optionId === option.id));
  function update(index: number, action: InvestigationObjectAction) {
    setActions(rows => rows.map((row,i) => i === index ? action : row));
  }
  function move(index: number, offset: number) {
    setActions(rows => {
      const order = [...rows];
      order.splice(index + offset, 0, ...order.splice(index, 1));
      return order;
    });
  }
  return <WorkspaceDialog title="物件操作" location={label(owner)} onClose={onClose} className="investigation-object-editor"
    footer={<footer>{initial && <button type="button" onClick={() => onApply(undefined)}>恢复单击调查</button>}
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" onClick={() => onApply(actions)}>应用物件操作</button></footer>}>
    <p>点中「{label(owner)}」后，玩家可以就地选择动作。每个动作沿用所选分支的出现条件、道具和剧情。</p>
    {actions.map((action,index) => <fieldset key={action.optionId}><legend>{label(action.optionId)}{action.optionId === owner ? " · 本物件" : ""}</legend>
      <label>按钮文字<input aria-label="按钮文字" value={action.label ?? ""} maxLength={24} placeholder={label(action.optionId)}
        onChange={e => {const {label: _old,...rest} = action; const value = e.target.value; update(index,value.trim() ? {...rest,label:value} : rest);}}/></label>
      <label>图标<select aria-label="图标" value={action.icon} onChange={e => update(index,{...action,icon:e.target.value as InvestigationObjectAction["icon"]})}>
        {Object.entries(investigationObjectIcons).map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <div><button type="button" disabled={!index} onClick={() => move(index,-1)}>前移</button>
        <button type="button" disabled={index === actions.length-1} onClick={() => move(index,1)}>后移</button>
        {action.optionId !== owner && <button type="button" onClick={() => setActions(rows => rows.filter(row => row.optionId !== action.optionId))}>移除</button>}</div>
    </fieldset>)}
    <label>添加分支动作<select aria-label="添加分支动作" value="" onChange={e => {
      const id = e.currentTarget.value;
      if (id) setActions(rows => [...rows,{optionId:id,icon:"use"}]);
    }}><option value="">选择一个分支选项</option>{available.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
    {!available.length && <p>更多动作可在「编辑分支」中新增选项并设置目标场景。</p>}
  </WorkspaceDialog>;
}
