import { useState } from "react";
import type { CanonicalProject, ItemCommandTarget } from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/item-targets.css";

export function ItemTargetsDialog({
  project,
  initial,
  onApply,
  onClose,
}: {
  project: CanonicalProject;
  initial: readonly ItemCommandTarget[];
  onApply: (targets: ItemCommandTarget[]) => void;
  onClose: () => void;
}) {
  const [targets, setTargets] = useState([...initial]);
  function patch(id: string, change: (target: ItemCommandTarget) => ItemCommandTarget) {
    setTargets((rows) => rows.map((row) => (row.id === id ? change(row) : row)));
  }
  const invalid =
    targets.some((row) => !row.label.trim()) ||
    new Set(targets.map((row) => row.label.trim())).size !== targets.length;
  return (
    <WorkspaceDialog title="玩家可选择的对象" className="item-targets-dialog" onClose={onClose}>
      <p>玩家在同一个入口里先选角色或其他对象，再选道具。每个对象可以有单独的规则。</p>
      <div className="item-targets-list">
        {targets.map((target, index) => (
          <div className="item-targets-row" key={target.id}>
            <label>
              关联角色
              <select
                aria-label={`对象 ${index + 1} 的角色`}
                value={target.characterId ?? ""}
                onChange={(event) => {
                  const character = project.characters.characters.find((row) => row.id === event.target.value);
                  patch(target.id, (row) => {
                    const { characterId: _old, ...plain } = row;
                    return character
                      ? {
                          ...plain,
                          characterId: String(character.id),
                          label: String(character.displayName ?? row.label).slice(0, 48),
                        }
                      : plain;
                  });
                }}
              >
                <option value="">自定义对象</option>
                {project.characters.characters.map((character) => (
                  <option key={String(character.id)} value={String(character.id)}>
                    {String(character.displayName)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              玩家看到的名称
              <input
                aria-label={`对象 ${index + 1} 的名称`}
                value={target.label}
                maxLength={48}
                onChange={(event) => patch(target.id, (row) => ({ ...row, label: event.target.value }))}
              />
            </label>
            <button
              type="button"
              aria-label={`移除对象 ${index + 1}`}
              onClick={() => setTargets((rows) => rows.filter((row) => row.id !== target.id))}
            >
              移除
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          let number = targets.length + 1;
          while (targets.some((target) => target.label === "对象 " + number)) number++;
          setTargets((rows) => [
            ...rows,
            { id: "target_" + crypto.randomUUID().replaceAll("-", ""), label: "对象 " + number, routes: [] },
          ]);
        }}
      >
        添加角色或对象
      </button>
      {invalid && <p role="alert">每个对象需要一个不同的名称。</p>}
      <footer className="item-targets-footer">
        <button type="button" onClick={onClose}>
          取消
        </button>
        <button
          type="button"
          className="studio-primary"
          disabled={invalid}
          onClick={() => onApply(targets.map((row) => ({ ...row, label: row.label.trim() })))}
        >
          采用对象
        </button>
      </footer>
    </WorkspaceDialog>
  );
}
