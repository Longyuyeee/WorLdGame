import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  applyWebPlayerAppearance, captureWebReadingGroup, DEFAULT_WEB_PLAYER_APPEARANCE, isWebReadingGroupPresets,
  readWebPlayerAppearance, WEB_READING_GROUP_PART_LABELS, WEB_READING_OBJECT_LABELS, WEB_READING_TARGETS,
  webReadingObjectIsChoice, webReadingLineKey, webLayoutViewportDevice, type CanonicalProject, type WebLayoutVisualState, type WebLayoutViewportSize,
  type WebPlayerSkin, type WebReadingGroupPart, type WebReadingGroupPreset, type WebReadingObjectTarget,
} from '@world-studio/project-domain';
import type { AssetLibraryReader } from './asset-library-card';
import { LayoutPresetNarrowSwitch, type LayoutPresetPanel } from './LayoutPresetNarrowSwitch';
import { LAYOUT_STATE_LABELS } from './LayoutComponentStyleSettings';
import { PlayerSkinPreview } from './player-skin-preview';
import { readingLooks } from './reading-look-presets';
import { readingEffectChanges } from './reading-effect-selection';
import { buildReadingSelection, captureReadingSelectionRecipe, readingSelectionFieldText, type ReadingSelectionExceptions } from './reading-selection-presets';
import { readingGroupMappedScopes, restrictReadingGroup } from './reading-group-bundle';
import { choiceEffectBranches, choiceEffectBranchKey } from './choice-option-effects';
import { readingLineStatements } from './reading-line-performance';
import { compareReadingGroupVersions, previewReadingGroupVersion } from './reading-group-version';
import { ReadingGroupVersionFields } from './ReadingGroupVersionFields';
import { PREVIEW_VIEWPORT_PRESETS, PreviewViewportControls, type PreviewViewportId } from './PreviewViewportControls';
import type { AppearanceFlowReadingContext } from './appearance-flow-pick';
import './styles/native-object-batch.css';
import './styles/layout-batch.css';
import './styles/reading-selection-preset.css';

const defaultParts: readonly WebReadingGroupPart[] = ['style', 'base', 'motion', 'content'];

export function ReadingSelectionPresetDialog({ project, skin, initialTarget, initialTargets, initialGroup, compareGroups, reader, initialViewport, flow, imported, onApply, onSave, onClose }: {
  project: CanonicalProject;
  skin: WebPlayerSkin;
  initialTarget: WebReadingObjectTarget;
  initialTargets: readonly WebReadingObjectTarget[];
  initialGroup?: WebReadingGroupPreset | undefined;
  compareGroups?: boolean | undefined;
  reader: AssetLibraryReader | null;
  initialViewport?: WebLayoutViewportSize | undefined;
  flow?: AppearanceFlowReadingContext | undefined;
  imported?: { group: WebReadingGroupPreset; project: CanonicalProject; reader: AssetLibraryReader; name: string;
    busy: boolean; error: string; onBack: () => void; onCommit: (name: string, skin?: WebPlayerSkin) => void };
  onApply?: (skin: WebPlayerSkin) => void;
  onSave?: (skin: WebPlayerSkin, name: string, mode?: 'update') => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const versionEntry = useRef<HTMLButtonElement>(null), versionFocus = useRef<HTMLSelectElement>(null);
  const [includedTargets, setTargets] = useState(initialTargets), [focus, setFocus] = useState(initialTarget);
  const [preset, setPreset] = useState(initialGroup ? `group:${initialGroup.id}` : 'look:moonlight');
  const [parts, setParts] = useState<readonly WebReadingGroupPart[]>(imported?.group.scope?.parts ?? initialGroup?.scope?.parts ?? defaultParts);
  const [merge, setMerge] = useState(imported?.group.recipe?.merge ?? initialGroup?.recipe?.merge ?? true), [exceptions, setExceptions] = useState<ReadingSelectionExceptions>({});
  const [comparison, setComparison] = useState(compareGroups ? 'groups' : 'after'), [state, setState] = useState<WebLayoutVisualState>('normal');
  const [referenceId, setReferenceId] = useState(''), [lineScene, setLineScene] = useState(''), [lineKey, setLineKey] = useState('');
  const [comparisonReplay, setComparisonReplay] = useState(0);
  const [panel, setPanel] = useState<LayoutPresetPanel>('parameters'), [name, setName] = useState(imported?.name ?? '');
  const [saveMode, setSaveMode] = useState('full'), [branchKey, setBranchKey] = useState(''), [query, setQuery] = useState('');
  const [previewDevice, setPreviewDevice] = useState<'desktop'|'mobile'>(initialViewport && initialViewport.width <= 580 ? 'mobile' : 'desktop');
  const [versionFields, setVersionFields] = useState<readonly string[]>();
  const [showVersionCandidate, setShowVersionCandidate] = useState(true);
  const [versionPane, setVersionPane] = useState<'A'|'B'>('B');
  const [versionViewportId, setVersionViewportId] = useState<PreviewViewportId>(initialViewport ? 'custom' : 'standard-desktop');
  const [versionCustomViewport, setVersionCustomViewport] = useState(initialViewport);
  const versionViewport = (versionViewportId === 'custom' ? versionCustomViewport : PREVIEW_VIEWPORT_PRESETS.find(row => row.id === versionViewportId))
    ?? { width: 960, height: 620 };
  const versionDevice = webLayoutViewportDevice(versionViewport.width, versionViewport.height);
  const library = (skin.readingGroupPresets ?? []).filter(row => !flow || !row.scope || row.scope.targets.some(target => initialTargets.includes(target)));
  const objectPresets = flow ? (skin.readingObjectPresets ?? []).filter(row => initialTargets.includes(row.target) && !row.choiceStages) : [];
  const match = query.trim().toLocaleLowerCase();
  const shownGroups = library.filter(row => row.name.toLocaleLowerCase().includes(match) || `group:${row.id}` === preset);
  const look = readingLooks.find(row => `look:${row.id}` === preset), group = imported?.group ?? library.find(row => `group:${row.id}` === preset);
  const objectPreset = objectPresets.find(row => `object:${row.id}` === preset);
  const eligibleTargets = useMemo(() => (flow ? initialTargets : group?.scope?.targets ?? WEB_READING_TARGETS)
    .filter(target => (!group?.scope || group.scope.targets.includes(target)) && (!objectPreset || objectPreset.target === target)),
  [flow, initialTargets, group, objectPreset]);
  const targets = useMemo(() => flow ? includedTargets.filter(target => eligibleTargets.includes(target)) : includedTargets,
    [flow, includedTargets, eligibleTargets]);
  const alternatives = !flow && !imported && group ? library.filter(row => row.id !== group.id) : [];
  const reference = alternatives.find(row => row.id === referenceId) ?? alternatives[0];
  const sideBySideGroups = comparison === 'groups' && !!reference;
  const updatingVersion = sideBySideGroups && versionFields !== undefined;
  const view = comparison === 'groups' && !reference ? 'after' : comparison;
  const focusedChoice = webReadingObjectIsChoice(focus);
  const branches = useMemo(() => {
    if (sideBySideGroups) return choiceEffectBranches(project);
    if (!group?.scope?.parts.includes('options')) return [];
    const scopes = new Set(readingGroupMappedScopes(group));
    return choiceEffectBranches(project).filter(row => scopes.has(choiceEffectBranchKey(row)));
  }, [group, project, sideBySideGroups]);
  const branch = branches.find(row => choiceEffectBranchKey(row) === branchKey) ?? branches[0];
  const lines = useMemo(() => sideBySideGroups && !focusedChoice ? readingLineStatements(project) : [], [project, sideBySideGroups, focusedChoice]);
  const scenes = new Map(lines.map(row => [row.scope.sceneId, row.sceneTitle]));
  const sceneId = scenes.has(lineScene) ? lineScene : (focus === 'name' ? lines.find(row => row.speakerId) : lines[0])?.scope.sceneId;
  const sceneLines = lines.filter(row => row.scope.sceneId === sceneId);
  const line = sceneLines.find(row => webReadingLineKey(row.scope) === lineKey) ?? (focus === 'name' ? sceneLines.find(row => row.speakerId) : sceneLines[0]);
  const comparisonProject = imported?.project ?? project;
  const assetNames = useMemo(() => new Map(comparisonProject.assets.assets.map(asset => [String(asset.assetId ?? asset.id), String(asset.displayName ?? asset.assetId ?? asset.id)])), [comparisonProject.assets]);
  const review = useMemo(() => buildReadingSelection(skin, group ? { group } : look ? { look } : objectPreset ? { objectPreset } : undefined, targets, parts, exceptions, merge),
    [skin, group, look, objectPreset, targets, parts, exceptions, merge]);
  const validated = useMemo(() => {
    try {
      const appearance = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
      const { libraryOnly: _library, ...visualSkin } = review.skin;
      const candidate = review.skin === skin ? project : applyWebPlayerAppearance(comparisonProject, { ...appearance, skin: visualSkin });
      return { candidate, error: '' };
    } catch (error) {
      return { candidate: null, error: (error as Error).message };
    }
  }, [project, comparisonProject, review.skin, skin]);
  const referencePreview = useMemo(() => {
    if (!sideBySideGroups || !reference) return undefined;
    try {
      const result = buildReadingSelection(skin, { group: reference }, targets, reference.scope?.parts ?? defaultParts, {}, reference.recipe?.merge ?? true);
      if (result.skin === skin) return { project, changed: false, error: '' };
      const appearance = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
      const { libraryOnly: _library, ...visual } = result.skin;
      return { project: applyWebPlayerAppearance(project, { ...appearance, skin: visual }), changed: true, error: '' };
    } catch (error) { return { project: null, changed: false, error: (error as Error).message }; }
  }, [sideBySideGroups, reference, skin, targets, project]);
  const versionComparison = useMemo(() => sideBySideGroups && group && reference && onSave ? compareReadingGroupVersions(group, reference) : undefined,
    [sideBySideGroups, group, reference, onSave]);
  const originalVersions = useMemo(() => {
    if (!updatingVersion || !group || !reference) return undefined;
    try {
      const appearance = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
      const preview = (source: WebReadingGroupPreset) => {
        const {libraryOnly: _library, ...visual} = previewReadingGroupVersion(skin, source);
        return applyWebPlayerAppearance(project, { ...appearance, skin: visual });
      };
      return {first: preview(group), second: preview(reference), error: ''};
    } catch (error) { return {first: null, second: null, error: (error as Error).message}; }
  }, [updatingVersion, group, reference, skin, project]);
  const versionCandidate = useMemo(() => {
    if (!updatingVersion || !versionComparison || !versionFields?.length) return undefined;
    try {
      const candidate = versionComparison.merge(versionFields);
      const {libraryOnly: _library, ...visual} = previewReadingGroupVersion(skin, candidate);
      const appearance = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
      return {group: candidate, project: applyWebPlayerAppearance(project, {...appearance, skin: visual}), error: ''};
    } catch (error) { return {group: null, project: null, error: (error as Error).message}; }
  }, [updatingVersion, versionComparison, versionFields, skin, project]);
  const active = review.rows.find(row => row.target === focus), exception = exceptions[focus];
  const changed = review.rows.filter(row => row.count).length;
  const canApply = !!validated.candidate && changed > 0;
  const groupName = name.trim();
  const duplicateName = library.some(row => row.name === groupName);
  const canStore = !!groupName && !duplicateName && library.length < 8;
  const recipe = useMemo(() => saveMode === 'recipe' ? captureReadingSelectionRecipe(review, 'readinggroup_candidate', '取用配方', merge, group) : undefined,
    [saveMode, review, merge, group]);
  const recipeCount = group?.recipe ? Object.values(group.recipe.fields).reduce((sum, fields) => sum + (fields?.length ?? 0), 0) : 0;
  const savedCount = recipe ? Object.values(recipe.recipe!.fields).reduce((sum, fields) => sum + (fields?.length ?? 0), 0) : 0;

  useLayoutEffect(() => {
    const current = dialog.current;
    current?.showModal();
    return () => { if (current?.open) current.close(); };
  }, []);

  const show = (target: WebReadingObjectTarget) => { setFocus(target); setState('normal'); };
  const toggle = (target: WebReadingObjectTarget) => {
    if (!eligibleTargets.includes(target)) return;
    if (includedTargets.includes(target)) setTargets(includedTargets.filter(value => value !== target));
    else { setTargets([...includedTargets, target]); show(target); }
  };
  const save = () => {
    if (!canApply || !canStore) return;
    const id = `readinggroup_${crypto.randomUUID().replaceAll('-', '')}`;
    let saved: WebReadingGroupPreset;
    if (saveMode === 'recipe') {
      if (!recipe) return;
      saved = restrictReadingGroup({ ...recipe, id, name: groupName }, recipe.scope!);
    } else {
      const snapshot = captureWebReadingGroup(review.skin, id, groupName);
      saved = saveMode === 'scope' ? restrictReadingGroup(snapshot, { targets: review.rows.filter(row => row.count).map(row => row.target), parts: group ? parts : ['style'] }) : snapshot;
    }
    const next = [...library, saved];
    if (isWebReadingGroupPresets(next)) onSave?.({ ...skin, readingGroupPresets: next }, groupName);
  };
  const choosePreset = (value: string) => {
    const selected = library.find(row => `group:${row.id}` === value), scope = selected?.scope;
    const object = objectPresets.find(row => `object:${row.id}` === value);
    setPreset(value); setExceptions({}); setParts(object ? ['style', 'motion', 'content'] : scope?.parts ?? defaultParts); setVersionFields(undefined);
    if (selected?.recipe) { setMerge(selected.recipe.merge); setSaveMode('recipe'); }
    else if (group?.recipe) setMerge(true);
    if (flow) {
      const compatible = initialTargets.filter(target => object ? target === object.target : !scope || scope.targets.includes(target));
      if (!compatible.includes(focus) && compatible[0]) show(compatible[0]);
    } else if (scope) { setTargets(scope.targets); if (!scope.targets.includes(focus)) show(scope.targets[0]!); }
  };
  const startVersion = () => {
    if (!versionComparison?.rows.length) return;
    setVersionFields([]); setShowVersionCandidate(true); setPanel('parameters');
    if (!versionComparison.rows.some(row => row.target === focus)) show(versionComparison.rows[0]!.target);
    requestAnimationFrame(()=>versionFocus.current?.focus({preventScroll:true}));
  };
  const closeVersion = () => {
    setVersionFields(undefined);setPanel('preview');
    requestAnimationFrame(()=>versionEntry.current?.focus({preventScroll:true}));
  };
  const saveVersion = () => {
    if (!versionCandidate?.group || originalVersions?.error) return;
    const updated = library.map(row => row.id === versionCandidate.group!.id ? versionCandidate.group! : row);
    if (isWebReadingGroupPresets(updated)) onSave?.({...skin, readingGroupPresets: updated}, versionCandidate.group.name, 'update');
  };
  const heading = imported ? '逐项预览导入的阅读组合' : flow ? '取用当前试玩的阅读预设' : '为阅读选区取用预设';
  const sharedViewport = updatingVersion || !!flow;
  const renderPreview = (kind: 'before'|'after'|'reference'|'versionA'|'versionB', split: boolean) => <PlayerSkinPreview viewportComparison={!split && !sharedViewport} initialViewport={initialViewport}
    comparisonViewport={sharedViewport ? versionViewport : undefined} onlyViewportControls={!!flow}
    previewDevice={sharedViewport ? versionDevice : previewDevice} onPreviewDevice={sharedViewport ? undefined : setPreviewDevice}
    fixedSurface fitHeight hideStateExperiment hideObjectPicker={updatingVersion || !!flow}
    project={kind === 'versionA' ? originalVersions?.first ?? null
      : kind === 'versionB' ? (showVersionCandidate && versionCandidate?.project ? versionCandidate.project : originalVersions?.second ?? null)
      : kind === 'before' ? project : kind === 'reference' ? referencePreview?.project ?? null : validated.candidate}
    reader={kind === 'after' ? imported?.reader ?? reader : reader} surface={focusedChoice ? 'choice' : 'reading'} setSurface={() => {}}
    readingScope={flow?.line ?? line?.scope} readingStageContext={!!flow?.line} respectReadingLineOverrides={!!flow?.line}
    readingReplay={sideBySideGroups ? comparisonReplay : 0}
    readingObject={{ target: focus, state, selectedTargets: updatingVersion ? [focus] : targets, choiceScope: flow?.choice ?? branch }} onSelectReadingObject={split || flow ? undefined : toggle} />;

  return <dialog ref={dialog} className="native-object-batch-dialog reading-selection-dialog" data-preset-selection data-narrow-panel={panel} data-version-update={updatingVersion||undefined} data-live-selection={!!flow || undefined}
    aria-label={heading} onCancel={event => { event.preventDefault(); if (!imported?.busy) onClose(); }}>
    <header><div><h3>{updatingVersion ? '局部更新阅读搭配' : heading}</h3><p>{updatingVersion ? `A · ${group!.name}　←　B · ${reference!.name}`
      : imported ? `「${imported.group.name}」的素材和分支已对应，确认前只在预览中生效。` : flow ? '对照当前片段，选择要采用的参数。应用后继续在原位置试玩。' : '选好对象和来源，逐个比较，确认后一次应用。'}</p></div><button type="button" disabled={imported?.busy} onClick={onClose}>关闭 ×</button></header>
    <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel} />
    {(updatingVersion ? originalVersions?.error || versionCandidate?.error : imported?.error || validated.error) && <p className="native-batch-error layout-preset-error" role="alert">
      {updatingVersion ? originalVersions?.error || versionCandidate?.error : imported?.error || validated.error}</p>}
    <div className="native-batch-body" inert={imported?.busy}>
      <section className="native-batch-inspector" aria-label="阅读选区参数">
        {updatingVersion && versionComparison ? <ReadingGroupVersionFields comparison={versionComparison} focus={focus} selected={versionFields!}
          assets={assetNames} focusRef={versionFocus} onFocus={show} onSelect={ids=>{setVersionFields(ids);setShowVersionCandidate(true);}}/> : <>
        {!imported && !!library.length && <label>查找工程组合<input type="search" aria-label="查找取用组合" value={query} onChange={event => setQuery(event.target.value)} placeholder="按组合名称查找" /></label>}
        {!imported && <label>取用来源<select aria-label="取用来源" value={preset} onChange={event => choosePreset(event.target.value)}>
          <optgroup label="内置配色">{readingLooks.map(row => <option key={row.id} value={`look:${row.id}`}>{row.name}</option>)}</optgroup>
          {!!objectPresets.length && <optgroup label="工程对象样式">{objectPresets.map(row => <option key={row.id} value={`object:${row.id}`}>{WEB_READING_OBJECT_LABELS[row.target]} · {row.name}</option>)}</optgroup>}
          {!!shownGroups.length && <optgroup label="工程对话组合">{shownGroups.map(row => <option key={row.id} value={`group:${row.id}`}>{row.name}</option>)}</optgroup>}
        </select></label>}
        {!imported && !!match && !library.some(row => row.name.toLocaleLowerCase().includes(match)) && <small role="status">没有匹配的工程组合。</small>}
        {group?.recipe && <p role="status">已载入取用配方 · {recipeCount} 个字段。可以在本次取用中继续保留个别字段。</p>}
        {imported && <label>组合入库名称<input aria-label="组合入库名称" value={name} maxLength={48} onChange={event => setName(event.target.value)} /></label>}
        {imported && duplicateName && <small>这个组合名称已使用。</small>}
        {imported && library.length >= 8 && <small>工程组合库已满，请先移除不再使用的组合。</small>}
        {(group || objectPreset) && <details className="reading-selection-scope"><summary>{flow ? '取用范围与继承方式' : '组合取用范围与继承方式'}</summary>
          <fieldset><legend>按类别取用</legend>{Object.entries(WEB_READING_GROUP_PART_LABELS).filter(([key]) => objectPreset
            ? key === 'style' || key === 'motion' || key === 'content' && ['indicator', 'choicePrompt'].includes(objectPreset.target)
            : !group?.scope || group.scope.parts.includes(key as WebReadingGroupPart)).map(([key, label]) => {
            const part = key as WebReadingGroupPart;
            return <label key={part}><input type="checkbox" checked={parts.includes(part)} onChange={event => setParts(event.target.checked ? [...parts, part] : parts.filter(row => row !== part))} />{label}</label>;
          })}</fieldset>
          <label>继承方式<select aria-label="继承方式" value={merge ? 'merge' : 'replace'} onChange={event => setMerge(event.target.value === 'merge')}>
            <option value="merge">叠加已设置的参数</option><option value="replace">替换所选类别，未设置的恢复继承</option>
          </select></label>
        </details>}
        {(!flow || initialTargets.length > 1) && <fieldset className="reading-selection-objects"><legend>勾选对象，点击改动数查看对照</legend>{eligibleTargets.map(target => {
          const label = WEB_READING_OBJECT_LABELS[target];
          return <div key={target}><label><input type="checkbox" aria-label={`选入阅读对象：${label}`} checked={targets.includes(target)} onChange={() => toggle(target)} />{label}</label>
            {targets.includes(target) && <button type="button" aria-pressed={target === focus} aria-label={`比较阅读对象：${label}`} onClick={() => show(target)}>
              {exceptions[target]?.keep ? '保留原样' : `${review.rows.find(row => row.target === target)?.count ?? 0} 项改动`}
            </button>}</div>;
        })}</fieldset>}
        <section className="layout-preset-target-detail" aria-label={`${WEB_READING_OBJECT_LABELS[focus]}取用对照`}>
          <h4>{WEB_READING_OBJECT_LABELS[focus]}</h4>
          {active ? <><label><input type="checkbox" checked={!!exception?.keep} disabled={!active.fields.length}
            onChange={event => setExceptions({ ...exceptions, [focus]: { ...exception, keep: event.target.checked } })} />保留此对象原设置</label>
            {active.fields.length ? <fieldset disabled={exception?.keep}><legend>逐项取用参数</legend>{active.fields.map(field => {
              const fields = exception?.fields ?? [], take = !fields.includes(field.key);
              return <div key={field.key} className="layout-preset-parameter" data-take={take && !exception?.keep}>
                <label><input type="checkbox" checked={take} aria-label={`取用${WEB_READING_OBJECT_LABELS[focus]}的${field.label}`}
                  onChange={event => setExceptions({ ...exceptions, [focus]: { ...exception, fields: event.target.checked ? fields.filter(key => key !== field.key) : [...fields, field.key] } })} />{field.label}</label>
                <ul><li>{readingSelectionFieldText(field.before, field.key, assetNames)}{take && !exception?.keep ? <> → <strong>{readingSelectionFieldText(field.after, field.key, assetNames)}</strong></> : ' · 保留'}</li></ul>
                {(typeof field.before === 'object' || typeof field.after === 'object') && <details><summary>查看参数详情</summary><ul>
                  {readingEffectChanges(field.before, field.after).map((change, index) => <li key={index}>{change.label} · {change.before} → {change.after}</li>)}
                </ul></details>}
              </div>;
            })}</fieldset> : <p>当前范围内没有参数差异。</p>}</> : <p>选入此对象后可以比较参数。</p>}
        </section>
        {!imported && <details className="reading-selection-scope"><summary>将候选另存为对话组合</summary>
          <p>保存候选配置，当前界面保持原样。</p>
          <label>另存范围<select aria-label="另存范围" value={saveMode} onChange={event => setSaveMode(event.target.value)}>
            <option value="full">整套阅读配置</option><option value="scope">有改动的对象与所选类别</option><option value="recipe">仅本次勾选的字段（配方）</option>
          </select></label>
          <small>{saveMode === 'recipe' ? `将保存 ${savedCount} 个字段和继承方式。具体选项只携带来源中有明确对应的覆盖。` : saveMode === 'scope' ? '同一类别中保留的参数沿用当前界面的值。' : '保存七类对象及完整阅读排版。'}</small>
          <label>新组合名称<input value={name} maxLength={48} onChange={event => setName(event.target.value)} /></label>
          {duplicateName && <small>这个组合名称已使用。</small>}
          {library.length >= 8 && <small>工程组合库已满，请先移除不再使用的组合。</small>}
          <button type="button" disabled={!canApply || !canStore || saveMode === 'recipe' && !recipe} onClick={save}>保存候选到组合库</button>
        </details>}
        </>}
      </section>
      <section className="native-batch-preview" aria-label="阅读选区静音预览">
        <div className="native-batch-result-summary" role="status"><strong>{updatingVersion ? `已选 ${versionFields?.length ?? 0} 个合入字段` : `已选 ${targets.length} 项 · 将修改 ${changed} 项`}</strong>
          {!updatingVersion&&<label>比较画面<select aria-label="比较画面" value={view} onChange={event => setComparison(event.target.value)}><option value="after">本次取用候选</option><option value="before">修改前</option><option value="split">同时看修改前和候选</option>{reference && <option value="groups">对照两套工程组合</option>}</select></label>}
          {sideBySideGroups && !updatingVersion && <label>参考组合 B<select aria-label="参考组合 B" value={reference!.id} onChange={event => setReferenceId(event.target.value)}>
            {alternatives.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select></label>}
          {sideBySideGroups && <div className="reading-comparison-actions">
            <button type="button" onClick={() => setComparisonReplay(value => value + 1)}>同时重播</button>
            {updatingVersion ? versionCandidate?.project && <button type="button" onClick={()=>setShowVersionCandidate(value=>!value)}>{showVersionCandidate?'查看来源组合 B':'查看局部合入候选'}</button> : <>
              <button type="button" onClick={() => { setReferenceId(group!.id); choosePreset(`group:${reference!.id}`); }}>用 B 继续取用</button>
              {versionComparison&&<button ref={versionEntry} type="button" disabled={!versionComparison.rows.length} onClick={startVersion}>从 B 局部更新库内 A</button>}
            </>}
          </div>}
          {sideBySideGroups && scenes.size > 1 && <label>预览场景<select aria-label="对照用的场景" value={sceneId} onChange={event => { setLineScene(event.target.value); setLineKey(''); }}>
            {[...scenes].map(([id,title]) => <option key={id} value={id}>{title}</option>)}
          </select></label>}
          {sideBySideGroups && sceneLines.length > 0 && <label>预览对白<select aria-label="对照用的对白" value={line ? webReadingLineKey(line.scope) : ''} onChange={event => setLineKey(event.target.value)}>
            {!line && <option value="">使用阅读示例</option>}{sceneLines.map(row => <option key={webReadingLineKey(row.scope)} value={webReadingLineKey(row.scope)}>{row.text.replace(/\s+/gu,' ').slice(0,56)}</option>)}
          </select></label>}
          {focusedChoice && branch && <label>预览目标分支<select aria-label="预览目标分支" value={choiceEffectBranchKey(branch)} onChange={event => setBranchKey(event.target.value)}>
            {branches.map(row => <option key={choiceEffectBranchKey(row)} value={choiceEffectBranchKey(row)}>{row.title} · {row.prompt}</option>)}
          </select></label>}
          {focus === 'choice' && <label>选项状态<select aria-label="选项状态" value={state} onChange={event => setState(event.target.value as WebLayoutVisualState)}>{Object.entries(LAYOUT_STATE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
          {!updatingVersion&&<span>{WEB_READING_OBJECT_LABELS[focus]} · {sideBySideGroups ? 'A 使用本次勾选，B 按保存的范围和继承方式预览。' : view === 'split' ? '两个画面使用同一设备。可在左侧调整取用范围。' : flow ? '取用范围来自当前试玩选区。' : '可在画面中加入或移除同类阅读对象。具体选项已有的覆盖优先。'}</span>}
        </div>
        {sharedViewport &&
          <PreviewViewportControls value={versionViewportId} size={versionViewport} device={versionDevice} editingDevice={undefined} allowFollow={false}
            onSelect={setVersionViewportId} onApply={value=>{setVersionCustomViewport(value);setVersionViewportId('custom');}} onMatchEditingDevice={()=>{}}/>}
        {updatingVersion &&
          <div className='reading-version-panes' role='group' aria-label='窄屏阅读搭配对照'>
            {(['A','B'] as const).map(side=><button key={side} type='button' aria-pressed={versionPane===side} onClick={()=>setVersionPane(side)}>看版本 {side}</button>)}
          </div>}
        {flow && view === 'split' &&
          <div className="reading-version-panes" role="group" aria-label="窄屏取用前后对照">
            <button type="button" aria-pressed={versionPane === 'A'} onClick={() => setVersionPane('A')}>看修改前</button>
            <button type="button" aria-pressed={versionPane === 'B'} onClick={() => setVersionPane('B')}>看候选</button>
          </div>}
        {updatingVersion ? <div className="reading-selection-split" data-group-comparison data-version-pane={versionPane} role="group" aria-label="阅读搭配局部更新对照">
          <section data-version-side='A' aria-label="组合 A 画面"><h4>A · 已保存的搭配</h4>{renderPreview('versionA', true)}</section>
          <section data-version-side='B' aria-label="组合 B 画面"><h4>B · {showVersionCandidate&&versionCandidate?.project?'局部合入候选':'来源搭配'}</h4>{renderPreview('versionB', true)}</section>
        </div> : sideBySideGroups ? <div className="reading-selection-split" data-group-comparison role="group" aria-label="两套工程组合对照">
          <section aria-label="组合 A 画面"><h4>A · {group!.name}</h4>{renderPreview('after', true)}</section>
          <section aria-label="组合 B 画面"><h4>B · {reference!.name}</h4>
            {referencePreview?.error ? <p role="alert">{referencePreview.error}</p> : !referencePreview?.changed && <small>参考组合在当前选区没有改动。</small>}
            {renderPreview('reference', true)}
          </section>
        </div> : view === 'split' ? <div className="reading-selection-split" data-version-pane={flow ? versionPane : undefined} role="group" aria-label="修改前和候选对照">
          <section data-version-side="A" aria-label="修改前画面"><h4>修改前</h4>{renderPreview('before', true)}</section>
          <section data-version-side="B" aria-label="本次候选画面"><h4>本次候选</h4>{renderPreview('after', true)}</section>
        </div> : renderPreview(view === 'before' ? 'before' : 'after', false)}
      </section>
    </div>
    <footer>{updatingVersion?<><small>选中 {versionFields?.length ?? 0} 项，保存到库内搭配 A。</small><div>
      <button type='button' onClick={closeVersion}>返回两版对照</button>
      <button type='button' className='native-batch-apply' disabled={!versionCandidate?.group||!!originalVersions?.error} onClick={saveVersion}>更新库内阅读搭配 A</button>
    </div></>:<><div>{imported && <button type="button" disabled={imported.busy} onClick={imported.onBack}>返回素材与选项对应</button>}
      <button type="button" disabled={imported?.busy || !Object.keys(exceptions).length} onClick={() => setExceptions({})}>重置对象取用范围</button></div>
      {imported ? <div>
        <button type="button" disabled={imported.busy || !canStore} onClick={() => imported.onCommit(groupName)}>只存入组合库</button>
        <button type="button" className="native-batch-apply" disabled={imported.busy || !canStore || !canApply} onClick={() => imported.onCommit(groupName, review.skin)}>{imported.busy ? '正在导入…' : '入库并应用所选参数'}</button>
      </div> : <div><button type="button" onClick={onClose}>取消取用</button><button type="button" className="native-batch-apply" disabled={!canApply} onClick={() => onApply?.(review.skin)}>应用选区到外观草稿</button></div>}
    </>}</footer>
  </dialog>;
}
