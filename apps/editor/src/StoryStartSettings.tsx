import { useState } from "react";
import {
  WEB_STORY_START_DESCRIPTION_LIMIT, WEB_STORY_START_LIMIT, WEB_STORY_START_TITLE_LIMIT,
  webPlayerCoverAssets, type CanonicalProject, type WebStoryStart,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/story-start-settings.css";

export function StoryStartSettings({ project, entries, posters = false, direct = false, directory = false, onChange }: {
  project: CanonicalProject;
  entries: readonly WebStoryStart[];
  posters?: boolean;
  direct?: boolean;
  directory?: boolean;
  onChange: (entries: readonly WebStoryStart[], direct: boolean, directory: boolean) => void;
}) {
  const [draft, setDraft] = useState<readonly WebStoryStart[] | null>(null);
  const [startFirst, setStartFirst] = useState(direct);
  const [useDirectory, setUseDirectory] = useState(directory);
  const showImages = posters || useDirectory;
  function update(index: number, patch: Partial<Pick<WebStoryStart, "sceneId" | "title" | "description">>) {
    setDraft(current => current?.map((row, position) => position === index ? { ...row, ...patch } : row) ?? null);
  }
  function move(index: number, direction: -1 | 1) {
    if (!draft) return;
    const next = [...draft];
    [next[index], next[index + direction]] = [next[index + direction]!, next[index]!];
    setDraft(next);
  }
  const unused = project.scenes.find(scene => !draft?.some(row => row.sceneId === scene.id));
  const images = draft && showImages ? webPlayerCoverAssets(project) : [];
  function setImage(index: number, key: "coverAssetId" | "figureAssetId", id: string) {
    setDraft(current => current?.map((row, i) => {
      if (i !== index) return row;
      const { [key]: previous, ...rest } = row;
      return id ? {...rest, [key]:id} : rest;
    }) ?? null);
  }
  return <>
    <button type="button" className="skin-panel-command" aria-haspopup="dialog" onClick={() => {setStartFirst(direct); setUseDirectory(directory); setDraft(entries);}}>
      设置开始位置{entries.length ? ` · ${entries.length} 项` : ""}
    </button>
    {draft && <WorkspaceDialog title="设置开始位置" className="story-start-settings" onClose={() => setDraft(null)}
      footer={<footer>
        <button type="button" onClick={() => setDraft(null)}>取消</button>
        <button type="button" className="studio-primary" disabled={draft.some(row => !row.title.trim())}
          onClick={() => { onChange(draft.map(row => ({ ...row, title: row.title.trim(), description: row.description.trim() })), startFirst, useDirectory); setDraft(null); }}>
          应用开始位置
        </button>
      </footer>}>
      <label>点击「开始新游戏」时<select aria-label="新游戏开始方式" value={startFirst ? "first" : "choose"} onChange={event => setStartFirst(event.target.value === "first")}>
        <option value="choose">先选择章节</option><option value="first">直接进入第一段</option>
      </select></label>
      <label>章节版式<select aria-label="章节版式" value={useDirectory ? "directory" : "theme"} onChange={event => setUseDirectory(event.target.value === "directory")}>
        <option value="theme">跟随主题 · {posters ? "海报轮播" : "段落列表"}</option><option value="directory">图文目录 · 左侧选章，右侧预览</option>
      </select></label>
      {startFirst && draft.length > 1 && <p>标题菜单会单独显示「选择章节」，供玩家从其他段落开始。</p>}
      {draft.map((row, index) => <fieldset key={row.sceneId}>
        <legend>段落 {index + 1}</legend>
        <label>开始场景<select aria-label="开始场景" value={row.sceneId}
          onChange={event => update(index, { sceneId: event.currentTarget.value })}>
          {project.scenes.filter(scene => scene.id === row.sceneId || !draft.some(other => other.sceneId === scene.id))
            .map(scene => <option key={scene.id} value={scene.id}>{scene.title}</option>)}
        </select></label>
        <label>段落名称<input aria-label="段落名称" maxLength={WEB_STORY_START_TITLE_LIMIT} value={row.title}
          onChange={event => update(index, { title: event.currentTarget.value })} /></label>
        <label>简介<textarea aria-label="简介" maxLength={WEB_STORY_START_DESCRIPTION_LIMIT} rows={2} value={row.description}
          onChange={event => update(index, { description: event.currentTarget.value })} /></label>
        {showImages && (["coverAssetId","figureAssetId"] as const).map(key => {
          const foreground = key === "figureAssetId", label = foreground ? "前景图" : "封面";
          return <label key={key}>章节{label}<select aria-label={`第 ${index+1} 章${label}`} value={row[key] ?? ""} onChange={event => setImage(index, key, event.currentTarget.value)}>
            <option value="">{foreground ? "无前景图" : "沿用作品封面"}</option>{images.map(image => <option key={String(image.assetId ?? image.id)} value={String(image.assetId ?? image.id)}>{String(image.displayName ?? image.assetId)}</option>)}</select></label>;
        })}
        <div className="story-start-settings__actions">
          <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>上移</button>
          <button type="button" disabled={index === draft.length - 1} onClick={() => move(index, 1)}>下移</button>
          <button type="button" onClick={() => setDraft(draft.filter(item => item.sceneId !== row.sceneId))}>移除</button>
        </div>
      </fieldset>)}
      <button type="button" disabled={!unused || draft.length >= WEB_STORY_START_LIMIT}
        onClick={() => {
          if (unused) setDraft([...draft, { sceneId: unused.id, title: unused.title.slice(0, WEB_STORY_START_TITLE_LIMIT), description: "" }]);
        }}>添加开始位置</button>
    </WorkspaceDialog>}
  </>;
}
