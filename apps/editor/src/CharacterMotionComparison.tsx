import { useRef, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import type { CharacterPlaybackStatus } from '@world-studio/player-shell/layout';
import type { AssetLibraryReader } from './asset-library-card';
import { PlayerSkinPreview } from './player-skin-preview';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/character-motion-comparison.css';

const versions = { original: '原演出', draft: '当前草稿' } as const;
type Version = keyof typeof versions;
const fields = { action: '动作', duration: '单次时长', repeat: '重复次数', scope: '范围', portrait: '立绘' } as const;
export type CharacterMotionSummary = Record<keyof typeof fields, string>;
export interface CharacterMotionSnapshot {
  readonly project: CanonicalProject;
  readonly summary: CharacterMotionSummary;
}

export function CharacterMotionComparison({ location, reader, original, draft, onClose }: {
  readonly location: string;
  readonly reader: AssetLibraryReader | null;
  readonly original: CharacterMotionSnapshot;
  readonly draft: CharacterMotionSnapshot;
  readonly onClose: () => void;
}) {
  const [selection, setSelection] = useState<{ version: Version; seek: number }>({ version: 'draft', seek: 0 });
  const [pane, setPane] = useState<'details' | 'stage'>('stage');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const sample = useRef<{ status: CharacterPlaybackStatus; initialSerial: number } | null>(null);
  const source = selection.version === 'original' ? original : draft;

  function choose(version: Version) {
    if (version === selection.version) return;
    const latest = sample.current;
    // Keep the requested position when visiting a shorter version without adjusting its transport.
    const clamped = latest && latest.initialSerial === latest.status.serial && latest.status.duration < selection.seek;
    const seek = clamped ? selection.seek : latest?.status.time ?? selection.seek;
    sample.current = null;
    setSelection({ version, seek });
  }

  return <WorkspaceDialog title="人物动作对照" location={location} className="motion-comparison-dialog" closeLabel="返回效果编辑" onClose={onClose}>
    <nav className="motion-comparison-mobile" aria-label="动作对照面板">
      <button type="button" aria-pressed={pane === 'details'} onClick={() => setPane('details')}>参数对照</button>
      <button type="button" aria-pressed={pane === 'stage'} onClick={() => setPane('stage')}>舞台</button>
    </nav>
    <div className="motion-comparison-body" data-pane={pane}>
      <section className="motion-comparison-details" aria-label="动作参数对照">
        <h3>参数对照</h3>
        <table><thead><tr><th scope="col">设置</th><th scope="col">原演出</th><th scope="col">当前草稿</th></tr></thead>
          <tbody>{(Object.keys(fields) as (keyof typeof fields)[]).map(field => <tr key={field} data-changed={original.summary[field] !== draft.summary[field] || undefined}>
            <th scope="row">{fields[field]}</th><td>{original.summary[field]}</td><td>{draft.summary[field]}</td>
          </tr>)}</tbody>
        </table>
      </section>
      <section className="motion-comparison-stage" aria-label="静音舞台">
        <div className="motion-comparison-heading"><h3>静音舞台</h3><div role="group" aria-label="比较动作版本">
          {(Object.keys(versions) as Version[]).map(version => <button type="button" key={version} aria-pressed={selection.version === version} onClick={() => choose(version)}>{versions[version]}</button>)}
        </div></div>
        <PlayerSkinPreview key={selection.version} project={source.project} reader={reader} storyPreview={source.project}
          surface="reading" setSurface={() => undefined} previewDevice={device} onPreviewDevice={setDevice}
          storyPreviewLabel={versions[selection.version]} fixedSurface fitHeight readOnlyStage hideObjectPicker hideStateExperiment respectReadingLineOverrides
          characterPlayback={{ key: selection.version, label: versions[selection.version], seek: selection.seek, compact: true,
            onStatus: status => {
              if (status.ready) sample.current = { status, initialSerial: sample.current?.initialSerial ?? status.serial };
            } }}/>
      </section>
    </div>
    <footer className="motion-comparison-footer"><small>切换版本时暂停在当前时点。较短的动作停在末帧。</small></footer>
  </WorkspaceDialog>;
}
