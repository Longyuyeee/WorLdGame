import { useState } from 'react';
import { captureWebLayoutContainerPreset, defaultWebLayoutContainerSettings, WEB_LAYOUT_CONTAINER_PRESET_LIMIT, matchingWebLayoutViewportRule, webLayoutContainerOverflow, webLayoutViewportFields, WEB_LAYOUT_VIEWPORT_BOUND_MAX,
  type WebLayoutContainer, type WebLayoutContainerPreset, type WebLayoutContainerPresetSettings, type WebLayoutContainerSettings, type WebLayoutViewportSize } from '@world-studio/project-domain';

const defaults = defaultWebLayoutContainerSettings();
const padding = (value: number) => ({ paddingTop: value, paddingRight: value, paddingBottom: value, paddingLeft: value });
const starts = [
  { id: 'reading', label: '舒展阅读列', settings: { ...defaults, ...padding(20), gap: 16, overflowAxes: { x: 'clip', y: 'scroll' } } },
  { id: 'grid', label: '自适应资料网格', settings: { ...defaults, ...padding(12), direction: 'grid', gap: 10, rowGap: 12 } },
  { id: 'bar', label: '紧凑操作横排', settings: { ...defaults, ...padding(8), direction: 'row', align: 'center', gap: 8, rowGap: 6 } },
] satisfies readonly { id: string; label: string; settings: WebLayoutContainerSettings }[];

export type ContainerPresetPatch = Partial<Pick<WebLayoutContainer, 'desktop' | 'mobile' | 'viewportRules'>>;
export type ContainerPresetSelection = { sourceId: string; arrange: boolean; inset: boolean; overflow: boolean };
export const DEFAULT_CONTAINER_PRESET_SELECTION: ContainerPresetSelection = { sourceId: 'reading', arrange: true, inset: true, overflow: false };

function presetPatch(container: WebLayoutContainer, source: WebLayoutContainerPresetSettings, device: 'desktop' | 'mobile',
  scope: string, maxWidth: number, options: { arrange: boolean; inset: boolean; overflow: boolean }): ContainerPresetPatch {
  const { arrange, inset, overflow } = options;
  const { direction, gap, rowGap, align, justify, columns, autoColumns, minColumnWidth, wrap,
    paddingTop, paddingRight, paddingBottom, paddingLeft, overflowAxes } = source;
  const fields = { ...(arrange ? { direction, gap, rowGap, align, justify, columns, autoColumns, minColumnWidth, wrap } : {}),
    ...(inset ? { paddingTop, paddingRight, paddingBottom, paddingLeft } : {}),
    ...(overflow ? { overflow: source.overflow } : {}) };
  const rules = container.viewportRules ?? [];
  if (scope) {
    const allowed = webLayoutViewportFields('container');
    const patch: Record<string, string | number | boolean> = Object.fromEntries(Object.entries(fields).filter(([key]) => Object.hasOwn(allowed, key)));
    if (overflow) {
      const { x, y } = webLayoutContainerOverflow(source);
      patch.overflow = x === y ? x : x === 'scroll' ? 'scroll-x' : 'scroll-y';
    }
    return { viewportRules: scope === 'new' ? [{
      id: 'viewport_preset_1', name: '窄屏容器布局', range: { minWidth: null, maxWidth, minHeight: null, maxHeight: null }, patch,
    }] : rules.map(row => row.id === scope ? { ...row, patch: { ...row.patch, ...patch } } : row) };
  }
  const current = device === 'mobile' ? container.mobile ?? container.desktop : container.desktop;
  const { overflowAxes: _axes, ...base } = current;
  return { [device]: { ...(overflow ? base : current), ...fields, ...(overflow && overflowAxes ? { overflowAxes } : {}) } };
}

export function LayoutContainerPresetFields({ container, containers, device, viewport, selectedIds, onCandidates, library, onLibraryChange, selection, onSelectionChange, onTarget }: {
  container: WebLayoutContainer; containers: readonly WebLayoutContainer[]; device: 'desktop' | 'mobile';
  viewport: WebLayoutViewportSize; selectedIds?: readonly string[] | undefined;
  library?: readonly WebLayoutContainerPreset[] | undefined;
  onLibraryChange?: ((rows: readonly WebLayoutContainerPreset[]) => void) | undefined;
  onCandidates: (patches: ReadonlyMap<string, ContainerPresetPatch>) => void;
  selection?: ContainerPresetSelection | undefined;
  onSelectionChange?: ((value: ContainerPresetSelection) => void) | undefined;
  onTarget?: ((id: string) => void) | undefined;
}) {
  const [name, setName] = useState('');
  const [libraryMessage, setLibraryMessage] = useState('');
  const [localSelection, setLocalSelection] = useState(DEFAULT_CONTAINER_PRESET_SELECTION);
  const currentSelection = selection ?? localSelection;
  const changeSelection = onSelectionChange ?? setLocalSelection;
  const { sourceId, arrange, inset, overflow } = currentSelection;
  const setSourceId = (id: string) => changeSelection({ ...currentSelection, sourceId: id });
  const [ruleId, setRuleId] = useState('');
  const [maxWidth, setMaxWidth] = useState(600);
  const [batchScope, setBatchScope] = useState<'device' | 'viewport'>('device');
  const [targetRules, setTargetRules] = useState<Record<string, string>>({});
  const [excluded, setExcluded] = useState<readonly string[]>([]);
  const effective = (row: WebLayoutContainer) => device === 'mobile' ? row.mobile ?? row.desktop : row.desktop;
  const batch = selectedIds !== undefined;
  const targets = batch ? containers.filter(row => selectedIds.includes(row.id)) : [container];
  const others = batch ? containers : containers.filter(row => row.id !== container.id);
  const fromContainer = others.find(row => row.id === sourceId);
  const savedPreset = library?.find(row => row.id === sourceId);
  const source = savedPreset?.settings ?? (fromContainer ? effective(fromContainer) : starts.find(row => row.id === sourceId)?.settings);
  const destinations = onTarget ? containers.filter(row => row.id !== fromContainer?.id) : [];
  const targetIndex = destinations.findIndex(row => row.id === container.id);
  const previous = destinations[targetIndex - 1], next = destinations[targetIndex + 1];
  const savePreset = () => {
    if (!library || !onLibraryChange) return;
    try {
      const preset = captureWebLayoutContainerPreset(library, name, effective(container));
      onLibraryChange([...library, preset]);
      setSourceId(preset.id);
      setName('');
      setLibraryMessage('已加入本次预设草稿。采用后可在本工程的其他容器中取用。');
    } catch (error) {
      setLibraryMessage((error as Error).message);
    }
  };
  const rules = container.viewportRules ?? [];
  const rule = rules.find(row => row.id === ruleId);
  const matched = matchingWebLayoutViewportRule(rules, viewport);
  const newRule = ruleId === 'new' && rules.length === 0;
  const scope = rule?.id ?? (newRule ? 'new' : '');
  const applicable = targets.filter(row => row.id !== fromContainer?.id && !excluded.includes(row.id)
    && (!batch || batchScope === 'device' || row.viewportRules?.some(rule => rule.id === targetRules[row.id])));
  const canFill = !!source && applicable.length>0 && (arrange || inset || overflow)
    && (batch || !newRule || Number.isInteger(maxWidth) && maxWidth>=1 && maxWidth<=WEB_LAYOUT_VIEWPORT_BOUND_MAX);
  const apply = (continueTo?: string) => {
    if (!source || !canFill) return;
    const patches = new Map(applicable.map(row => [row.id, presetPatch(row, source, device,
      batch ? batchScope === 'viewport' ? targetRules[row.id]! : '' : scope, maxWidth, { arrange, inset, overflow })]));
    onCandidates(patches);
    if (continueTo) onTarget?.(continueTo);
    else if (!batch && newRule) setRuleId('viewport_preset_1');
  };
  return <section aria-label="容器预设设置">
    <p>按类别取用布局。原容器位置、成员及其内容保持，可在右侧比较后再采用。</p>
    <label>来源<select aria-label="容器预设来源" value={source ? sourceId : ''} onChange={event => setSourceId(event.target.value)}>
      {!source && <option value="">请选择预设来源</option>}
      {!!library?.length && <optgroup label="工程预设">{library.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</optgroup>}
      <optgroup label="内置起点">{starts.map(start => <option key={start.id} value={start.id}>{start.label}</option>)}</optgroup>
      {!!others.length && <optgroup label="本页容器">{others.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</optgroup>}
    </select></label>
    {destinations.length>1 && <div className="container-preset-neighbors" role="group" aria-label="连续取用容器预设">
      <button type="button" disabled={!previous} title={previous?.name} onClick={()=>previous&&onTarget?.(previous.id)}>← 上一个容器</button>
      <small>{targetIndex+1} / {destinations.length}</small>
      <button type="button" disabled={!next} title={next?.name} onClick={()=>next&&onTarget?.(next.id)}>下一个容器 →</button>
    </div>}
    {library && onLibraryChange && <details>
      <summary>保存与管理工程预设 · {library.length}/{WEB_LAYOUT_CONTAINER_PRESET_LIMIT}</summary>
      {!batch && <>
        <label>预设名称<input aria-label="容器预设名称" maxLength={60} value={name} onChange={event => setName(event.target.value)}
          placeholder={container.name}/></label>
        <small>保存{device === 'mobile' ? '手机' : '桌面／共用'}规则的排列、留白与滚动。可取用到其他设备或画幅。</small>
        <button type="button" disabled={!name.trim() || library.length >= WEB_LAYOUT_CONTAINER_PRESET_LIMIT}
          onClick={savePreset}>将当前容器另存为预设</button>
      </>}
      {savedPreset && <button type="button" onClick={() => {
        onLibraryChange(library.filter(row => row.id !== savedPreset.id));
        setSourceId('reading');
        setLibraryMessage('已从本次预设草稿移除。可撤销本次编辑。');
      }}>移除所选工程预设</button>}
    </details>}
    {libraryMessage && <p role="status">{libraryMessage}</p>}
    {batch ? <>
      <label>写入范围<select aria-label="选区容器预设写入范围" value={batchScope} onChange={event => {
        const next = event.target.value as typeof batchScope;
        setBatchScope(next);
        if (next === 'viewport') setTargetRules(current => ({
          ...Object.fromEntries(targets.map(row => [row.id, matchingWebLayoutViewportRule(row.viewportRules, viewport)?.id ?? ''])),
          ...current,
        }));
      }}><option value="device">当前设备规则</option><option value="viewport">各自的画幅规则</option></select></label>
      <ul className="native-batch-object-list container-preset-targets" aria-label="容器预设目标">{targets.map(row => {
        const isSource = row.id === fromContainer?.id;
        const chosen = row.viewportRules?.find(rule => rule.id === targetRules[row.id]);
        const keep = excluded.includes(row.id);
        const canWrite = !isSource && (batchScope === 'device' || !!chosen);
        return <li key={row.id}>
          <label><input type="checkbox" aria-label={`保留容器原设置：${row.name}`} checked={!canWrite || keep} disabled={!canWrite}
            onChange={event => setExcluded(current => event.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))}/>
            <span>{row.name}<small>{isSource ? '来源容器保留' : !canWrite ? '未选画幅规则' : keep ? '已保留原设置' : '勾选可保留原设置'}</small></span></label>
          {batchScope === 'viewport' && !isSource && <select aria-label={`容器预设目标画幅：${row.name}`} value={chosen?.id ?? ''}
            onChange={event => setTargetRules(current => ({ ...current, [row.id]: event.target.value }))}>
            <option value="">保留此容器</option>
            {row.viewportRules?.map(rule => <option key={rule.id} value={rule.id}>{rule.name}{rule === matchingWebLayoutViewportRule(row.viewportRules, viewport) ? ' · 当前命中' : ''}</option>)}
          </select>}
        </li>;
      })}</ul>
    </> : <label>写入范围<select aria-label="容器预设写入范围" value={scope} onChange={event => setRuleId(event.target.value)}>
      <option value="">{device === 'mobile' ? '手机设备规则' : '桌面／共用规则'}</option>
      {rules.map(row => <option key={row.id} value={row.id}>{row.name}{row === matched ? ' · 当前画幅命中' : ''}</option>)}
      {!rules.length && <option value="new">新建窄屏画幅规则</option>}
    </select></label>}
    {!batch && newRule && <label>最大宽度 px<input aria-label="容器预设最大画幅宽度" type="number" min={1} max={WEB_LAYOUT_VIEWPORT_BOUND_MAX} value={Number.isNaN(maxWidth) ? '' : maxWidth}
      onChange={event => setMaxWidth(event.target.valueAsNumber)}/></label>}
    <label><input type="checkbox" checked={arrange} onChange={event => changeSelection({...currentSelection, arrange:event.target.checked})}/>排列与间距</label>
    <label><input type="checkbox" checked={inset} onChange={event => changeSelection({...currentSelection, inset:event.target.checked})}/>四边内边距</label>
    <label><input type="checkbox" checked={overflow} onChange={event => changeSelection({...currentSelection, overflow:event.target.checked})}/>溢出与滚动</label>
    {!batch && rule && rule !== matched && <small>当前预览画幅未使用所选规则。切换到规则命中的画幅查看候选。</small>}
    {(batch ? batchScope === 'viewport' : rule || newRule) && <small>画幅覆盖只取用可按画幅编辑的字段。网格自动减列、横排换行及最小列宽沿用设备规则。</small>}
    <div className="container-inline-actions">
      <button type="button" disabled={!canFill} onClick={()=>apply()}>{batch ? `填入${applicable.length}个容器的预设候选` : '填入容器预设候选'}</button>
      {next&&<button type="button" disabled={!canFill} onClick={()=>apply(next.id)}>填入候选并继续下一项</button>}
    </div>
  </section>;
}
