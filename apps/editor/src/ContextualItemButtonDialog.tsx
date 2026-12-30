import { useRef, useState } from "react";
import {
  readSharedInventory,
  type CanonicalProject,
  type WebLayoutComponent,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { componentLabel } from "./layout-component-authoring";

export function ContextualItemButtonSettings({
  component,
  project,
  onApply,
}: {
  component: WebLayoutComponent;
  project: CanonicalProject;
  onApply: (ids: readonly string[] | undefined, onlyWhenAvailable: boolean | undefined) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [onlyWhenAvailable, setOnlyWhenAvailable] = useState(false);
  const commands = readSharedInventory(project).commands ?? [];
  const applied = component.itemCommandIds ?? [];
  const missing = applied.filter((id) => !commands.some((command) => command.id === id));
  const origins = new Set<string>();
  const conflict =
    draft &&
    commands
      .filter((command) => draft.includes(command.id))
      .some((command) =>
        [...command.origins, ...(command.lines ?? [])].some((origin) => {
          const location = JSON.stringify([origin.sceneId, origin.stepId]);
          if (origins.has(location)) return true;
          origins.add(location);
          return false;
        }),
      );
  const close = () => {
    setDraft(null);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  return (
    <div className="layout-contextual-item-button">
      <button
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        onClick={() => {
          setDraft([...applied]);
          setOnlyWhenAvailable(component.itemCommandOnly === true);
        }}
      >
        {applied.length ? `道具命令 · 已绑定 ${applied.length} 个` : "绑定道具命令"}
      </button>
      {draft && (
        <WorkspaceDialog
          className="contextual-item-dialog"
          title="绑定道具命令"
          location={`阅读页 · ${componentLabel(component)}`}
          onClose={close}
        >
          {commands.length ? (
            <fieldset className="layout-contextual-item-list">
              <legend>选择接管此按钮的情境</legend>
              {commands.map((command) => {
                const scenes = new Set(
                  [...command.origins, ...(command.lines ?? [])].map((origin) => origin.sceneId),
                );
                const titles = project.scenes
                  .filter((scene) => scenes.has(scene.id))
                  .map((scene) => scene.title);
                return (
                  <label key={command.id}>
                    <input
                      type="checkbox"
                      checked={draft.includes(command.id)}
                      onChange={(event) =>
                        setDraft(
                          event.currentTarget.checked
                            ? [...draft, command.id]
                            : draft.filter((id) => id !== command.id),
                        )
                      }
                    />
                    <span>
                      {command.label}
                      <small>
                        {titles.slice(0, 2).join("、")}
                        {titles.length > 2 ? "等" : ""}
                        {titles.length ? " · " : ""}
                        {command.origins.length + (command.lines?.length ?? 0)} 处剧情
                      </small>
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ) : (
            <p>先在「章节与角色 → 道具命令」为剧情选项建立命令。</p>
          )}
          {missing.length > 0 && (
            <p role="status">{missing.length} 个命令在当前工程中已找不到，采用时会清理这些绑定。</p>
          )}
          {conflict && <p role="alert">所选命令在同一个分支上会同时出现，请只为该情境保留一个命令。</p>}
          <label>
            <input
              type="checkbox"
              checked={onlyWhenAvailable}
              disabled={!draft.length}
              onChange={(event) => setOnlyWhenAvailable(event.currentTarget.checked)}
            />{" "}
            只在命中命令时显示
          </label>
          <p>
            命中时沿用此按钮的外观、文字和位置。取消仅在命中时显示后，其他情境会执行原动作。按钮因设备或显示条件不可用时，玩家仍可用原命令入口。按钮与选项重叠时会并入操作区。
          </p>
          <footer>
            <button type="button" onClick={close}>
              取消
            </button>
            <button
              className="studio-primary"
              type="button"
              disabled={!!conflict}
              onClick={() => {
                const ids = commands
                  .filter((command) => draft.includes(command.id))
                  .map((command) => command.id);
                onApply(ids.length ? ids : undefined, ids.length && onlyWhenAvailable ? true : undefined);
                close();
              }}
            >
              采用到页面草稿
            </button>
          </footer>
        </WorkspaceDialog>
      )}
    </div>
  );
}
