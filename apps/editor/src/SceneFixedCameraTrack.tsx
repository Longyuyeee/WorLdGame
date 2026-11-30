import type { PerformanceCue } from './performance-arrangement';

export function SceneFixedCameraTrack({cameras,selected,onSelect,onAdd,lastAt}: {
  readonly cameras: readonly PerformanceCue[];
  readonly selected: string;
  readonly onSelect: (id: string) => void;
  readonly onAdd: () => void;
  readonly lastAt: number | null;
}) {
  const ordered = [...cameras].sort((a,b) => a.at-b.at);
  const max = ordered.at(-1)?.at ?? 0;
  const step = Math.max(1, Math.ceil(max / 5_000));
  const seconds = (ms: number) => (ms/1000).toFixed(3);
  return <section className="scene-fixed-track" aria-label="固定镜头轨道">
    <div><h3>场景固定时点</h3><small>从进入场景开始计时，读到哪句台词都按同一时间执行。</small></div>
    {ordered.length>0?<div className="scene-fixed-board">
      <div className="scene-fixed-scale" aria-hidden="true"><strong>秒</strong>
        <div>{Array.from({length:6},(_,index)=><span key={index}>{index*step}</span>)}</div>
      </div>
      <div className="scene-fixed-rail" aria-hidden="true"><strong>镜头</strong><div>
        {ordered.map(cue=><span key={cue.id} className="scene-fixed-dot" data-selected={selected===cue.id||undefined}
          style={{left:`${Math.min(100,cue.at/(step*50))}%`}}/>)}
      </div></div>
      <div className="scene-fixed-cues">
        {ordered.map(cue=><button type="button" key={cue.id} className="scene-fixed-cue" aria-pressed={selected===cue.id}
          onClick={()=>onSelect(cue.id)}><strong>{seconds(cue.at)} 秒</strong>
          <span>{cue.parameters.action==='reset'?'恢复镜头':'移动／缩放'}</span>
          {lastAt===cue.at&&<small>已触发</small>}
        </button>)}
      </div>
    </div>:<p className="scene-fixed-empty">添加一个镜头并指定它在本场第几秒触发。</p>}
    <div><button type="button" onClick={onAdd}>＋ 添加固定镜头</button></div>
  </section>;
}
