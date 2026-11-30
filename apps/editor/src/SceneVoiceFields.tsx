import { useRef, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import type { StoryScene } from '@world-studio/story-core';
import type { AssetLibraryReader } from './asset-library-card';
import { SceneVoiceMarkerDialog } from './SceneVoiceMarkerDialog';
import { sceneVoiceSuccessors, type SceneVoiceClip } from './scene-voice-edit';
import type { SceneTimelineBlock } from './scene-timeline-arrangement';

interface Props {
  readonly scene: StoryScene;
  readonly clip: SceneVoiceClip;
  readonly blocks: readonly SceneTimelineBlock[];
  readonly assets: readonly {id: string; name: string}[];
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader | null;
  readonly onChange: (clip: SceneVoiceClip) => void;
  readonly onRemove: () => void;
}

export function SceneVoiceFields({scene,clip,blocks,assets,project,reader,onChange,onRemove}: Props) {
  const [editingMarkers, setEditingMarkers] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeMarkers = () => {
    setEditingMarkers(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const starts = blocks.filter((block,index) => {
    const next = blocks[index+1];
    return next && scene.statements.slice(block.index+1,next.index).every(row => row.kind==='wait'||row.kind==='direction');
  });
  const indices = new Map(blocks.map((block,index) => [block.line.id,index]));
  const ends = sceneVoiceSuccessors(scene, clip.from);
  const fromNumber = blocks.findIndex(block => block.line.id === clip.from) + 1;
  const throughNumber = blocks.findIndex(block => block.line.id === clip.through) + 1;
  const available = fromNumber > 0 && ends.some(line => line.id === clip.through);
  const range = available ? blocks.slice(fromNumber - 1, throughNumber) : [];
  const title = (block: SceneTimelineBlock) => `第 ${(indices.get(block.line.id)??0)+1} 句 · ${block.line.text.slice(0,42)}`;
  return <>
    <h3>跨句配音</h3>
    <div className="scene-voice-summary">
      <b aria-hidden="true">♪</b>
      <div><strong>{assets.find(asset => asset.id === clip.asset)?.name ?? '选择音频素材'}</strong>
        <small>{available ? `第 ${fromNumber}–${throughNumber} 句 · ${clip.markers.length} 个词标记` : '原有台词范围已变化，请重新选择。'}</small>
      </div>
    </div>
      <label>配音素材<select aria-label="配音素材" value={clip.asset} onChange={event=>onChange({...clip,asset:event.target.value})}>
        {!assets.some(asset=>asset.id===clip.asset)&&<option value={clip.asset}>{clip.asset?'素材已缺失':'选择已导入的音频'}</option>}
        {assets.map(asset=><option value={asset.id} key={asset.id}>{asset.name}</option>)}
      </select></label>
      <div className="scene-voice-range">
        <label>从第几句开始<select aria-label="从第几句开始" value={clip.from} onChange={event=>{
          const from=event.target.value;
          const choices=sceneVoiceSuccessors(scene,from);
          onChange({...clip,from,through:choices.find(line=>line.id===clip.through)?.id??choices[0]?.id??''});
        }}>
          {!starts.some(block=>block.line.id===clip.from)&&<option value={clip.from}>重新选择</option>}
          {starts.map(block=><option value={block.line.id} key={block.line.id}>{title(block)}</option>)}
        </select></label>
        <label>播到第几句<select aria-label="播到第几句" value={clip.through} onChange={event=>onChange({...clip,through:event.target.value})}>
          {!ends.some(line=>line.id===clip.through)&&<option value={clip.through}>重新选择</option>}
          {ends.map(line=>{
            const block=blocks[indices.get(line.id)!]!;
            return <option value={line.id} key={line.id}>{title(block)}</option>;
          })}
        </select></label>
      </div>
      <label>音量（%）<input type="number" min="0" max="100" value={Number.isFinite(clip.volume)?clip.volume:''}
        onChange={event=>onChange({...clip,volume:event.currentTarget.valueAsNumber})}/></label>
      <small>换句时继续播放。离开末句时停止，片段内优先使用这段配音。</small>
      {assets.length===0&&<small role="status">请先在素材页导入音频，再返回这里选择。</small>}
      <div className="scene-timeline-tools">
        <button type="button" ref={trigger} aria-haspopup="dialog" disabled={!available} onClick={() => setEditingMarkers(true)}>编辑词标记</button>
        <button type="button" onClick={onRemove}>移除配音片段</button>
      </div>
      {editingMarkers && <SceneVoiceMarkerDialog project={project} reader={reader} assetId={clip.asset} assets={assets}
        lines={range.map(block => ({ id: block.line.id, text: block.line.text, number: indices.get(block.line.id)! + 1 }))}
        initial={clip.markers} onApply={markers => { onChange({ ...clip, markers }); closeMarkers(); }} onClose={closeMarkers}/>}
  </>;
}
