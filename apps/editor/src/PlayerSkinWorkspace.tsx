import { useRef, useState } from "react";
import {
  defaultWebPlayerSkin, defaultWebPlayerSkinImages, defaultWebPlayerSkinTemplate,
  webPlayerSkinPreset, WEB_PLAYER_SKIN_COLOR_LABELS,
  type CanonicalProject, type WebLayoutViewportSize, type WebPlayerAppearance, type WebPlayerSkin
} from '@world-studio/project-domain';
import type { AssetLibraryReader } from './asset-library-card';
import { PlayerSkinBundleTools, type CommitSkinImport } from './PlayerSkinBundleTools';
import { PlayerSkinConfigurationImport } from './PlayerSkinConfigurationImport';
import { PlayerSkinButtonSettings } from './PlayerSkinImageSettings';
import { ButtonNineSliceDialog } from './PlayerSkinTemplateSettings';
import { exportPlayerSkinPreset } from './player-skin-preset';
import type { SkinPreviewSurface } from './player-skin-preview';
import { StudioIcon, type StudioIconName } from './studio-icon';
import { WorkspaceDialog } from "./WorkspaceDialog";
import './styles/player-skin-workspace.css';

export type SkinTask = 'style' | 'colors' | 'buttons' | 'motion' | 'reuse';
const tasks: readonly { id: SkinTask; label: string; title: string; description: string; icon: StudioIconName }[] = [
  { id: 'style', label: '风格', title: '风格预设', description: '应用配色与动效，保留布局、素材和文字。', icon: 'sparkles' },
  { id: 'colors', label: '配色', title: '作品配色', description: '选择基础主题，或直接调整各部位颜色。', icon: 'appearance' },
  { id: 'buttons', label: '按钮', title: '按钮外观', description: '分别设置四种按钮状态的底图。', icon: 'assets' },
  { id: 'motion', label: '动效', title: '界面动效', description: '调整后切换预览，随时可以重播。', icon: 'director' },
  { id: 'reuse', label: '复用', title: '跨作品复用', description: '皮肤包携带图片和字体，可整套应用或逐页取用。', icon: 'import' }
];
const presets = [
  { id: 'midnight', name: '月夜剧场', description: '深色 · 柔光' },
  { id: 'letter', name: '纸上来信', description: '暖纸 · 墨迹' },
  { id: 'ocean', name: '海风书签', description: '青绿 · 上浮' }
] as const;

export function PlayerSkinWorkspace({ project, draft, task, onTaskChange, busy, dirty, configurationLoading, name, onNameChange, reader, initialViewport, onEdit, onMessage, onPreviewSurface, onBundleBlockingChange, onConfigurationLoadingChange, onOpenAssets, onImportSkin, validationError }: {
  project: CanonicalProject;
  draft: WebPlayerAppearance & { skin: WebPlayerSkin };
  task: SkinTask;
  onTaskChange(task: SkinTask): void;
  busy: boolean;
  dirty: boolean;
  configurationLoading: boolean;
  name: string;
  onNameChange(name: string): void;
  reader: AssetLibraryReader | null;
  initialViewport?: WebLayoutViewportSize | undefined;
  onEdit(next: WebPlayerAppearance): void;
  onMessage(message: string): void;
  onPreviewSurface(surface: SkinPreviewSurface): void;
  onBundleBlockingChange(blocked: boolean): void;
  onConfigurationLoadingChange(loading: boolean): void;
  onOpenAssets?: (() => void) | undefined;
  onImportSkin?: CommitSkinImport | undefined;
  validationError: string;
}) {
  const skin = draft.skin, current = tasks.find(item => item.id === task)!;
  const [configurationOpen, setConfigurationOpen] = useState(false);
  const [frameOpen, setFrameOpen] = useState(false);
  const frameEntry = useRef<HTMLButtonElement>(null);
  const configurationEntry = useRef<HTMLButtonElement>(null);
  const closeFrame = () => {
    setFrameOpen(false);
    requestAnimationFrame(() => frameEntry.current?.focus({ preventScroll: true }));
  };
  const closeConfiguration = () => {
    setConfigurationOpen(false);
    requestAnimationFrame(() => configurationEntry.current?.focus({ preventScroll: true }));
  };
  const template = skin.template ?? defaultWebPlayerSkinTemplate();
  const group = <K extends 'colors' | 'motion'>(key: K, patch: Partial<WebPlayerSkin[K]>) => onEdit({ ...draft, skin: { ...skin, [key]: { ...skin[key], ...patch } } });
  return <div className="skin-task-workspace">
    <nav className="skin-task-nav" aria-label="皮肤编辑任务">{tasks.map(item => <button type="button" key={item.id} aria-label={item.label} aria-pressed={task === item.id} aria-controls="skin-task-content" disabled={busy} data-skin-task={item.id} onClick={() => {
      onTaskChange(item.id); onMessage('');
      if (item.id === 'style' || item.id === 'reuse') onPreviewSurface('title');
      if (item.id === 'motion') onPreviewSurface('reading');
      if (item.id === 'buttons') onPreviewSurface('choice');
    }}><StudioIcon name={item.icon} /><span>{item.label}</span></button>)}</nav>
    <section className="skin-task-content" id="skin-task-content" aria-label={current.title}>
      <div className="skin-section-heading"><h4>{current.title}</h4><p>{current.description}</p></div>
      {task === 'style' && <div className="skin-style-cards">{presets.map(preset => {
        const value = webPlayerSkinPreset(preset.id);
        const selected = Object.entries(value.colors).every(([key, color]) => skin.colors[key as keyof typeof skin.colors] === color) && Object.entries(value.motion).every(([key, motion]) => skin.motion[key as keyof typeof skin.motion] === motion);
        return <button type="button" key={preset.id} aria-label={preset.name} aria-pressed={selected} onClick={() => {
          onEdit({ ...draft, theme: preset.id === 'midnight' ? 'midnight' : 'paper', accent: preset.id === 'ocean' ? 'teal' : preset.id === 'letter' ? 'rose' : 'violet', skin: { ...skin, colors: value.colors, motion: value.motion } });
          onMessage(`已将“${preset.name}”配色与动效放入草稿，确认预览后应用。`);
        }}>
          <span className="skin-style-sample" style={{ background: value.colors.background, color: value.colors.text }} aria-hidden="true"><span style={{ background: value.colors.panel, borderColor: value.colors.border }}>故事画面<span style={{ background: value.colors.accent, color: value.colors.buttonText }}>开始阅读</span></span></span>
          <strong>{preset.name}</strong><small>{preset.description}</small>
        </button>;
      })}</div>}
      {task === 'colors' && <>
        <div className="skin-tone-controls"><label>玩家主题<select aria-label="玩家主题" value={draft.theme} onChange={event => {
          const theme = event.target.value as typeof draft.theme;
          onEdit({ ...draft, theme, skin: { ...skin, colors: defaultWebPlayerSkin(theme, draft.accent).colors } });
        }}><option value="midnight">夜幕</option><option value="paper">暖纸</option></select></label>
          <label>玩家强调色<select aria-label="玩家强调色" value={draft.accent} onChange={event => {
            const accent = event.target.value as typeof draft.accent;
            onEdit({ ...draft, accent, skin: { ...skin, colors: { ...skin.colors, accent: defaultWebPlayerSkin(draft.theme, accent).colors.accent } } });
          }}><option value="violet">紫罗兰</option><option value="teal">青绿</option><option value="rose">玫瑰</option></select></label>
        </div>
        <div className="skin-colors">{Object.entries(WEB_PLAYER_SKIN_COLOR_LABELS).map(([key, label]) => <label key={key}>{label}<span><input type="color" aria-label={label} value={skin.colors[key as keyof typeof skin.colors]} onChange={event => group('colors', { [key]: event.target.value })} /><input type="text" aria-label={`${label}值`} maxLength={7} value={skin.colors[key as keyof typeof skin.colors]} onChange={event => group('colors', { [key]: event.target.value })} /></span></label>)}</div>
      </>}
      {task === 'buttons' && <>
        <PlayerSkinButtonSettings project={project} images={skin.images ?? defaultWebPlayerSkinImages()} onChange={images => onEdit({ ...draft, skin: { ...skin, images } })} onOpenAssets={onOpenAssets} textColor={skin.colors.buttonText} onTextColorChange={buttonText => group('colors', { buttonText })}
          frameEnabled={template.frames.buttons.enabled} onEditFrame={entry => { frameEntry.current = entry; setFrameOpen(true); }} />
        {frameOpen && <ButtonNineSliceDialog value={template.frames.buttons} onClose={closeFrame} onApply={buttons => {
          onEdit({ ...draft, skin: { ...skin, template: { ...template, frames: { ...template.frames, buttons } } } });
          closeFrame();
          onMessage('按钮九宫格已加入外观草稿。');
        }} />}
      </>}
      {task === 'motion' && <>
        <div className="skin-motion-grid">{([
          ['title', '标题入场', [['none', '无'], ['fade', '渐显'], ['rise', '轻盈上浮']]],
          ['dialogue', '对白框入场', [['none', '无'], ['fade', '渐显'], ['rise', '轻盈上浮']]],
          ['text', '文字呈现效果', [['none', '跟随逐字设置'], ['ink', '墨迹渐清']]],
          ['controls', '按钮反馈', [['none', '无'], ['lift', '轻抬'], ['glow', '柔光']]]
        ] as const).map(([field, label, options]) => <label key={field}>{label}<select aria-label={label} value={skin.motion[field]} onChange={event => {
          group('motion', { [field]: event.target.value }); onPreviewSurface(field === 'title' ? 'title' : field === 'controls' ? 'choice' : 'reading');
        }}>{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>)}</div>
        <label className="skin-range skin-motion-duration"><span>外观动效时长<span className="skin-range-value" aria-hidden="true">{skin.motion.duration} ms</span></span><input type="range" aria-label="外观动效时长" min={100} max={1600} step={50} value={skin.motion.duration} onChange={event => group('motion', { duration: Number(event.target.value) })} /></label>
        <small>减少动效设置优先生效。人物、镜头与场景演出请在“故事 → 演出”中编辑。</small>
      </>}
      {task === 'reuse' && <>
        <div className="skin-reuse-entry">
          <label>皮肤名称<input aria-label="皮肤名称" maxLength={80} value={name} disabled={busy} onChange={event => onNameChange(event.target.value)} /></label>
          <button ref={configurationEntry} type="button" className="skin-panel-command" disabled={busy} aria-haspopup="dialog" onClick={() => setConfigurationOpen(true)}>仅交换配置文件</button>
        </div>
        <PlayerSkinBundleTools compact project={project} appearance={draft} name={name} reader={reader} initialViewport={initialViewport} importBlocked={dirty || configurationLoading} exportBlocked={configurationLoading} onCommit={onImportSkin} onBlockingChange={onBundleBlockingChange} />
        {configurationOpen && <WorkspaceDialog title="交换皮肤配置文件" blocked={configurationLoading} onClose={closeConfiguration}>
          <div className="skin-configuration-dialog">
          <p>配置只包含样式与素材对应关系，图片和字体文件需另行导入。相同文件会自动对应。</p>
          <button type="button" disabled={!!validationError || busy} onClick={() => {
            const blob = new Blob([exportPlayerSkinPreset(project, draft, name)], { type: 'application/json' }), url = URL.createObjectURL(blob), anchor = document.createElement('a');
            anchor.href = url; anchor.download = `${name.replace(/[<>:"/\\|?*]/gu, '-').trim() || '我的游戏皮肤'}.worldskin.json`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
            onMessage('皮肤配置已导出；图片和字体文件需另行导入。');
          }}>导出皮肤配置</button>
          <PlayerSkinConfigurationImport project={project} appearance={draft} blocked={busy && !configurationLoading} onBusy={onConfigurationLoadingChange} onMessage={onMessage} onImported={imported => {
            onEdit(imported.appearance); onNameChange(imported.name);
            onMessage(imported.missing.length ? `缺少素材：${imported.missing.join('、')}。请在标题、阅读或字体页重新选择，再应用。` : '皮肤已载入草稿，可预览后应用。作品标题和简介保留。');
          }} />
          </div>
        </WorkspaceDialog>}
      </>}
    </section>
  </div>;
}
