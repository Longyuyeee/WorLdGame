import { useState } from "react";
import { webLayoutIsAdditional, type WebPlayerSkin } from "@world-studio/project-domain";
import {
  defaultSkinPageSelection, hasSkinReadingViewport, SKIN_PAGE_SCOPES, SKIP_SKIN_PAGE_OBJECT, skinPageStyleFields, skinTransferComponents, skinTransferPages, suggestSkinPageObjects,
  type SkinPageScope, type SkinPageSelection,
} from "./skin-page-transfer";
import { defaultNativeSkinTarget } from "./skin-native-page-transfer";
import type { WebNativeRegionSurface } from "@world-studio/project-domain";
import { LAYOUT_BATCH_STYLE_LABELS } from "./layout-batch-plan";
import { REVIEW_SKIN_PAGE_MAPPING } from "./skin-transfer-style";

export function SkinPageTransferSettings({ source, target, selections, defaultCustomTarget, initialOpen, disabled, onChange }: {
  source: WebPlayerSkin;
  target: WebPlayerSkin;
  selections: readonly SkinPageSelection[];
  defaultCustomTarget?: string | undefined;
  initialOpen?: string | undefined;
  disabled: boolean;
  onChange: (rows: readonly SkinPageSelection[]) => void;
}) {
  const sources = skinTransferPages(source), targets = skinTransferPages(target);
  const [open, setOpen] = useState(initialOpen ?? selections[0]?.sourceId ?? "title");
  const update = (next: SkinPageSelection) => onChange(selections.map(row => row.sourceId === next.sourceId ? next : row));
  return <fieldset disabled={disabled} className="skin-page-transfer">
    <legend>选择页面与取用类别</legend>
    <p>选择要改的页面和类别。字体、样式、布局与动效可分别取用。文字和操作沿用目标作品的设置。</p>
    <div className="skin-page-transfer-actions">
      <button type="button" onClick={()=>onChange([...selections,...sources.filter(row=>!row.custom&&!selections.some(selected=>selected.sourceId===row.id)).map(row=>defaultSkinPageSelection(row))])}>选择全部内置页</button>
      <button type="button" onClick={()=>onChange([...selections,...sources.filter(row=>webLayoutIsAdditional(row.id)&&!selections.some(selected=>selected.sourceId===row.id)).map(row=>defaultSkinPageSelection(row))])}>选择全部鉴赏页</button>
      <button type="button" disabled={!selections.length} onClick={()=>onChange([])}>清空已选页面</button>
    </div>
    {sources.map(page => {
      const selection = selections.find(row => row.sourceId === page.id);
      const destination = targets.find(row => row.id === selection?.targetId);
      const compatible = targets.filter(row => row.custom);
      const components=selection?skinTransferComponents(page,selection.scopes):[];
      const matching = components.filter(row => selection?.objects[row.id] && selection.objects[row.id] !== SKIP_SKIN_PAGE_OBJECT).length;
      const surface=page.surface as WebNativeRegionSurface;
      const nativeSource=!page.custom && (page.layout.enabled || source.screens?.nativeObjectCustomization?.defaultLayoutSurfaces.includes(surface))
        && selection?.scopes.some(scope=>scope==="layout"||scope==="appearance"||scope==="fonts") ? source.screens?.objects?.[surface] : undefined;
      const nativeTarget=target.screens?.objects?.[surface]??{};
      return <section key={page.id} className="skin-page-transfer-row" data-skin-source-page={page.id} aria-label={`取用「${page.name}」`}>
        <label className="skin-bundle-checkbox"><input type="checkbox" aria-label={`取用页面：${page.name}`} checked={!!selection} onChange={event => {
          setOpen(page.id);
          onChange(event.target.checked
            ? [...selections, defaultSkinPageSelection(page, page.custom && !selections.some(row=>row.targetId===defaultCustomTarget) ? defaultCustomTarget : undefined)]
            : selections.filter(row => row.sourceId !== page.id));
        }}/><strong>{page.name}</strong>{page.custom && destination && <small>→ {destination.name}</small>}</label>
        {selection && <>
          {page.custom && <label>目标资料页<select aria-label={`目标页面：${page.name}`} aria-invalid={!destination||undefined} value={selection.targetId} onChange={event =>
            update({ ...selection, targetId: event.target.value, objects: {}, routes: {} })}>
            <option value="">选择已有资料页</option>{compatible.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>{!compatible.length && <small>请先在目标工程建立要接收这套表现的资料页。</small>}</label>}
          <div className="skin-page-transfer-scopes">
            {(Object.keys(SKIN_PAGE_SCOPES) as SkinPageScope[]).filter(scope => scope !== "viewport" || page.id === "reading" && hasSkinReadingViewport(source))
              .map(scope => <label key={scope} className="skin-bundle-checkbox"><input type="checkbox"
                aria-label={`${page.name}：取用${SKIN_PAGE_SCOPES[scope]}`} checked={selection.scopes.includes(scope)}
                onChange={event => update({ ...selection, scopes: event.target.checked
                  ? [...selection.scopes, scope] : selection.scopes.filter(row => row !== scope) })}/>{SKIN_PAGE_SCOPES[scope]}</label>)}
          </div>
          {selection.scopes.includes("appearance") && <label className="skin-bundle-checkbox">
            <input type="checkbox" aria-label={`${page.name}：保留目标背景与封面`} checked={!!selection.keepBackground}
              onChange={event=>update({...selection,keepBackground:event.target.checked})}/>保留目标背景与封面
          </label>}
          {selection.scopes.includes("viewport") && <small>阅读与快捷栏画幅规则各按整组取用，保留来源顺序和宽高范围。</small>}
          {page.id==="additional" && <small>所有鉴赏页共同使用背景和面板。为各页选中相同类别即可一并取用。</small>}
          {!!components.length && destination && <details open={open === page.id} onToggle={event => {
            const shown = event.currentTarget.open;
            setOpen(current => shown ? page.id : current === page.id ? "" : current);
          }}>
            <summary>组件与按钮去向 · {matching} 个已对应</summary>
            <p>取用布局时，已对应组件会跟随来源容器排版。锁定组件保留原布局。</p>
            <div className="skin-page-transfer-actions">
              <button type="button" onClick={() => update({ ...selection, objects: {
                ...suggestSkinPageObjects(page, destination), ...Object.fromEntries(Object.entries(selection.objects).filter(([, value]) => value)),
              } })}>填入同名同类建议</button>
              <button type="button" onClick={() => update({ ...selection, objects: {
                ...Object.fromEntries(components.map(row => [row.id, SKIP_SKIN_PAGE_OBJECT])),
                ...Object.fromEntries(Object.entries(selection.objects).filter(([, value]) => value)),
              } })}>跳过尚未对应的组件</button>
            </div>
            {components.map(row => {
              const name = row.name ?? row.text;
              const match = destination.layout.components.find(target => target.id === selection.objects[row.id]);
              const bound = destination.custom?.detailBindings?.actions?.some(action => action.componentId === match?.id);
              const fields = skinPageStyleFields(row, selection.scopes);
              const excluded = selection.styleExclusions?.[row.id] ?? [];
              const candidates = destination.layout.components.filter(other=>other.kind===row.kind);
              const displayName = (item: typeof row) => (item.name ?? item.text).trim().normalize("NFC");
              return <div key={row.id} className="skin-page-object">
                <label>{name}<select aria-label={`对应组件：${page.name}／${name}`} aria-invalid={!selection.objects[row.id]||undefined} value={selection.objects[row.id] ?? ""} onChange={event => {
                  const routes = { ...selection.routes };
                  delete routes[row.id];
                  update({ ...selection, routes, objects: { ...selection.objects, [row.id]: event.target.value } });
                }}>
                  <option value="">选择同类目标</option><option value={SKIP_SKIN_PAGE_OBJECT}>跳过此组件</option>
                  {candidates.map(other => {
                    const repeated = candidates.some(item=>item.id!==other.id && displayName(item)===displayName(other));
                    const position = repeated ? ` · 图层 ${String(destination.layout.components.indexOf(other)+1).padStart(2,"0")}` : "";
                    return <option key={other.id} value={other.id}>{other.name ?? other.text}{position}{other.locked ? " · 位置锁定" : ""}</option>;
                  })}
                </select></label>
                {match && !!fields.length && <details className="skin-page-object-fields">
                  <summary>取用字段 · {fields.filter(field=>!excluded.includes(field)).length}/{fields.length}</summary>
                  <fieldset><legend>此组件各状态的可取用字段</legend>{fields.map(field=><label className="skin-bundle-checkbox" key={field}>
                    <input type="checkbox" aria-label={`取用字段：${page.name}／${name}／${LAYOUT_BATCH_STYLE_LABELS[field]}`}
                      checked={!excluded.includes(field)} onChange={event=>update({...selection,styleExclusions:{...selection.styleExclusions,
                        [row.id]:event.target.checked?excluded.filter(value=>value!==field):[...excluded,field],
                      }})}/>{LAYOUT_BATCH_STYLE_LABELS[field]}
                  </label>)}</fieldset>
                </details>}
                {row.kind === "button" && match && !bound && match.interaction?.then !== "none" && <label>按钮去向<select aria-label={`对应去向：${page.name}／${name}`}
                  aria-invalid={selection.routes[row.id]===REVIEW_SKIN_PAGE_MAPPING||undefined}
                  value={selection.routes[row.id] ?? ""} onChange={event => update({ ...selection, routes: { ...selection.routes, [row.id]: event.target.value } })}>
                  {selection.routes[row.id]===REVIEW_SKIN_PAGE_MAPPING && <option disabled value={REVIEW_SKIN_PAGE_MAPPING}>请确认此按钮的去向</option>}
                  <option value="">沿用目标按钮去向</option><option value="none">只执行目标按钮原动作</option>
                  {page.custom && <option value="back">返回上一页</option>}
                  {targets.filter(other => other.custom && other.layout.enabled).map(other => <option key={other.id} value={`page:${other.id}`}>打开 {other.name}</option>)}
                </select></label>}
              </div>;
            })}
          </details>}
          {nativeSource && Object.keys(nativeSource).length>0 && <details>
            <summary>原生部件 · {Object.keys(nativeSource).length} 项</summary>
            <p>通用标题和返回按钮可按原位置取用。具体收藏、曲目和署名默认跳过，可对应到目标作品中已有自定义设置的同类部件。</p>
            {Object.entries(nativeSource).map(([id,row])=>{
              const targetId=selection.nativeObjects?.[id]??defaultNativeSkinTarget(id);
              return <label key={id}>{row.label}<select aria-label={`对应原生部件：${page.name}／${row.label}`} value={targetId}
                aria-invalid={targetId===REVIEW_SKIN_PAGE_MAPPING||undefined}
                onChange={event=>update({...selection,nativeObjects:{...selection.nativeObjects,[id]:event.target.value}})}>
                {targetId===REVIEW_SKIN_PAGE_MAPPING && <option disabled value={REVIEW_SKIN_PAGE_MAPPING}>请确认对应到哪个部件</option>}
                <option value={SKIP_SKIN_PAGE_OBJECT}>跳过此部件</option>
                {defaultNativeSkinTarget(id)!==SKIP_SKIN_PAGE_OBJECT && <option value={id}>相同位置 · {row.label}</option>}
                {Object.entries(nativeTarget).filter(([key,item])=>item.part===row.part&&(key!==id||defaultNativeSkinTarget(id)===SKIP_SKIN_PAGE_OBJECT))
                  .map(([key,item])=><option key={key} value={key}>{item.label}</option>)}
              </select></label>;
            })}
          </details>}
        </>}
      </section>;
    })}
  </fieldset>;
}
