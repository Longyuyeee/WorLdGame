import { useMemo, useState } from "react";
import type { CanonicalProject, ItemCommand, SharedInventory } from "@world-studio/project-domain";
import {
  adoptCaseCommandMigration,
  inspectCaseCommandMigration,
  type CaseCommandMigration,
} from "./case-command-migration";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/case-command-migration.css";

type MigrationDraft = ReturnType<typeof adoptCaseCommandMigration>;
export function CaseCommandMigrationDialog({
  project,
  config,
  chapterId,
  onApply,
  onClose,
}: {
  project: CanonicalProject;
  config: SharedInventory;
  chapterId: string;
  onApply: (draft: MigrationDraft) => void;
  onClose: () => void;
}) {
  const prepared = useMemo(() => {
    try {
      return { migration: inspectCaseCommandMigration(project, config, chapterId) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [project, config, chapterId]);
  if (!prepared.migration)
    return (
      <WorkspaceDialog title="迁移旧案到道具命令" onClose={onClose}>
        <p role="alert">{prepared.error}</p>
      </WorkspaceDialog>
    );
  return <MigrationReview migration={prepared.migration} config={config} onApply={onApply} onClose={onClose} />;
}

function MigrationReview({
  migration,
  config,
  onApply,
  onClose,
}: {
  migration: CaseCommandMigration;
  config: SharedInventory;
  onApply: (draft: MigrationDraft) => void;
  onClose: () => void;
}) {
  const [entries, setEntries] = useState(() =>
    migration.evidence.length && migration.evidence.every((row) => row.status === "ready")
      ? migration.entries.filter((row) => row.status === "ready").map((row) => row.id)
      : [],
  );
  const [evidence, setEvidence] = useState(() =>
    migration.evidence.filter((row) => row.status === "ready").map((row) => row.id),
  );
  const [trigger, setTrigger] = useState<ItemCommand["trigger"]>("option");
  const [error, setError] = useState("");
  const chosen = entries.filter(
    (id) => trigger !== "menu" || !migration.entries.find((row) => row.id === id)?.menuConflict,
  );
  const retained = migration.entries.length - chosen.length;
  const toggle = (values: readonly string[], id: string, checked: boolean) =>
    checked ? [...values, id] : values.filter((value) => value !== id);
  return (
    <WorkspaceDialog
      title="迁移旧案到道具命令"
      location={migration.chapter.title}
      className="case-command-review"
      onClose={onClose}
      footer={
        <footer className="case-command-review-footer">
          <span>
            接入 {chosen.length} 处入口、{evidence.length} 件证物 · 保留 {retained} 处原入口
          </span>
          <div>
            <button type="button" onClick={onClose}>
              取消
            </button>
            <button
              type="button"
              className="studio-primary"
              disabled={!chosen.length || !evidence.length}
              onClick={() => {
                try {
                  onApply(
                    adoptCaseCommandMigration(migration, config, { entries: chosen, evidence, trigger }, () =>
                      crypto.randomUUID().replaceAll("-", "").slice(0, 16),
                    ),
                  );
                } catch (reason) {
                  setError(reason instanceof Error ? reason.message : String(reason));
                }
              }}
            >
              采用到命令草稿
            </button>
          </div>
        </footer>
      }
    >
      <p>
        {migration.legacy
          ? "单轮盘问的证物默认在原开场发放，每局一次。"
          : "证物沿用原案件库存。核实状态依旧显示为一份证物。"}{" "}
        提交后进入现有的判定与回应场景。
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="case-command-review-grid">
        <section aria-label="盘问入口">
          <h3>盘问入口</h3>
          <label>
            新命令放在哪里
            <select
              aria-label="迁移入口位置"
              value={trigger}
              onChange={(event) => setTrigger(event.target.value as ItemCommand["trigger"])}
            >
              <option value="option">原剧情选项的位置</option>
              <option value="menu">原阅读菜单按钮</option>
            </select>
          </label>
          {!migration.entries.length && <p>这章没有找到可识别的原盘问入口。</p>}
          <div className="case-command-review-list">
            {migration.entries.map((row) => {
              const conflict = trigger === "menu" && row.menuConflict;
              const disabled = row.status === "keep" || conflict;
              return (
                <label key={row.id} data-review={disabled ? "keep" : row.status}>
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={!disabled && entries.includes(row.id)}
                    aria-label={"接入入口 " + (row.prompt || row.scene)}
                    onChange={(event) => setEntries(toggle(entries, row.id, event.target.checked))}
                  />
                  <span>
                    <strong>{row.prompt || row.scene}</strong>
                    <small>
                      {row.scene} · {row.option}
                    </small>
                    <small>
                      {conflict
                        ? "该处阅读菜单已有绑定，可以改用原剧情选项。"
                        : row.reason || "原入口将打开出示证物。"}
                    </small>
                  </span>
                </label>
              );
            })}
          </div>
        </section>
        <section aria-label="共享证物和原回应">
          <h3>证物和原回应</h3>
          {!migration.evidence.length && <p>这章没有找到可识别的证物。</p>}
          <div className="case-command-review-list">
            {migration.evidence.map((row) => (
              <label key={row.id} data-review={row.status}>
                <input
                  type="checkbox"
                  disabled={row.status === "keep"}
                  checked={evidence.includes(row.id)}
                  aria-label={"接入证物 " + row.item.name}
                  onChange={(event) => setEvidence(toggle(evidence, row.id, event.target.checked))}
                />
                <span>
                  <strong>{row.item.name}</strong>
                  <small>
                    {row.existing
                      ? "复用共享目录 · " + row.existing.name
                      : migration.legacy
                        ? "新增目录条目"
                        : "接入原库存"}{" "}
                    · {row.sourceLabel}
                  </small>
                  <small>回应 · {row.response}</small>
                  {row.reason && <small>{row.reason}</small>}
                </span>
              </label>
            ))}
          </div>
          {evidence.length < migration.evidence.length && (
            <p role="status">接入的入口只显示勾选的证物。保留一处原入口即可继续查阅未接入的证物。</p>
          )}
        </section>
      </div>
    </WorkspaceDialog>
  );
}
