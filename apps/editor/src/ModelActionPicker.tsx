import { useRef, useState } from 'react';
import { EXTERNAL_PORTRAIT_ENGINE_LABELS, type ExternalPortraitPerformance } from '@world-studio/project-domain';
import { useExternalPortrait, type ExternalModelPackage } from '@world-studio/player-shell';
import { filterModelActions, modelActionPerformance, type ModelActionField, type ModelActionOption, type ModelActionPreview } from './model-action-selection';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/model-action-picker.css';

const fields = { idle: '待机动作', entry: '登场或本句动作', expression: '表情', skin: '皮肤' } as const;
const empty = { idle: '模型自然待机', entry: '不播放', expression: '模型默认表情', skin: '模型默认皮肤' } as const;
const views = [ ['isolated', '单独试看'], ['candidate', '候选搭配'], ['original', '原搭配'] ] as const;

export function ModelActionPicker({ model, poster, original, motions, looks, onAdopt, onClose }: {
  readonly model: ExternalModelPackage;
  readonly poster: { readonly url: string; readonly width: number; readonly height: number };
  readonly original: ExternalPortraitPerformance;
  readonly motions: readonly ModelActionOption[];
  readonly looks: readonly ModelActionOption[];
  readonly onAdopt: (performance: ExternalPortraitPerformance) => void;
  readonly onClose: () => void;
}) {
  const lookField = model.engine === 'spine' ? 'skin' : 'expression';
  const [field, setField] = useState<ModelActionField>(motions.length ? 'entry' : lookField);
  const optionsFor = (target: ModelActionField) => target === 'idle' || target === 'entry' ? motions : looks;
  const initialSelection = (target: ModelActionField) => optionsFor(target).find(row => row.id === original[target])?.id ?? optionsFor(target)[0]?.id ?? '';
  const [selection, setSelection] = useState(() => initialSelection(field));
  const [query, setQuery] = useState('');
  const [pane, setPane] = useState<'choose' | 'stage'>('choose');
  const [view, setView] = useState<ModelActionPreview>('isolated');
  const [paused, setPaused] = useState(false);
  const [replay, setReplay] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const motion = field === 'idle' || field === 'entry';
  const category = motion ? '动作' : fields[lookField];
  const defaultLabel = field === 'idle' && model.engine === 'spine' ? '保持初始姿势' : empty[field];
  const options = [{ id: '', label: defaultLabel }, ...optionsFor(field)];
  const results = filterModelActions(options, query);
  const currentLabel = options.find(row => row.id === (original[field] ?? ''))?.label ?? String(original[field] ?? defaultLabel);
  const selectedLabel = options.find(row => row.id === selection)?.label ?? defaultLabel;
  const engine = EXTERNAL_PORTRAIT_ENGINE_LABELS[model.engine];
  const candidate = modelActionPerformance(original, field, selection, 'candidate');
  const stage = useExternalPortrait({ source: model, engine: model.engine, width: poster.width, height: poster.height,
    performance: modelActionPerformance(original, field, selection, view), paused, replay }, canvas);
  const ready = stage.status === 'ready';
  const changed = (original[field] ?? '') !== selection;
  const canAdopt = ready && changed && view !== 'original';
  const restart = () => { setPaused(false); setReplay(value => value + 1); };

  function changeField(next: ModelActionField, keepSelection: boolean) {
    if (field === next) return;
    setField(next);
    if (!keepSelection) { setSelection(initialSelection(next)); setQuery(''); }
    setView('isolated');
    restart();
  }

  return <WorkspaceDialog title="模型动作与外观试选" location={`${engine} · ${model.name}`} className="model-action-picker" onClose={onClose}
    closeLabel="取消" initialFocusLabel="搜索模型项">
    <nav className="model-action-picker-tabs" aria-label="模型试选视图">
      <button type="button" aria-pressed={pane === 'choose'} onClick={() => setPane('choose')}>选模型项</button>
      <button type="button" aria-pressed={pane === 'stage'} onClick={() => setPane('stage')}>静音试看</button>
    </nav>
    <div className="model-action-picker-body" data-pane={pane}>
      <section className="model-action-picker-card model-action-picker-list" aria-label="模型项列表">
        <div className="model-action-picker-row"><div aria-label="模型项类型" className="model-action-picker-buttons">
          <button type="button" disabled={!motions.length} aria-pressed={motion} onClick={() => { if (!motion) changeField('entry', false); }}>动作</button>
          <button type="button" disabled={!looks.length} aria-pressed={!motion} onClick={() => changeField(lookField, false)}>{fields[lookField]}</button>
        </div>{motion && <label><span>用于</span><select aria-label="动作取用位置" value={field} onChange={event => changeField(event.currentTarget.value as 'entry' | 'idle', true)}>
          <option value="entry">登场或本句</option><option value="idle">待机</option>
        </select></label>}</div>
        <label className="model-action-picker-search">搜索{category}<input ref={search} type="search" aria-label="搜索模型项" placeholder={`输入${category}名称`} value={query}
          onChange={event => setQuery(event.currentTarget.value)} onKeyDown={event => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing && results.length === 1) {
              event.preventDefault(); setSelection(results[0]!.id); setView('isolated'); restart();
            }
          }}/></label>
        <small>{query.trim() ? `找到 ${results.length} 项` : `${options.length} 项`} · 当前设定为「{currentLabel}」</small>
        <ul aria-label="可选模型项">{results.map(row => <li key={row.id}>
          <button type="button" aria-label={`试看 ${row.label}`} aria-pressed={row.id === selection} onClick={() => {
            setSelection(row.id); if (view === 'original') setView('isolated'); restart();
          }}><strong>{row.label}</strong>{row.id === (original[field] ?? '') && <small>当前设定</small>}</button>
        </li>)}{!results.length && <li><p>没有找到匹配项。</p><button type="button" onClick={() => { setQuery(''); search.current?.focus(); }}>清除搜索</button></li>}</ul>
      </section>
      <section className="model-action-picker-card model-action-picker-stage" aria-label="模型静音试看">
        <div className="model-action-picker-row"><h3>{view === 'original' ? currentLabel : selectedLabel}</h3><div className="model-action-picker-buttons">
          <button type="button" onClick={restart}>重播</button>
          <button type="button" disabled={!ready} onClick={() => setPaused(value => !value)}>{paused ? '继续' : '暂停'}</button>
        </div></div>
        <div className="model-action-picker-buttons" aria-label="对照试看">{views.map(([key, label]) => <button type="button" key={key} aria-pressed={view === key} onClick={() => {
          if (view !== key) { setView(key); restart(); }
        }}>{label}</button>)}</div>
        <div className="model-action-picker-picture">
          <img src={poster.url} alt="静态替代图" hidden={ready}/>
          <canvas ref={canvas} role="img" aria-label={`${engine} 模型动作试看`} hidden={!ready} data-external-portrait={ready ? model.engine : undefined}/>
        </div>
        <small role="status">{stage.message || (!ready ? '正在准备模型，先显示静态替代图。'
          : view === 'isolated' ? motion && selection ? field === 'entry' ? '静音 · 只播放登场动作，保留所设外观。' : '静音 · 循环播放待机动作，保留所设外观。'
            : '静音 · 查看外观与模型的初始姿势。' : `静音 · ${view === 'original' ? '原搭配' : '候选搭配'}`)}</small>
      </section>
    </div>
    <footer className="model-action-picker-footer"><small>{view === 'original' ? '切回候选画面可继续采用。' : changed ? '采用后回到模型设置，可继续调整。' : '当前设定已使用此项。'}</small>
      <button type="button" className="studio-primary" disabled={!canAdopt} onClick={() => onAdopt(candidate)}>设为{fields[field]}</button>
    </footer>
  </WorkspaceDialog>;
}
