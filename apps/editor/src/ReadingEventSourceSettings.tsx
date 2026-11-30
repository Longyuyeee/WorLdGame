import { useMemo } from "react";
import {
  sameReadingEventSource, WEB_READING_EVENT_SOURCE_LABELS, type CanonicalProject, type WebPlayerSkin,
  type WebReadingEvent, type WebLayoutVariableValues, type WebReadingEventSource,
} from "@world-studio/project-domain";
import type { ReadingEventReplyRoute } from "./reading-event-reply-routes";
import { readingEventSourceVariableIds, readingEventSources, simulateReadingEventSource, type ReadingEventSourceRow } from "./reading-event-source-edit";

interface SourceSettingsProps {
  readonly project: CanonicalProject;
  readonly skin: WebPlayerSkin;
  readonly rule: WebReadingEvent;
  readonly values: WebLayoutVariableValues;
  readonly ready: boolean;
  readonly routes?: { rows: readonly ReadingEventReplyRoute[]; truncated: boolean } | undefined;
  readonly routeId?: string | undefined;
  readonly baseline?: boolean | undefined;
  readonly onRoute?: ((id: string) => void) | undefined;
  readonly onResetBaseline?: (() => void) | undefined;
  readonly onChange: (rule: WebReadingEvent) => void;
  readonly onTestValues: (values: WebLayoutVariableValues) => void;
  readonly onSimulate: () => void;
  readonly onPrepare: () => void;
}

function sourceOrigin(source: WebReadingEventSource | undefined) {
  if (!source) return "";
  return source.kind === "button" ? source.pageId : JSON.stringify([source.pageId, source.listId, source.itemId]);
}

export function ReadingEventSourceSettings({
  routes, routeId, onRoute, baseline, onResetBaseline, project, skin, rule, values, ready, onChange, onTestValues, onSimulate, onPrepare,
}: SourceSettingsProps) {
  const rows = useMemo(() => readingEventSources(skin), [skin]);
  const source = rule.event, row = source ? rows.find(item => sameReadingEventSource(item.source, source)) : undefined;
  const sourceKind = source?.kind ?? (rule.trigger === "enter" ? "entry" : "state");
  const forKind = rows.filter(item => item.source.kind === source?.kind);
  const items = [...new Map(forKind.map(item => [sourceOrigin(item.source), item])).values()];
  const forItem = forKind.filter(item => sourceOrigin(item.source) === sourceOrigin(source));
  const forEntry = forItem.filter(item => item.source.kind === "reply" && source?.kind === "reply" && item.source.entryId === source.entryId);
  const forNode = source?.kind === "reply" ? forEntry.filter(item => item.source.kind === "reply" && item.source.nodeId === source.nodeId) : forItem;
  const choose = (item: ReadingEventSourceRow | undefined) => {
    if (item) onChange({ ...rule, event: item.source, trigger: "live" });
  };
  const outcome = useMemo(() => {
    if (!source) return { error: "", changes: [] };
    try { return { error: "", changes: simulateReadingEventSource(project, skin, source, values).changes }; }
    catch (problem) { return { error: (problem as Error).message, changes: [] }; }
  }, [project, skin, source, values]);
  const ids = new Set([...readingEventSourceVariableIds(row), ...(rule.when?.rules ?? []).map(condition => condition.variableId)]);
  const testVariables = project.variables.variables.filter(variable => ids.has(String(variable.id)) && Object.hasOwn(values, String(variable.id)));
  const selectedRoute = routes?.rows.find(item => item.id === routeId);
  const display = (id: string, value: unknown) => {
    if (id === row?.conversation?.stateVariableId) {
      return value === "" ? "尚未回复" : typeof value === "string" && /^v1:[0-9a-z.]+$/.test(value)
        ? "已选择" + value.slice(3).split(".").length + "条回复" : "会话进度待修复";
    }
    return value === true ? "是" : value === false ? "否" : value === "" ? "空文本" : value === undefined ? "—" : String(value);
  };

  return <section aria-label="演出来源与变化" className="reading-event-source">
    <div className="reading-event-source-card reading-event-current-source">
      <div className="reading-event-source-heading"><strong>{row?.label ?? (source ? "来源待修复" : sourceKind === "entry" ? "进入剧情步骤" : "随变量状态触发")}</strong>
        <small className="reading-event-chip">{source ? WEB_READING_EVENT_SOURCE_LABELS[source.kind] : "剧情状态"}</small></div>
      {row && <small>{row.path}</small>}
    </div>
    <div className="reading-event-source-card">
      <h3>触发来源</h3>
      <label>来源类型<select aria-label="演出响应来源类型" value={sourceKind} onChange={event => {
        const kind = event.target.value;
        if (kind === "entry" || kind === "state") {
          const { event: _event, ...rest } = rule;
          onChange({ ...rest, trigger: kind === "entry" ? "enter" : "live" });
        } else choose(rows.find(item => item.source.kind === kind));
      }}>
        <option value="entry">进入剧情步骤时检查</option>
        <option value="state">剧情位置与变量条件</option>
        {Object.entries(WEB_READING_EVENT_SOURCE_LABELS).map(([kind, title]) => <option key={kind} value={kind}
          disabled={sourceKind !== kind && !rows.some(item => item.source.kind === kind)}>{title}</option>)}
      </select></label>
      {source ? <>
        <label>{source.kind === "button" ? "来源页面" : "来源条目"}<select aria-label="演出来源条目" value={row ? sourceOrigin(source) : "$missing"}
          onChange={event => choose(forKind.find(item => sourceOrigin(item.source) === event.target.value))}>
          {!row && <option value="$missing">来源已移除，重新选择</option>}
          {items.map(item => <option key={sourceOrigin(item.source)} value={sourceOrigin(item.source)}>{item.path}</option>)}
        </select></label>
        {source.kind === "reply" && <>
          <label>话题<select aria-label="演出来源话题" value={source.entryId}
            onChange={event => choose(forItem.find(item => item.source.kind === "reply" && item.source.entryId === event.target.value))}>
            {[...new Map(forItem.flatMap(item => item.source.kind === "reply" ? [[item.source.entryId, item.entryName] as const] : [])).entries()]
              .map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>会话段落<select aria-label="演出来源段落" value={source.nodeId}
            onChange={event => choose(forEntry.find(item => item.source.kind === "reply" && item.source.nodeId === event.target.value))}>
            {[...new Map(forEntry.flatMap(item => item.source.kind === "reply" ? [[item.source.nodeId, item.nodeName] as const] : [])).entries()]
              .map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
        </>}
        <label>具体操作<select aria-label="演出绑定的互动或回复" value={row ? JSON.stringify(row.source) : "$missing"}
          onChange={event => choose(forNode.find(item => JSON.stringify(item.source) === event.target.value))}>
          {!row && <option value="$missing">请选择可用来源</option>}
          {forNode.map(item => <option key={JSON.stringify(item.source)} value={JSON.stringify(item.source)}>{item.label}</option>)}
        </select></label>
      </> : <p>到「范围与触发」选定台词和变量条件，再载入静音候选查看结果。</p>}
    </div>

    {source && row && <div className="reading-event-source-card">
      <div className="reading-event-source-heading"><h3>模拟一次操作</h3><small className="reading-event-chip" data-ready={!outcome.error}>
        {outcome.error ? "当前不可执行" : "可以执行"}
      </small></div>
      {testVariables.length > 0 && <details className="reading-event-trial-inputs"><summary>调整临时变量</summary>
        {testVariables.map(variable => {
          const id = String(variable.id), name = String(variable.name), value = values[id]!;
          if (source.kind === "reply" && id === row.conversation?.stateVariableId) return null;
          const update = (next: string | boolean | number) => onTestValues({ ...values, [id]: next });
          return <label key={id}>{name}{typeof value === "boolean"
            ? <select aria-label={"来源试演变量 · " + name} value={String(value)} onChange={event => update(event.target.value === "true")}><option value="false">否</option><option value="true">是</option></select>
            : <input aria-label={"来源试演变量 · " + name} type={typeof value === "number" ? "number" : "text"}
              step={1} maxLength={200} value={value} onChange={event => {
                if (typeof value === "string") update(event.target.value);
                else if (Number.isSafeInteger(event.currentTarget.valueAsNumber)) update(event.currentTarget.valueAsNumber);
              }}/>}</label>;
        })}
      </details>}
      {source.kind === "reply" && routes && <fieldset className="reading-event-route-test"><legend>比较不同来路</legend>
        <label>怎样走到这段回复<select aria-label="演出回复测试来路" value={routeId ?? ""} disabled={!routes.rows.length}
          onChange={event => onRoute?.(event.target.value)}>
          {!routes.rows.length && <option value="">未从会话起点接入</option>}{routes.rows.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <p>{baseline ? "各条来路都从固定测试起点计算。" : "首次走到段落时，以当前测试值作为起点。"}</p>
        {selectedRoute?.steps.length ? <details><summary>来路经过的回复</summary><ol>{selectedRoute.steps.map((step, i) => <li key={i}>
          {row.conversation?.nodes.find(node => node.id === step.nodeId)?.name} → {row.conversation?.nodes.find(node => node.id === step.nodeId)?.replies.find(reply => reply.id === step.replyId)?.label}
        </li>)}</ol></details> : null}
        {routes.truncated && <small>列出前 32 条来路。其他来路可从分支图选定后带入。</small>}
        {baseline && <button type="button" onClick={onResetBaseline}>用当前测试值重设路线起点</button>}
        <button type="button" onClick={onPrepare}>走到来源段落（仅测试值）</button>
      </fieldset>}
      {outcome.error ? <p role="status">{outcome.error}</p> : outcome.changes.length > 0
        ? <ol className="reading-event-variable-trace" aria-label="预计变量变化">
          {outcome.changes.map(change => <li key={change.id}><strong>{change.name}</strong><small>{display(change.id, change.before)} → {display(change.id, change.after)}</small></li>)}
        </ol> : <p>变量保持当前值，操作成功后仍可触发演出。</p>}
      <button type="button" className="reading-event-run-source" disabled={!ready || !!outcome.error} onClick={onSimulate}>模拟这次操作并试看演出</button>
    </div>}
    {source && !row && <p role="alert">原来源已不存在。请选择可用来源，再采用这条规则。</p>}
  </section>;
}
