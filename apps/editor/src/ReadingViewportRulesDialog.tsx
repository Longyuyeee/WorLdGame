import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  applyWebPlayerAppearance, defaultWebLayoutPair, hasWebReadingViewportLayout, isWebReadingViewportRules, matchesWebLayoutViewport,
  resolveWebReadingDeviceSkin, resolveWebReadingViewportLayout, webReadingViewportLayoutBase,
  WEB_LAYOUT_VIEWPORT_BOUND_MAX, WEB_LAYOUT_VIEWPORT_RULE_LIMIT, WEB_READING_VIEWPORT_BOX_FIELDS,
  WEB_READING_VIEWPORT_GROUPS, WEB_READING_VIEWPORT_REGIONS, webLayoutViewportDevice, webPlayerFontAssets,
  type CanonicalProject, type WebLayoutViewportRange, type WebLayoutViewportRule, type WebLayoutViewportSize,
  type WebPageLayout, type WebPlayerAppearance, type WebPlayerSkin,
} from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
import { PlayerSkinPreview } from "./player-skin-preview";
import "./styles/native-object-batch.css";
import "./styles/layout-viewport-rules.css";

type Group = keyof typeof WEB_READING_VIEWPORT_GROUPS;
type Region = keyof typeof WEB_READING_VIEWPORT_REGIONS;
const regions = ["primary", "secondary"] as const;
const ranges = { minWidth: "最小宽度", maxWidth: "最大宽度", minHeight: "最小高度", maxHeight: "最大高度" } as const;
const fonts = { inherit: "作品字体", sans: "系统黑体", serif: "系统宋体" };
const defaultSize = { width: 960, height: 620 };
const landscapeLayout = {
  "layout.inset": 12,
  "layout.primary.anchor": "bottom-center", "layout.primary.x": 0, "layout.primary.y": 0,
  "layout.primary.width": 96, "layout.primary.height": 48,
  "layout.secondary.anchor": "top-right", "layout.secondary.x": 0, "layout.secondary.y": 0,
  "layout.secondary.width": 72, "layout.secondary.height": 20,
};

function inheritedValue(skin: WebPlayerSkin, group: Group, field: string, device: "desktop" | "mobile") {
  if (group === "layout") {
    const layout = webReadingViewportLayoutBase(skin);
    if (field === "inset") return layout.inset;
    const pair = device === "mobile" ? layout.mobile ?? defaultWebLayoutPair("reading", true) : layout.desktop;
    const [region, key] = field.split(".");
    return pair[region as Region][key!];
  }
  if (group === "toolbar") return field === "gap" ? 8 : undefined;
  if (group === "choice" && field === "layout") return skin.reading.choiceLayout;
  const value = skin.readingObjects?.[group]?.appearance?.normal?.[field];
  if (value !== undefined) return value;
  if (field === "font") return skin.fonts[group === "name" ? "name" : group === "choice" ? "ui" : "body"];
  if (field === "color") return group === "name" ? skin.colors.speaker : skin.colors.text;
  if (field === "background") return group === "name" && (!skin.template || skin.template.name.mode === "inline") ? undefined : skin.colors.panel;
  if (field === "fontSize") return group === "text" ? skin.reading.fontSize : group === "name" ? skin.reading.nameSize : undefined;
  if (field === "padding") return group === "dialogue" ? skin.reading.padding : undefined;
  if (field === "radius") return group === "dialogue" ? skin.reading.radius : group === "choice" ? skin.reading.choiceRadius : undefined;
  return undefined;
}

function withRules(skin: WebPlayerSkin, rules: readonly WebLayoutViewportRule[]): WebPlayerSkin {
  const { readingViewportRules: _previous, ...rest } = skin;
  if (!rules.length) return rest;
  const { libraryOnly: _libraryOnly, ...active } = rest;
  return { ...active, readingViewportRules: rules };
}

export function ReadingViewportRulesDialog({ project, appearance, initialViewport, initialRegion, reader, onApply, onClose }: {
  project: CanonicalProject;
  appearance: WebPlayerAppearance & { skin: WebPlayerSkin };
  initialViewport?: WebLayoutViewportSize | undefined;
  initialRegion?: Region | undefined;
  reader: AssetLibraryReader | null;
  onApply: (skin: WebPlayerSkin) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const initialRules = appearance.skin.readingViewportRules ?? [];
  const [rules, setRules] = useState(initialRules);
  const [selection, setSelection] = useState(()=>initialRegion ? initialRules.find(rule=>matchesWebLayoutViewport(rule.range,initialViewport??defaultSize))?.id : initialRules[0]?.id);
  const [group, setGroup] = useState<Group>(initialRegion ? "layout" : "dialogue");
  const [region, setRegion] = useState<Region>(initialRegion ?? "primary");
  const [canvasEditing, setCanvasEditing] = useState(false);
  const [comparison, setComparison] = useState("draft");
  const [viewport, setViewport] = useState(initialViewport ?? defaultSize);
  const device = webLayoutViewportDevice(viewport.width, viewport.height);
  const [previewDevice, setPreviewDevice] = useState(device);
  const base = useMemo(() => resolveWebReadingDeviceSkin(appearance.skin, device), [appearance.skin, device]);
  const fontAssets = webPlayerFontAssets(project).map(asset => {
    const id = String(asset.assetId ?? asset.id);
    return { id: "asset:" + id, name: String(asset.displayName ?? id) };
  });
  useLayoutEffect(() => {
    const panel=dialog.current;
    panel?.showModal();
    return ()=>{if(panel?.open)panel.close();};
  }, []);

  const current = rules.find(rule => rule.id === selection) ?? (initialRegion ? undefined : rules[0]);
  const matches = rules.filter(rule => matchesWebLayoutViewport(rule.range, viewport));
  const active = matches[0];
  const index = current ? rules.indexOf(current) : -1;
  const validation = rules.length && !isWebReadingViewportRules(rules)
    ? "检查规则名称、宽高范围和覆盖字段。每条规则至少需要一个有效边界和一项覆盖。" : "";
  const draft = useMemo(() => {
    if (validation) return { project: null, error: validation };
    try {
      return { project: applyWebPlayerAppearance(project, { ...appearance, skin: withRules(appearance.skin, rules) }), error: "" };
    } catch (error) {
      return { project: null, error: (error as Error).message };
    }
  }, [appearance, project, rules, validation]);
  const before = useMemo(() => applyWebPlayerAppearance(project, appearance), [project, appearance]);
  const originalActive = initialRules.find(rule => matchesWebLayoutViewport(rule.range, viewport));
  const visibleRule = comparison === "before" || !draft.project ? originalActive : active;
  const dirty = JSON.stringify(rules) !== JSON.stringify(initialRules);
  const canvasPage = group === "layout" && comparison === "draft" && draft.project && current && active === current
    && hasWebReadingViewportLayout(current) ? resolveWebReadingViewportLayout(base, current) : undefined;
  const fields = Object.entries(WEB_READING_VIEWPORT_GROUPS[group].fields)
    .filter(([field]) => group !== "layout" || field === "inset" || field.startsWith(region + "."));
  const selectRule = (id: string) => { setCanvasEditing(false); setSelection(id); };
  const update = (next: WebLayoutViewportRule) => setRules(rules.map(rule => rule.id === next.id ? next : rule));
  const setValue = (key: string, value: string | number | undefined) => {
    if (!current) return;
    const patch = { ...current.patch };
    if (value === undefined) delete patch[key];
    else patch[key] = value;
    update({ ...current, patch });
  };
  const add = () => {
    let ordinal = 1;
    while (rules.some(rule => rule.id === `viewport_${ordinal}`)) ordinal++;
    const id = `viewport_${ordinal}`;
    setRules([...rules, { id, name: `阅读画幅 ${ordinal}`,
      range: { minWidth: null, maxWidth: viewport.width, minHeight: null, maxHeight: null }, patch: {} }]);
    selectRule(id);
  };
  const move = (delta: -1 | 1) => {
    const next = [...rules];
    [next[index], next[index + delta]] = [next[index + delta]!, next[index]!];
    setRules(next);
  };
  const adoptCanvas = (next: WebPageLayout) => {
    if (!canvasPage || !current) return;
    const before = canvasPage[device]!, after = next[device]!;
    const patch = { ...current.patch };
    for (const region of regions) {
      for (const field of WEB_READING_VIEWPORT_BOX_FIELDS) {
        if (after[region][field] !== before[region][field]) patch[`layout.${region}.${field}`] = after[region][field];
      }
    }
    update({ ...current, patch });
  };

  return <dialog ref={dialog} className="native-object-batch-dialog layout-viewport-dialog" aria-label="阅读按画幅覆盖"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><h3>阅读与选项 · 按画幅覆盖</h3>
      <p>按实际宽高使用首条匹配规则。留空的字段继续继承当前设备和剧情表现。</p></div>
      <button type="button" onClick={onClose}>关闭</button>
    </header>
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="阅读画幅规则设置">
        <button type="button" disabled={rules.length >= WEB_LAYOUT_VIEWPORT_RULE_LIMIT} onClick={add}>新建阅读画幅规则</button>
        {initialRegion&&!current&&<small>选择已有画幅规则，或为当前预览画幅新建一条规则，再取用快捷栏布局。</small>}
        <ol className="layout-viewport-rule-list">{rules.map(rule => <li key={rule.id}>
          <button type="button" aria-pressed={rule.id === current?.id} onClick={() => selectRule(rule.id)}>
            {rule.name || "未命名"}{rule.id === active?.id ? " · 当前命中" : ""}
          </button>
        </li>)}</ol>
        {current && <>
          <label>规则名称<input aria-label="阅读画幅规则名称" maxLength={60} value={current.name}
            onChange={event => update({ ...current, name: event.target.value })}/></label>
          <div className="layout-viewport-rule-order">
            <button type="button" disabled={index <= 0} onClick={() => move(-1)}>提高优先级</button>
            <button type="button" disabled={index >= rules.length - 1} onClick={() => move(1)}>降低优先级</button>
            <button type="button" onClick={() => { setCanvasEditing(false); setRules(rules.filter(rule => rule !== current)); }}>移除本条规则</button>
          </div>
          <div className="layout-viewport-rule-fields">{Object.entries(ranges).map(([key, label]) => {
            const field = key as keyof typeof ranges;
            return <label key={key}>{label}（px）<input aria-label={"阅读画幅" + label} type="number" min={1}
              max={WEB_LAYOUT_VIEWPORT_BOUND_MAX} step={1} placeholder="不限" value={current.range[field] ?? ""}
              onChange={event => update({ ...current, range: {
                ...current.range, [field]: event.target.value === "" ? null : Number(event.target.value)
              } satisfies WebLayoutViewportRange })}/></label>;
          })}</div>
          <label>要调整的部件<select aria-label="阅读画幅部件" value={group} onChange={event => { setCanvasEditing(false); setGroup(event.target.value as Group); }}>
            {Object.entries(WEB_READING_VIEWPORT_GROUPS).map(([key, entry]) =>
              <option key={key} value={key}>{entry.label} · {Object.keys(current.patch).filter(field => field.startsWith(key + ".")).length} 项</option>)}
          </select></label>
          {group === "layout" && <div className="reading-viewport-layout-tools">
            <div className="layout-viewport-rule-order">
              <button type="button" onClick={() => update({ ...current, patch: { ...current.patch, ...(initialRegion === "secondary" ? Object.fromEntries(Object.entries(landscapeLayout).filter(([key])=>key.startsWith("layout.secondary."))) : landscapeLayout) } })}>
                {initialRegion === "secondary" ? "填入快捷栏低高度布局" : "填入低高度横屏布局"}
              </button>
              <button type="button" disabled={!hasWebReadingViewportLayout(current)} onClick={() => {
                setCanvasEditing(false);
                update({ ...current, patch: Object.fromEntries(Object.entries(current.patch).filter(([field]) => !field.startsWith("layout."))) });
              }}>清除本条布局覆盖</button>
            </div>
            <label>布局区域<select aria-label="阅读画幅布局区域" value={region} onChange={event => setRegion(event.target.value as Region)}>
              {regions.map(id => <option key={id} value={id}>{WEB_READING_VIEWPORT_REGIONS[id]}</option>)}
            </select></label>
            <small>宽高和偏移以留白后的舞台为基准。起点只填布局值，规则的宽高范围与外观保留。布局用于对白与旁白，分支选项使用自己的排列。</small>
          </div>}
          <fieldset className="layout-viewport-rule-fields"><legend>{WEB_READING_VIEWPORT_GROUPS[group].label}覆盖</legend>
            {fields.map(([field, control]) => {
              const key = group + "." + field;
              const value = current.patch[key];
              const inherited = inheritedValue(base, group, field, device);
              const label = group === "layout" ? control.label : WEB_READING_VIEWPORT_GROUPS[group].label + control.label;
              const shown = control.kind === "font" && typeof inherited === "string"
                ? fonts[inherited as keyof typeof fonts] ?? fontAssets.find(asset => asset.id === inherited)?.name
                : control.kind === "select" && typeof inherited === "string" ? control.values[inherited] : inherited;
              return <div key={key} className="reading-viewport-field"><label>{control.label}
                {control.kind === "number" ? <input aria-label={label} type="number" min={control.min} max={control.max} step={1}
                  placeholder={typeof shown === "number" ? "继承 " + shown : "继承当前设置"} value={typeof value === "number" ? value : ""}
                  onChange={event => setValue(key, event.target.value === "" ? undefined : Number(event.target.value))}/>
                  : control.kind === "color" ? <input aria-label={label} type="text" spellCheck={false} maxLength={7}
                    placeholder={typeof shown === "string" ? "继承 " + shown : "#RRGGBB"} value={typeof value === "string" ? value : ""}
                    onChange={event => setValue(key, event.target.value || undefined)}/>
                  : <select aria-label={label} value={typeof value === "string" ? value : ""} onChange={event => setValue(key, event.target.value || undefined)}>
                    <option value="">继承{typeof shown === "string" ? " · " + shown : "当前设置"}</option>
                    {Object.entries(control.kind === "font" ? fonts : control.values).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    {control.kind === "font" && fontAssets.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
                  </select>}
              </label>
                {control.kind === "color" && <input className="reading-viewport-color" type="color"
                  aria-label={label + "取色"} value={typeof value === "string" && /^#[a-f\d]{6}$/iu.test(value) ? value
                    : typeof inherited === "string" && /^#[a-f\d]{6}$/iu.test(inherited) ? inherited : "#000000"}
                  onChange={event => setValue(key, event.target.value)}/>}
                <small>{value === undefined ? "跟随当前设备" : "本条画幅覆盖"}</small>
              </div>;
            })}
          </fieldset>
        </>}
        {draft.error && <p role="alert">{draft.error}</p>}
      </section>
      <section className="native-batch-preview" aria-label="阅读画幅静音预览">
        <label>比较画面<select aria-label="阅读画幅比较" value={comparison} onChange={event => { setCanvasEditing(false); setComparison(event.target.value); }}>
          <option value="draft">本次覆盖</option><option value="before">进入时设置</option>
        </select></label>
        <p role="status">{viewport.width} × {viewport.height} px · {device === "mobile" ? "手机规则" : "桌面规则"}
          {comparison === "draft" && draft.error ? " · 暂显示进入时设置" : ""}
          {visibleRule ? ` · 命中「${visibleRule.name}」` : " · 无匹配，沿用设备设置"}
          {comparison === "draft" && matches.length > 1 && draft.project ? ` · ${matches.length} 条匹配，使用首条` : ""}</p>
        {comparison === "draft" && current && active?.id !== current.id && <small>当前画幅未采用正在编辑的规则。可切换画幅或调整规则顺序。</small>}
        {group === "layout" && <small>{canvasPage
          ? "可进入预览布局编辑，拖动两组区域或用方向键微调。舞台修改写入本条画幅规则。"
          : "填入布局参数并切到本条规则生效的草稿画面，即可在舞台编辑。"}
        </small>}
        <PlayerSkinPreview project={comparison === "before" ? before : draft.project ?? before} reader={reader}
          viewportComparison initialViewport={initialViewport} onViewportChange={setViewport} hideStateExperiment
          previewDevice={previewDevice} onPreviewDevice={setPreviewDevice}
          surface={group === "choice" ? "choice" : "reading"} setSurface={() => {}} fixedSurface fitHeight
          layoutEditor={canvasPage ? {
            surface: "reading", page: { ...canvasPage, components: [], containers: [] },
            selection: region, device, onDevice: setPreviewDevice, onSelect: id => setRegion(id as Region),
            editing: canvasEditing, onEditingChange: setCanvasEditing, viewportScoped: true, onChange: adoptCanvas,
          } : undefined}
          readingObject={group === "name" ? { target: "name", state: "normal" } : undefined}/>
      </section>
    </div>
    <footer><button type="button" onClick={onClose}>取消阅读画幅编辑</button>
      <button type="button" className="native-batch-apply" disabled={!dirty || !draft.project}
        onClick={() => onApply(withRules(appearance.skin, rules))}>采用阅读画幅规则</button></footer>
  </dialog>;
}
