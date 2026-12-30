import { useMemo, useState } from 'react';
import { WorkspaceDialog } from './WorkspaceDialog';
import type { CaseRecipe } from './interactive-case';
import {
  investigationProblem,
  investigationRouteTarget,
  investigationTargets,
  ruleHint,
  ruleSatisfied,
  setInvestigationRule,
  type AccessTarget,
  type InvestigationRule,
} from './investigation-access';

const emptyRule: InvestigationRule = { match: 'all', requires: [], locked: 'explain', hint: '' };

export function InvestigationAccessDialog({
  recipe,
  target,
  onClose,
  onApply,
}: {
  recipe: CaseRecipe;
  target: AccessTarget;
  onClose: () => void;
  onApply: (rule: InvestigationRule | undefined) => void;
}) {
  const subject = target.kind === 'route'
    ? investigationRouteTarget(recipe, target)
    : investigationTargets(recipe).find((t) => t.kind === target.kind && t.id === target.id)!;
  const [draft, setDraft] = useState(subject.rule ?? emptyRule);
  const [inventory, setInventory] = useState(() => new Map(recipe.clues.map((c) => [c.id, c.place ? 0 : 1])));
  const rule = draft.requires.length ? draft : undefined;
  const problem = useMemo(() => {
    const candidate = structuredClone(recipe);
    setInvestigationRule(candidate, target, rule);
    return investigationProblem(candidate);
  }, [recipe, target, rule]);
  const title =
    target.kind === 'route' || target.kind === 'place'
      ? recipe.places.find((p) => p.id === target.id)!.name
      : target.kind === 'talk'
        ? recipe.places.flatMap(place => place.conversation?.topics ?? []).find(topic => topic.id === target.id)!.label
        : recipe.clues.find((c) => c.id === target.id)![target.kind === 'find' ? 'inspect' : 'updateInspect'];
  const impliedHidden = target.kind === 'update' && !inventory.get(target.id);
  const effective = rule ?? (target.kind === 'route' ? recipe.places.find(place => place.id === target.id)?.access : undefined);
  const open = !impliedHidden && ruleSatisfied(effective, inventory);
  const hidden = impliedHidden || (!open && effective?.locked === 'hide');
  const previewClues = recipe.clues.filter(
    (c) => effective?.requires.some((q) => q.clue === c.id) || (target.kind === 'update' && c.id === target.id),
  );
  return (
    <WorkspaceDialog
      title="调查解锁条件"
      location={subject.label}
      className="testimony-chapter-dialog case-access-dialog"
      onClose={onClose}
    >
      <div className="testimony-body case-access-body">
        <div className="case-access-fields">
          <h3>需要哪些线索</h3>
          {target.kind === 'route' && <small>这条路线有专属条件时会使用自己的通行要求。清除后沿用目的地的进入条件。</small>}
          <select
            aria-label="条件组合"
            value={draft.match}
            onChange={(e) => setDraft({ ...draft, match: e.target.value as InvestigationRule['match'] })}
          >
            <option value="all">满足全部条件</option>
            <option value="any">满足任一条件</option>
          </select>
          <div className="case-access-clues">
            {recipe.clues.map((c) => {
              const item = draft.requires.find((q) => q.clue === c.id);
              return (
                <div className="case-access-row" key={c.id}>
                  <label className="testimony-check">
                    <input
                      type="checkbox"
                      checked={!!item}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          requires: e.target.checked
                            ? [...draft.requires, { clue: c.id, state: 'found' }]
                            : draft.requires.filter((q) => q.clue !== c.id),
                        })
                      }
                    />
                    {c.name || '未命名线索'}
                  </label>
                  {item && (
                    <select
                      aria-label={c.name + '的要求'}
                      value={item.state}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          requires: draft.requires.map((q) =>
                            q.clue === c.id ? { ...q, state: e.target.value as 'found' | 'verified' } : q,
                          ),
                        })
                      }
                    >
                      <option value="found">已取得</option>
                      <option value="verified" disabled={!c.updatePlace}>
                        已核实
                      </option>
                    </select>
                  )}
                </div>
              );
            })}
          </div>
          {rule && (
            <>
              <label>
                未解锁时
                <select
                  aria-label="未解锁时"
                  value={draft.locked}
                  onChange={(e) => setDraft({ ...draft, locked: e.target.value as InvestigationRule['locked'] })}
                >
                  <option value="explain">显示入口和提示</option>
                  <option value="hide">隐藏入口</option>
                </select>
              </label>
              {draft.locked === 'explain' && (
                <label>
                  给玩家的提示
                  <input
                    value={draft.hint}
                    maxLength={500}
                    placeholder={ruleHint(recipe, { ...rule, hint: '' })}
                    onChange={(e) => setDraft({ ...draft, hint: e.target.value })}
                  />
                </label>
              )}
            </>
          )}
        </div>
        <aside className="case-access-preview" aria-label="玩家预览">
          <h3>玩家预览</h3>
          {!!previewClues.length && <small>切换线索状态，查看此处的入口。</small>}
          {previewClues.map((c) => (
            <label key={c.id}>
              {c.name}
              <select
                aria-label={'模拟' + c.name + '状态'}
                value={inventory.get(c.id) ?? 0}
                onChange={(e) => setInventory(new Map(inventory).set(c.id, Number(e.target.value)))}
              >
                {c.place && <option value={0}>尚未取得</option>}
                <option value={1}>已取得</option>
                {c.updatePlace && <option value={2}>已核实</option>}
              </select>
            </label>
          ))}
          <div className="case-access-result" data-open={open} role="status">
            <strong>
              {title} · {open ? '可使用' : hidden ? '已隐藏' : '未解锁'}
            </strong>
            {impliedHidden ? (
              <p>取得这件线索后才会出现核实动作。</p>
            ) : !open && !hidden && effective ? (
              <p>{ruleHint(recipe, effective)}</p>
            ) : null}
          </div>
        </aside>
        {problem && (
          <p role="alert" className="case-access-error">
            {problem}
          </p>
        )}
      </div>
      <footer className="testimony-footer">
        <button disabled={!rule} onClick={() => setDraft(emptyRule)}>
          清除条件
        </button>
        <button className="studio-primary" disabled={!!problem && !!rule} onClick={() => onApply(rule)}>
          采用条件
        </button>
      </footer>
    </WorkspaceDialog>
  );
}
