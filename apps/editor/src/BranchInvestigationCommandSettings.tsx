import { useState } from "react";
import {
  BRANCH_INVESTIGATION_GRID_COLUMNS, BRANCH_INVESTIGATION_GRID_ROWS, branchInvestigationCommands, isBranchInvestigationSlots,
  type BranchInvestigation, type BranchInvestigationCommand, type BranchInvestigationCommandLooks, type BranchInvestigationDock,
  type BranchInvestigationSlot, type BranchInvestigationSlots, type GameplayDevice,
} from "@world-studio/project-domain";
import { ReadingEffectColorField } from "./ReadingTextFields";

const states = { normal: "普通", hover: "悬停与焦点", pressed: "按下", disabled: "禁用" } as const;
const docks = { above: "插画上方", below: "插画下方" } as const;
const colors = { background: "背景", color: "文字", borderColor: "边线" } as const;
const numbers = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, index) => first + index);

export function BranchInvestigationCommandSettings({ labels, slots, looks, onSlots, onLooks }: {
  labels: Partial<Record<BranchInvestigationCommand, string>>;
  slots: NonNullable<BranchInvestigation["actionSlots"]>;
  looks: BranchInvestigationCommandLooks;
  onSlots: (device: GameplayDevice, slots: BranchInvestigationSlots) => void;
  onLooks: (looks: BranchInvestigationCommandLooks) => void;
}) {
  const [device, setDevice] = useState<GameplayDevice>("desktop");
  const [selected, setSelected] = useState<BranchInvestigationCommand>("inspect");
  const [state, setState] = useState<keyof typeof states>("normal");
  const actions = (Object.keys(branchInvestigationCommands) as BranchInvestigationCommand[]).filter(id => labels[id]);
  const action = actions.includes(selected) ? selected : actions[0];
  if (!action) return null;
  const positions: BranchInvestigationSlots = slots[device] ?? {};
  const slot = positions[action];
  const look = looks[action];
  const invalid = !isBranchInvestigationSlots(positions);
  const editSlot = (patch: Partial<BranchInvestigationSlot>) => {
    if (slot) onSlots(device, { ...positions, [action]: { ...slot, ...patch } });
  };
  function setDock(dock: BranchInvestigationDock | "auto") {
    if (!action) return;
    const { [action]: _previous, ...rest } = positions;
    if (dock === "auto") return onSlots(device, rest);
    if (slot?.dock === dock) return;
    const occupied = new Set<number>();
    for (const id of Object.keys(rest) as BranchInvestigationCommand[]) {
      const position = positions[id];
      if (position?.dock === dock) occupied.add(position.row);
    }
    const row = numbers(1, BRANCH_INVESTIGATION_GRID_ROWS).find(index => !occupied.has(index)) ?? 1;
    onSlots(device, { ...rest, [action]: { dock, row, column: 1, columns: device === "mobile" ? 4 : 3 } });
  }
  function updateLook(key: keyof typeof colors, color: string) {
    if (!action) return;
    const { [key]: _previous, ...rest } = look?.[state] ?? {};
    const style = color ? { ...rest, [key]: color } : rest;
    const { [state]: _state, ...previous } = look ?? {};
    const next = Object.keys(style).length ? { ...previous, [state]: style } : previous;
    const { [action]: _action, ...other } = looks;
    onLooks(Object.keys(next).length ? { ...other, [action]: next } : other);
  }
  function previewButton(id: BranchInvestigationCommand) {
    const position = positions[id], appearance = looks[id];
    const preview = id === action ? { ...appearance?.normal, ...appearance?.[state] } : appearance?.normal;
    return <button key={id} type="button" aria-pressed={id === action}
      style={{ gridRow: position?.row, gridColumn: position ? `${position.column} / span ${position.columns}` : undefined,
        color: preview?.color, background: preview?.background, borderColor: preview?.borderColor }}
      onClick={() => setSelected(id)}>{labels[id]}</button>;
  }
  const automatic = actions.filter(id => !positions[id]);
  return <details className="branch-investigation-progress-settings branch-investigation-commands">
    <summary>操作区排布与样式</summary>
    <div className="branch-investigation-command-fields">
      <label>预览设备<select aria-label="预览设备" value={device} onChange={event => setDevice(event.currentTarget.value as GameplayDevice)}>
        <option value="desktop">横屏</option><option value="mobile">窄屏</option>
      </select></label>
      <label>编辑命令<select aria-label="编辑命令" value={action} onChange={event => setSelected(event.currentTarget.value as BranchInvestigationCommand)}>
        {actions.map(id => <option key={id} value={id}>{labels[id]}</option>)}
      </select></label>
      <label>按钮位置<select aria-label="按钮位置" value={slot?.dock ?? "auto"} onChange={event => setDock(event.currentTarget.value as BranchInvestigationDock | "auto")}>
        <option value="auto">随操作条自动排布</option>
        <option value="above">{docks.above}</option><option value="below">{docks.below}</option>
      </select></label>
      {slot && <>
        <label>行<select aria-label="按钮行" value={slot.row} onChange={event => editSlot({ row: Number(event.currentTarget.value) })}>
          {numbers(1, BRANCH_INVESTIGATION_GRID_ROWS).map(row => <option key={row}>{row}</option>)}
        </select></label>
        <label>起始列<select aria-label="按钮起始列" value={slot.column} onChange={event => editSlot({ column: Number(event.currentTarget.value) })}>
          {numbers(1, BRANCH_INVESTIGATION_GRID_COLUMNS + 1 - slot.columns).map(column => <option key={column}>{column}</option>)}
        </select></label>
        <label>宽度<select aria-label="按钮宽度" value={slot.columns} onChange={event => {
          const columns = Number(event.currentTarget.value);
          editSlot({ columns, column: Math.min(slot.column, BRANCH_INVESTIGATION_GRID_COLUMNS + 1 - columns) });
        }}>
          {numbers(2, BRANCH_INVESTIGATION_GRID_COLUMNS).map(columns => <option key={columns} value={columns}>{columns} 列</option>)}
        </select></label>
      </>}
    </div>
    {invalid && <p role="alert">本设备有按钮位置重叠。请调整行、起始列或宽度。</p>}
    <div className="branch-investigation-command-board" data-command-device={device}>
      {(["above", "below"] as const).map(dock => {
        const positioned = actions.filter(id => positions[id]?.dock === dock);
        if (!positioned.length) return null;
        return <section key={dock} aria-label={docks[dock]}>
          <small>{docks[dock]}</small>
          <div className="branch-investigation-command-grid">
            {positioned.map(previewButton)}
          </div>
        </section>;
      })}
      {automatic.length > 0 && <section aria-label="自动排布">
        <small>随操作条自动排布</small>
        <div className="branch-investigation-command-auto">{automatic.map(previewButton)}</div>
      </section>}
    </div>
    <label>外观状态<select aria-label="外观状态" value={state} onChange={event => setState(event.currentTarget.value as keyof typeof states)}>
      {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <div className="branch-investigation-command-fields">
      {(Object.keys(colors) as (keyof typeof colors)[]).map(key => <ReadingEffectColorField key={key}
        label={`按钮${colors[key]}`} value={look?.[state]?.[key] ?? ""} onChange={color => updateLook(key, color)} />)}
    </div>
    <small>排布按设备保存。颜色两端共用，留空时沿用主题。</small>
  </details>;
}
