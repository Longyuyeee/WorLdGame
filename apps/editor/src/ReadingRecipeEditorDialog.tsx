import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, isWebReadingGroupPresets, readWebPlayerAppearance,
  WEB_READING_GROUP_PART_LABELS, WEB_READING_OBJECT_LABELS, webReadingObjectIsChoice,
  type CanonicalProject, type WebLayoutViewportSize, type WebPlayerSkin, type WebReadingGroupPreset, type WebReadingObjectTarget,
} from '@world-studio/project-domain';
import type { AssetLibraryReader } from './asset-library-card';
import { choiceEffectBranches, choiceEffectBranchKey } from './choice-option-effects';
import { LayoutPresetNarrowSwitch, type LayoutPresetPanel } from './LayoutPresetNarrowSwitch';
import { PlayerSkinPreview } from './player-skin-preview';
import { readingGroupMappedScopes } from './reading-group-bundle';
import { buildEditedReadingRecipe, buildReadingSelection, readingRecipeFields, readingSelectionFieldText, type ReadingRecipeChoices } from './reading-selection-presets';
import './styles/native-object-batch.css';
import './styles/layout-batch.css';
import './styles/reading-selection-preset.css';

type RecipeField = ReturnType<typeof readingRecipeFields>[number]['fields'][number];
type FieldChoice = NonNullable<ReadingRecipeChoices[WebReadingObjectTarget]>[string];

function variantName(name: string, library: readonly WebReadingGroupPreset[]) {
  const base = `${name.slice(0, 40)} · 变体`;
  let result = base, index = 1;
  while (library.some(row => row.name === result)) result = `${base} ${++index}`;
  return result;
}

export function ReadingRecipeEditorDialog({ project, skin, group, reader, initialViewport, onSave, onClose }: {
  project: CanonicalProject; skin: WebPlayerSkin; group: WebReadingGroupPreset; reader: AssetLibraryReader | null;
  initialViewport?: WebLayoutViewportSize | undefined;
  onSave: (skin: WebPlayerSkin, message: string) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), library = skin.readingGroupPresets ?? [];
  const [original] = useState<ReadingRecipeChoices>(() => Object.fromEntries(Object.entries(group.recipe!.fields).map(([target, keys]) => [target,
    Object.fromEntries((keys ?? []).map(key => [key, { source: 'saved' }])),
  ])));
  const [choices, setChoices] = useState(original), [merge, setMerge] = useState(group.recipe!.merge);
  const [focus, setFocus] = useState<WebReadingObjectTarget>(() => group.scope!.targets.find(target => group.recipe!.fields[target]?.length)!);
  const [name, setName] = useState(() => variantName(group.name, library)), [showCurrent, setShowCurrent] = useState(false);
  const [panel, setPanel] = useState<LayoutPresetPanel>('parameters'), [before, setBefore] = useState(false);
  const fields = useMemo(() => readingRecipeFields(group, skin), [group, skin]);
  const assets = useMemo(() => new Map(project.assets.assets.map(asset => [String(asset.assetId ?? asset.id), String(asset.displayName ?? asset.assetId ?? asset.id)])), [project.assets]);
  const proposal = useMemo(() => {
    try {
      const candidate = buildEditedReadingRecipe(group, fields, choices, merge);
      const review = buildReadingSelection(skin, { group: candidate }, candidate.scope!.targets, candidate.scope!.parts, {}, merge);
      const appearance = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
      const { libraryOnly: _library, ...visual } = review.skin;
      return { candidate, project: applyWebPlayerAppearance(project, { ...appearance, skin: visual }), error: '' };
    } catch (error) { return { candidate: undefined, project: null, error: (error as Error).message }; }
  }, [group, fields, choices, merge, project, skin]);
  const changed = merge !== group.recipe!.merge || fields.some(({ target, fields }) => fields.some(({ key }) =>
    JSON.stringify(choices[target]?.[key]) !== JSON.stringify(original[target]?.[key])));
  const duplicate = library.some(row => row.name === name.trim());
  const activeFields = fields.find(row => row.target === focus)?.fields ?? [];
  const scopes = proposal.candidate ? new Set(readingGroupMappedScopes(proposal.candidate)) : undefined;
  const branch = scopes?.size ? choiceEffectBranches(project).find(row => scopes.has(choiceEffectBranchKey(row))) : undefined;

  useLayoutEffect(() => {
    const current = dialog.current;
    current?.showModal();
    return () => { if (current?.open) current.close(); };
  }, []);

  const changeField = (field: RecipeField, choice: FieldChoice | undefined) => setChoices(current => {
    const next = { ...current[focus] };
    delete next[field.key];
    if (choice) {
      for (const key of Object.keys(next)) if (key.startsWith(`${field.key}.`) || field.key.startsWith(`${key}.`)) delete next[key];
      next[field.key] = choice;
    }
    if (Object.keys(next).length) return { ...current, [focus]: next };
    const { [focus]: _removed, ...rest } = current;
    return rest;
  });

  const save = (copy: boolean) => {
    if (!proposal.candidate || !copy && !changed || copy && (duplicate || !name.trim() || library.length >= 8)) return;
    const next = copy ? { ...proposal.candidate, id: `readinggroup_${crypto.randomUUID().replaceAll('-', '')}`, name: name.trim() } : proposal.candidate;
    const groups = copy ? [...library, next] : library.map(row => row.id === group.id ? next : row);
    if (!isWebReadingGroupPresets(groups)) return;
    onSave({ ...skin, readingGroupPresets: groups }, copy ? `已保存变体「${next.name}」。` : `已更新配方「${next.name}」。`);
  };

  return <dialog ref={dialog} className="native-object-batch-dialog reading-selection-dialog reading-recipe-editor" data-preset-selection data-narrow-panel={panel}
    aria-label="编辑阅读取用配方" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><h3>编辑阅读取用配方</h3><p>「{group.name}」 · 修改要携带的字段和值，再更新原配方或另存变体。</p></div><button type="button" onClick={onClose}>关闭 ×</button></header>
    <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel} />
    <div className="native-batch-body">
      <section className="native-batch-inspector" aria-label="配方编辑参数">
        <label>编辑对象<select aria-label="配方编辑对象" value={focus} onChange={event => setFocus(event.target.value as WebReadingObjectTarget)}>
          {fields.filter(row => row.fields.length).map(row => <option key={row.target} value={row.target}>{WEB_READING_OBJECT_LABELS[row.target]} · {Object.keys(choices[row.target] ?? {}).length} 项</option>)}
        </select></label>
        <label>继承方式<select aria-label="配方继承方式" value={merge ? 'merge' : 'replace'} onChange={event => setMerge(event.target.value === 'merge')}>
          <option value="merge">叠加已设置的参数</option><option value="replace">未设置的所选字段恢复继承</option>
        </select></label>
        <label><input type="checkbox" checked={showCurrent} onChange={event => setShowCurrent(event.target.checked)} />显示可从当前外观加入的字段</label>
        <div className="reading-recipe-field-list">{activeFields.filter(field => field.saved || choices[focus]?.[field.key] || showCurrent).map(field => {
          const choice = choices[focus]?.[field.key], numeric = [field.stored, field.current].some(value => typeof value === 'number')
            || /\.(radius|opacity|padding|fontSize|borderWidth|width|nameSize|duration|distance|lineHeight|letterSpacing|choiceRadius)$/u.test(field.key);
          const color = /\.(color|background|borderColor)$/u.test(field.key);
          const suggested = field.stored ?? field.current;
          return <fieldset key={field.key}><legend>{WEB_READING_GROUP_PART_LABELS[field.part]}</legend>
            <label><input type="checkbox" checked={!!choice} aria-label={`保留配方字段：${field.label}`} onChange={event => changeField(field, event.target.checked ? { source: field.saved ? 'saved' : 'current' } : undefined)} />{field.label}</label>
            {choice && <><label>字段取值<select aria-label={`配方字段取值：${field.label}`} value={choice.source} onChange={event => {
              const source = event.target.value;
              if (source === 'custom') changeField(field, { source, value: numeric ? typeof suggested === 'number' ? suggested : 0 : typeof suggested === 'string' ? suggested : '#ffffff' });
              else changeField(field, { source: source === 'current' ? 'current' : 'saved' });
            }}>{field.saved && <option value="saved">原配方 · {readingSelectionFieldText(field.stored, field.key, assets)}</option>}
              <option value="current">当前外观 · {readingSelectionFieldText(field.current, field.key, assets)}</option>
              {(numeric || color) && <option value="custom">手动调整</option>}
            </select></label>
            {choice.source === 'custom' && <label>自定义值<input aria-label={`自定义配方值：${field.label}`} type={numeric ? 'number' : 'text'} step={numeric ? 'any' : undefined}
              value={typeof choice.value === 'number' && !Number.isFinite(choice.value) ? '' : choice.value}
              placeholder={color ? '#RRGGBB' : undefined} onChange={event => changeField(field, { source: 'custom', value: numeric ? event.currentTarget.valueAsNumber : event.currentTarget.value })} /></label>}
            </>}
          </fieldset>;
        })}</div>
        {!showCurrent && !activeFields.some(field => field.saved || choices[focus]?.[field.key]) && <p>打开「显示可从当前外观加入的字段」后，可加入此对象已设置的参数。</p>}
        <label>变体名称<input aria-label="阅读配方变体名称" value={name} maxLength={48} onChange={event => setName(event.target.value)} /></label>
        {duplicate && <small>这个变体名称已使用。</small>}
        {library.length >= 8 && <small>组合库已满，仍可更新原配方。</small>}
      </section>
      <section className="native-batch-preview" aria-label="配方编辑静音预览">
        <div className="native-batch-result-summary"><strong>{WEB_READING_OBJECT_LABELS[focus]} · {Object.values(choices).reduce((sum, row) => sum + Object.keys(row ?? {}).length, 0)} 项配方字段</strong>
          <label>比较画面<select aria-label="配方编辑比较画面" value={before ? 'before' : 'after'} onChange={event => setBefore(event.target.value === 'before')}>
            <option value="after">编辑后的配方</option><option value="before">当前外观</option>
          </select></label>
        </div>
        {!before && proposal.error && <small className="reading-recipe-preview-note">参数需要修正，预览暂时显示当前外观。</small>}
        <PlayerSkinPreview project={before ? project : proposal.project ?? project} reader={reader} surface={webReadingObjectIsChoice(focus) ? 'choice' : 'reading'} setSurface={() => {}}
          initialViewport={initialViewport} viewportComparison fixedSurface fitHeight hideStateExperiment readingObject={{ target: focus, state: 'normal', ...(branch ? { choiceScope: branch } : {}) }} />
      </section>
    </div>
    {proposal.error && <p className="native-batch-error layout-preset-error" role="alert">{proposal.error}</p>}
    <footer><div><button type="button" onClick={onClose}>取消编辑配方</button></div><div>
      <button type="button" disabled={!proposal.candidate || !name.trim() || duplicate || library.length >= 8} onClick={() => save(true)}>另存为配方变体</button>
      <button type="button" className="native-batch-apply" disabled={!proposal.candidate || !changed} onClick={() => save(false)}>更新原配方</button>
    </div></footer>
  </dialog>;
}
