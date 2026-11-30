import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  WEB_LAYOUT_VIEWPORT_BOUND_MAX, WEB_LAYOUT_VIEWPORT_RULE_LIMIT, defaultWebLayoutSizeLimits,
  isWebLayoutViewportLimitField, isWebLayoutViewportRules, webLayoutViewportLimitConflict,
  matchingWebLayoutViewportRule, matchesWebLayoutViewport, webLayoutSizingRules, webLayoutViewportDevice,
  webLayoutViewportFields, type CanonicalProject, type WebLayoutSurface,
  type WebLayoutViewportRange, type WebLayoutViewportRule, type WebLayoutViewportSize, type WebPageLayout,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { componentLabel } from "./layout-component-authoring";
import { sameLayoutLibraryValue } from "./layout-group-editing";
import { layoutLibraryPreviewProject } from "./layout-template-editing";
import { PlayerSkinPreview } from "./player-skin-preview";
import "./styles/native-object-batch.css";
import "./styles/layout-viewport-rules.css";

type Device = "desktop" | "mobile";
const rangeLabels: Record<keyof Pick<WebLayoutViewportRange, "minWidth" | "maxWidth" | "minHeight" | "maxHeight">, string> = {
  minWidth: "最小画幅宽度", maxWidth: "最大画幅宽度", minHeight: "最小画幅高度", maxHeight: "最大画幅高度",
};
const fieldLabels: Record<string, string> = {
  widthMode: "宽度方式", heightMode: "高度方式", grow: "撑满比例", direction: "排列方向",
  gap: "成员间距", rowGap: "行间距", columns: "网格列数", align: "成员对齐", justify: "空间分配",
  paddingTop: "上内边距", paddingRight: "右内边距", paddingBottom: "下内边距", paddingLeft: "左内边距",
  minWidth: "最小内容宽度", maxWidth: "最大内容宽度", minHeight: "最小内容高度", maxHeight: "最大内容高度",
  overflow: "容器溢出", textWrap: "文字换行", textOverflow: "文字溢出", maxLines: "省略最大行数", visibility: "显隐",
};
const valueLabels: Record<string, string> = {
  box: "固定尺寸", fill: "撑满", content: "随内容", fixed: "固定高度", fit: "随成员",
  column: "竖排", row: "横排", grid: "网格", start: "靠起点", center: "居中",
  end: "靠终点", stretch: "拉伸", between: "均匀分布",
  show: "显示", hide: "隐藏", scroll: "滚动", clip: "裁切", visible: "允许溢出",
  "scroll-x": "横向滚动", "scroll-y": "纵向滚动",
  ellipsis: "省略号", expand: "摘录可展开全文", legacy: "原显示规则", wrap: "允许换行", nowrap: "保持单行",
};
const displayValue = (value: unknown) => value === null ? "无限制"
  : typeof value === "string" ? valueLabels[value] ?? value : String(value ?? "默认");
const unlimited = defaultWebLayoutSizeLimits();
const blankRule = (rules: readonly WebLayoutViewportRule[], width: number): WebLayoutViewportRule => {
  let index = 1;
  while (rules.some(rule => rule.id === "viewport_" + index)) index++;
  return {
    id: "viewport_" + index, name: "画幅方案 " + index,
    range: { minWidth: null, maxWidth: width, minHeight: null, maxHeight: null },
    patch: { widthMode: "fill" },
  };
};

const excerptMaxWidth = 600;
const excerptPatch = { textWrap: "wrap", textOverflow: "expand", maxLines: 2 };
const narrowRule = (rule: WebLayoutViewportRule) => rule.range.maxWidth !== null && rule.range.maxWidth <= excerptMaxWidth;
function prepareExcerpt(page: WebPageLayout, id: string, viewport: WebLayoutViewportSize) {
  const component = page.components.find(row => row.id === id && row.kind === "text" && !row.locked);
  if (!component) return { page, id: "", message: "" };
  const rules = component.viewportRules ?? [];
  const active = matchingWebLayoutViewportRule(rules, viewport);
  const updateExisting = active && narrowRule(active);
  if (!updateExisting && rules.length >= WEB_LAYOUT_VIEWPORT_RULE_LIMIT) {
    return { page, id: active?.id ?? "", message: "此组件的画幅规则已达上限。请选择一条窄屏规则编辑，或腾出位置后新建。" };
  }
  const basis = updateExisting ? active : blankRule(rules, excerptMaxWidth);
  const rule: WebLayoutViewportRule = {
    ...basis,
    name: updateExisting ? basis.name : "窄屏摘录",
    range: active && !updateExisting ? { ...active.range, maxWidth: excerptMaxWidth } : basis.range,
    patch: { ...active?.patch, ...excerptPatch },
  };
  // A narrower copy matches a subset of the original rule. Earlier rules keep their priority.
  const next = active
    ? rules.flatMap(row => row.id !== active.id ? [row] : updateExisting ? [rule] : [rule, row])
    : [...rules, rule];
  return {
    page: { ...page, components: page.components.map(row => row.id === id ? {
      ...row, viewportRules: next,
    } : row) },
    id: rule.id,
    message: updateExisting ? "已在当前窄屏规则填入两行摘录，可比较画面后采用。"
      : active ? `已从「${active.name}」准备一条窄屏摘录规则，继承原有宽高条件和排版。可比较画面后采用。`
      : "已准备适用于 600 px 及以下画幅的两行摘录，可比较画面后采用。",
  };
}

export function LayoutViewportRulesDialog({ initialPage, initialTarget, initialDevice, initialViewport, initialRuleId, fromPresetReview, initialExcerpt = false, containerDraft = false, project, surface, customPageId, reader, onApply, onClose }: {
  initialPage: WebPageLayout; initialTarget: string; initialDevice: Device; project: CanonicalProject;
  initialViewport?: WebLayoutViewportSize | undefined;
  initialRuleId?:string|undefined;
  fromPresetReview?:boolean;
  initialExcerpt?: boolean;
  containerDraft?: boolean;
  surface: WebLayoutSurface; customPageId?: string | undefined; reader: AssetLibraryReader | null;
  onApply: (page: WebPageLayout) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [startViewport] = useState<WebLayoutViewportSize | undefined>(() => initialExcerpt && (!initialViewport || initialViewport.width > excerptMaxWidth)
    ? { width: 390, height: 740 } : initialViewport);
  const [excerpt] = useState(() => initialExcerpt && startViewport ? prepareExcerpt(initialPage, initialTarget, startViewport) : null);
  const [page, setPage] = useState(excerpt?.page ?? initialPage);
  const [target, setTarget] = useState(() => initialPage.components.some(row => row.id === initialTarget) || initialPage.containers?.some(row => row.id === initialTarget)
    ? initialTarget : initialPage.components[0]?.id ?? initialPage.containers?.[0]?.id ?? "");
  const [selectedId, setSelectedId] = useState(excerpt?.id ?? initialRuleId ?? "");
  const [comparison, setComparison] = useState("draft");
  const [device, setDevice] = useState(initialExcerpt ? "mobile" : initialDevice);
  const [viewport, setViewport] = useState<WebLayoutViewportSize>(startViewport ?? (initialDevice === "mobile"
    ? { width: 390, height: 740 } : { width: 960, height: 620 }));
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const component = page.components.find(row => row.id === target);
  const container = page.containers?.find(row => row.id === target);
  const rules = component?.viewportRules ?? container?.viewportRules ?? [];
  const rule = rules.find(row => row.id === selectedId) ?? rules[0];
  const index = rules.findIndex(row => row.id === rule?.id);
  const compact = webLayoutViewportDevice(viewport.width, viewport.height, !!customPageId) === "mobile";
  const componentBase = component && webLayoutSizingRules(component, compact);
  const containerBase = compact ? container?.mobile ?? container?.desktop : container?.desktop;
  const axes = containerBase?.overflowAxes;
  const base: Readonly<Record<string, unknown>> = component ? {
    ...componentBase,
    visibility: component.hidden || component.visibility === (compact ? "desktop" : "mobile") ? "hide" : "show",
    textWrap: componentBase?.textFlow?.wrap ?? "wrap",
    textOverflow: componentBase?.textFlow?.overflow ?? "legacy",
    maxLines: componentBase?.textFlow?.maxLines ?? 2,
  } : {
    ...containerBase, ...containerBase?.limits ?? unlimited, visibility: container?.enabled && containerBase?.active ? "show" : "hide",
    overflow: axes ? axes.x === axes.y ? axes.x : axes.x === "scroll" ? "scroll-x" : "scroll-y" : containerBase?.overflow,
  };
  const inheritedFrom = compact && (component ? component.sizing?.mobile : container?.mobile) ? "手机规则" : "桌面规则";
  const matches = rules.filter(row => matchesWebLayoutViewport(row.range, viewport));
  const active = matchingWebLayoutViewportRule(rules, viewport);
  const limitConflict = page.components.map(row => webLayoutViewportLimitConflict(row.viewportRules ?? [], [
    webLayoutSizingRules(row, false), webLayoutSizingRules(row, true),
  ])).find(Boolean) ?? page.containers?.map(row => webLayoutViewportLimitConflict(row.viewportRules ?? [], [
    row.desktop.limits ?? unlimited, row.mobile ? row.mobile.limits ?? unlimited : row.desktop.limits ?? unlimited,
  ])).find(Boolean);
  const invalid = !!limitConflict || page.components.some(row => row.viewportRules && !isWebLayoutViewportRules(row.viewportRules, row.kind))
    || page.containers?.some(row => row.viewportRules && !isWebLayoutViewportRules(row.viewportRules, "container"));
  const previews = useMemo(() => {
    try {
      return {
        before: layoutLibraryPreviewProject(project, initialPage, surface, customPageId),
        draft: invalid ? null : layoutLibraryPreviewProject(project, page, surface, customPageId),
        error: "",
      };
    } catch (error) {
      return { before: null, draft: null, error: (error as Error).message };
    }
  }, [project, initialPage, page, surface, customPageId, invalid]);
  const dirty = !sameLayoutLibraryValue(initialPage, page);
  const updateRules = (next: readonly WebLayoutViewportRule[]) => {
    const update = <T extends { readonly viewportRules?: readonly WebLayoutViewportRule[] }>(row: T): T => {
      const { viewportRules: _previous, ...rest } = row;
      return (next.length ? { ...rest, viewportRules: next } : rest) as T;
    };
    if (component) setPage({ ...page, components: page.components.map(row => row.id === target ? update(row) : row) });
    if (container) setPage({ ...page, containers: page.containers!.map(row => row.id === target ? update(row) : row) });
  };
  const updateRule = (next: WebLayoutViewportRule) => updateRules(rules.map(row => row.id === next.id ? next : row));
  const setField = (key: string, value: string | number | null | undefined) => {
    if (!rule) return;
    const patch = { ...rule.patch };
    if (value === undefined) delete patch[key];
    else patch[key] = value;
    updateRule({ ...rule, patch });
  };
  const move = (delta: -1 | 1) => {
    const next = [...rules];
    [next[index], next[index + delta]] = [next[index + delta]!, next[index]!];
    setSelectedId(rule!.id);
    updateRules(next);
  };
  const fields = webLayoutViewportFields(component?.kind ?? "container");
  const validation = limitConflict
    ? `「${limitConflict.rule.name}」与${limitConflict.device === "desktop" ? "桌面" : "手机"}的${limitConflict.axis === "width" ? "宽度" : "高度"}设置冲突。最小值不能大于最大值，可调整对侧边界或设为无限制。`
    : invalid ? "请检查规则名称、宽高范围和覆盖值。每条规则至少需要一个边界和一个覆盖字段。" : previews.error;
  const overflowFields = ["overflow", "textWrap", "textOverflow", "maxLines", "visibility"];
  const fieldGroups = [
    { label: "排列与尺寸方式", keys: Object.keys(fields).filter(key => !isWebLayoutViewportLimitField(key) && !overflowFields.includes(key)) },
    { label: "尺寸上下限", keys: Object.keys(fields).filter(isWebLayoutViewportLimitField) },
    { label: "溢出与显隐", keys: overflowFields.filter(key => Object.hasOwn(fields, key)) },
  ];
  return <dialog ref={dialog} className="native-object-batch-dialog layout-viewport-dialog" aria-label="按画幅覆盖" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><h3>按画幅覆盖组件和容器</h3><p>同一对象按顺序使用第一条匹配规则。未覆盖的字段继承当前设备。</p>{fromPresetReview&&<p>取消可继续当前预设比较。采用规则后，请在新布局上重新比较预设。</p>}</div><button type="button" onClick={onClose}>关闭</button></header>
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="画幅规则编辑">
        {containerDraft ? <h4>当前容器 · {container?.name}</h4> : <label>编辑对象<select aria-label="画幅覆盖对象" value={target} onChange={event => { setTarget(event.target.value); setSelectedId(""); }}>
          <optgroup label="组件">{page.components.map(row => <option key={row.id} value={row.id}>{componentLabel(row)}</option>)}</optgroup>
          <optgroup label="容器">{page.containers?.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</optgroup>
        </select></label>}
        {target === initialTarget && excerpt?.message && <p>{excerpt.message}</p>}
        <p role="status">当前 {viewport.width} × {viewport.height} px · {active ? `命中「${active.name}」` : `继承${inheritedFrom}`}{matches.length > 1 ? ` · ${matches.length} 条匹配，采用首条` : ""}</p>
        <button type="button" disabled={!target || !!component?.locked || rules.length >= WEB_LAYOUT_VIEWPORT_RULE_LIMIT} onClick={() => {
          const next = blankRule(rules, initialExcerpt ? Math.min(viewport.width, excerptMaxWidth) : viewport.width);
          updateRules([...rules, next]);
          setSelectedId(next.id);
        }}>新建画幅规则</button>
        <ol className="layout-viewport-rule-list">{rules.map(row => <li key={row.id}><button type="button" aria-pressed={row.id === rule?.id} onClick={() => setSelectedId(row.id)}>{row.name || "未命名"}{row.id === active?.id ? " · 当前生效" : ""}</button></li>)}</ol>
        {rule && <fieldset disabled={!!component?.locked}>
          <label>名称<input aria-label="画幅规则名称" maxLength={60} value={rule.name} onChange={event => updateRule({ ...rule, name: event.target.value })}/></label>
          <div className="layout-viewport-rule-order">
            <button type="button" disabled={index <= 0} onClick={() => move(-1)}>提高优先级</button>
            <button type="button" disabled={index >= rules.length - 1} onClick={() => move(1)}>降低优先级</button>
            <button type="button" onClick={() => { updateRules(rules.filter(row => row.id !== rule.id)); setSelectedId(""); }}>移除本条规则</button>
          </div>
          <div className="layout-viewport-rule-fields">{(Object.entries(rangeLabels) as [keyof typeof rangeLabels, string][]).map(([key, label]) => <label key={key}>{label}（px）<input
            type="number" aria-label={label} min={1} max={WEB_LAYOUT_VIEWPORT_BOUND_MAX} step={1}
            placeholder="不限" value={rule.range[key] ?? ""}
            onChange={event => updateRule({ ...rule, range: { ...rule.range, [key]: event.target.value === "" ? null : Number(event.target.value) } })}
          /></label>)}</div>
          <small>边界包含该像素值。留空的方向不限。</small>
          {component?.kind === "text" && <button type="button" disabled={initialExcerpt && !narrowRule(rule)}
            onClick={() => updateRule({ ...rule, patch: { ...rule.patch, ...excerptPatch } })}>填入两行可展开摘录</button>}
          {fieldGroups.map(group => <section key={group.label} aria-label={group.label}>
            <h4>{group.label}</h4>
            <div className="layout-viewport-rule-fields">{group.keys.map(key => {
            const options = fields[key]!;
            const label = fieldLabels[key]!;
            const inherited = base[key] === undefined ? (key === "widthMode" ? "box" : key === "grow" ? 1 : undefined) : base[key];
            const value = rule.patch[key];
            return <div key={key}><label>{label}
              {typeof options[0] === "number"
                ? <input type="number" aria-label={label + "覆盖"} min={options[0]} max={options[1] as number} step={1}
                    disabled={value === null} placeholder={value === null ? "无限制" : `继承 ${displayValue(inherited)}`} value={typeof value === "number" ? value : ""}
                    onChange={event => setField(key, event.target.value === "" ? undefined : Number(event.target.value))}/>
                : <select aria-label={label + "覆盖"} value={typeof value === "string" ? value : ""} onChange={event => setField(key, event.target.value || undefined)}>
                    <option value="">继承 {displayValue(inherited)}</option>
                    {(options as readonly string[]).map(option => <option value={option} key={option}>{container && key === "visibility" ? "隐藏整个容器" : displayValue(option)}</option>)}
                  </select>}
              <small>{value === undefined ? `来源 · ${inheritedFrom}` : "来源 · 本条画幅覆盖"}</small>
            </label>{isWebLayoutViewportLimitField(key) && <button type="button"
              aria-label={label + (value === null ? "恢复继承" : "设为无限制")}
              onClick={() => setField(key, value === null ? undefined : null)}>{value === null ? "恢复继承" : "设为无限制"}</button>}</div>;
          })}</div>
          {group.label === "尺寸上下限" && <small>留空继承设备限制。设为无限制可取消该侧边界。</small>}
          {group.label === "溢出与显隐" && <small>{container ? "隐藏容器会一起隐藏子容器及成员。" : "省略和展开模式共用行数。文字组件和绑定的资料正文可打开全文，收起后回到摘录。"}</small>}
          </section>)}
        </fieldset>}
        {validation && <p role="alert">{validation}</p>}
      </section>
      <section className="native-batch-preview" aria-label="画幅规则静音预览">
        <label>比较画面<select aria-label="画幅规则比较" value={comparison} onChange={event => setComparison(event.target.value)}>
          <option value="draft">本次覆盖</option><option value="before">进入时页面</option>
        </select></label>
        <PlayerSkinPreview viewportComparison initialViewport={startViewport} onViewportChange={setViewport} previewDevice={device} onPreviewDevice={setDevice}
          project={comparison === "before" || invalid ? previews.before : previews.draft} reader={reader}
          surface={surface} customPageId={customPageId} setSurface={() => {}} fixedSurface fitHeight hideStateExperiment/>
      </section>
    </div>
    <footer><button type="button" onClick={onClose}>取消画幅规则编辑</button><button type="button" className="native-batch-apply"
      disabled={!dirty || !!validation || !previews.draft} onClick={() => onApply(page)}>{containerDraft ? "采用画幅规则到容器草稿" : "采用画幅规则到页面草稿"}</button></footer>
  </dialog>;
}
