import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { MAX_INVESTIGATION_PANORAMA_WIDTH, MIN_INVESTIGATION_AREA_PERCENT, MIN_INVESTIGATION_PANORAMA_WIDTH, investigationPanoramaAspect,
  readInvestigationPanorama, readInvestigationPoint, type CanonicalProject, type InvestigationPanorama, type JsonObject } from '@world-studio/project-domain';
import type { BlobDigest } from '@world-studio/project-persistence';
import { IndexedDbAssetRepository } from './indexeddb-asset-repository';
import { WorkspaceDialog } from './WorkspaceDialog';
import { ReadingEffectNumberField } from './ReadingTextFields';
import { caseImageId, caseImages, caseKey, type CaseClue, type CaseInvestigationPoint, type CaseInvestigationView, type CasePlace } from './interactive-case';

type PointField = 'findPoint' | 'updatePoint';
interface Action {
  id: string;
  clueId: string;
  field: PointField;
  label: string;
  point?: CaseInvestigationPoint | undefined;
}
export function investigationActions(placeId: string, clues: CaseClue[]) {
  const actions: Action[] = [];
  for (const c of clues) {
    if (c.place === placeId)
      actions.push({
        id: 'find_' + c.id,
        clueId: c.id,
        field: 'findPoint',
        label: c.inspect + ' · ' + c.name,
        point: c.findPoint,
      });
    if (c.updatePlace === placeId)
      actions.push({
        id: 'update_' + c.id,
        clueId: c.id,
        field: 'updatePoint',
        label: c.updateInspect + ' · ' + c.name,
        point: c.updatePoint,
      });
  }
  return actions;
}
const percent = (n: number) => Math.round(Math.max(0, Math.min(100, n)) * 10) / 10;

export function InvestigationPointDialog({
  project,
  place,
  clues,
  hints,
  multiView,
  onApply,
  rewardFor,
  onClose,
}: {
  project: CanonicalProject;
  place: CasePlace;
  clues: CaseClue[];
  hints: Readonly<Record<string, string>>;
  multiView: boolean;
  onApply: (changes: Action[], views: CaseInvestigationView[], panorama?: InvestigationPanorama) => void;
  rewardFor: (actionId: string) => (() => void) | undefined;
  onClose: () => void;
}) {
  const [actions, setActions] = useState(() => investigationActions(place.id, clues));
  const [views, setViews] = useState(place.investigationViews ?? []);
  const [mainPanorama, setMainPanorama] = useState(place.investigationPanorama);
  const [viewId, setViewId] = useState('');
  const [selected, setSelected] = useState(actions[0]?.id ?? '');
  const [board, setBoard] = useState<{ image: string; url: string; notice?: string }>();
  const view = views.find(row => row.id === viewId);
  const panorama = view ? view.panorama : mainPanorama;
  const previewPanorama = readInvestigationPanorama(panorama);
  const image = view ? view.image : place.image;
  const label = view?.label.trim() || (view ? '未命名视角' : place.name);
  const source = project.assets.assets.find((a) => caseImageId(a) === image)?.source as
    | JsonObject
    | undefined;
  const gesture = useRef<{ id: string; pointer: number; before?: CaseInvestigationPoint | undefined } | null>(null);
  useEffect(() => {
    setBoard(undefined);
    let active = true,
      href = '';
    const { digest, mimeType } = source ?? {};
    if (typeof digest !== 'string' || typeof mimeType !== 'string') {
      return;
    }
    const repository = new IndexedDbAssetRepository(indexedDB, project.manifest.projectId);
    void (async () => {
      try {
        const bytes = await repository.read(digest as BlobDigest);
        if (!active) return;
        if (!bytes) throw Error('图片缺失，请在素材库重新绑定。');
        href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
        setBoard({ image, url: href });
      } catch {
        if (active) setBoard({ image, url: '', notice: '现场图片读取失败，可用坐标调整调查点。' });
      } finally {
        await repository.close().catch(() => {});
      }
    })();
    return () => {
      active = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [project.manifest.projectId, image, source?.digest, source?.mimeType]);
  const action = actions.find((a) => a.id === selected);
  const point = (action?.point?.viewId ?? '') === viewId ? action?.point : undefined;
  const area = point?.area;
  const onView = (row: Action) => (row.point?.viewId ?? '') === viewId;
  const invalidViews = views.some(row => !row.label.trim() || row.label.trim() === '主视角' || row.label.length > 48 ||
    /[\r\n\u0000]/u.test(row.label)) || new Set(views.map(row => row.label.trim())).size !== views.length;
  const invalidPanorama = [mainPanorama, ...views.map(row => row.panorama)].some(row =>
    row !== undefined && !readInvestigationPanorama(row));
  const invalidArea = actions.some(row => row.point?.area && !readInvestigationPoint(row.point));
  const editRewards = action && rewardFor(action.id);
  const visibleBoard = board?.image === image ? board : undefined;
  const put = (id: string, point: CaseInvestigationPoint | undefined) =>
    setActions((rows) => rows.map((a) => (a.id === id ? { ...a, point } : a)));
  const placePoint = (x: number, y: number, previous?: CaseInvestigationPoint): CaseInvestigationPoint =>
    ({ x, y, ...(viewId ? { viewId } : {}), ...(previous?.area ? { area: previous.area } : {}) });
  const patchView = (patch: Pick<Partial<CaseInvestigationView>, 'label' | 'image'>) =>
    setViews(rows => rows.map(row => row.id === viewId ? { ...row, ...patch } : row));
  function setPanorama(value: InvestigationPanorama | undefined) {
    if (!view) {
      setMainPanorama(value);
      return;
    }
    setViews(rows => rows.map(row => {
      if (row.id !== view.id) return row;
      const { panorama: _previous, ...rest } = row;
      return value ? { ...rest, panorama: value } : rest;
    }));
  }
  const visibleWidth = previewPanorama ? 10000 / previewPanorama.widthPercent : 100;
  function locate(e: PointerEvent<HTMLDivElement>, id: string) {
    const b = e.currentTarget.getBoundingClientRect();
    if (!b.width || !b.height) return;
    const x = percent(((e.clientX - b.left) * 100) / b.width);
    const y = percent(((e.clientY - b.top) * 100) / b.height);
    setActions(rows => rows.map(row => row.id === id ? { ...row, point: placePoint(x, y, row.point) } : row));
  }
  return (
    <WorkspaceDialog
      title="布置现场调查点"
      location={place.name}
      className="testimony-chapter-dialog case-story-dialog case-point-dialog"
      onClose={onClose}
    >
      <div className="testimony-body">
        <div className="testimony-row">
          <label>调查视角
            <select aria-label="调查视角" value={viewId} onChange={event => setViewId(event.currentTarget.value)}>
              <option value="">主视角</option>
              {views.map(row => <option key={row.id} value={row.id}>{row.label.trim() || '未命名视角'}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => {
            const id = caseKey();
            let index = views.length + 2;
            while (views.some(row => row.label === '视角 ' + index)) index++;
            setViews([...views, { id, label: '视角 ' + index, image: '' }]);
            setViewId(id);
          }}>添加视角</button>
        </div>
        {!multiView && <small>新增视角在「玩法外观与提示 → 调查入口展示 → 弹窗调查」中可切换。其他模式可从文字列表触发这些动作。</small>}
        {view && <section>
          <div className="case-link-pair">
            <label>视角名称
              <input aria-label="视角名称" value={view.label} maxLength={48} onChange={event => patchView({ label: event.currentTarget.value })} />
            </label>
            <label>视角图片
              <select aria-label="视角图片" value={view.image} onChange={event => patchView({ image: event.currentTarget.value })}>
                <option value="">选择图片</option>
                {caseImages(project).map(asset =>
                  <option key={caseImageId(asset)} value={caseImageId(asset)}>{String(asset.displayName || asset.name || caseImageId(asset))}</option>)}
              </select>
            </label>
          </div>
          {!view.image && hints['view/' + place.id + '/' + view.id] &&
            <small>来源作品使用了「{hints['view/' + place.id + '/' + view.id]}」，可在本作品重新选择。</small>}
          <div className="case-actions">
            <button type="button" disabled={actions.some(row => row.point?.viewId === view.id)}
              onClick={() => { setViews(rows => rows.filter(row => row.id !== viewId)); setViewId(''); }}>移除视角</button>
            {actions.some(row => row.point?.viewId === view.id) && <small>请先移动或移除该视角的调查点。</small>}
          </div>
        </section>}
        <section>
          <label className="testimony-check">
            <input type="checkbox" checked={!!panorama}
              onChange={event => setPanorama(event.currentTarget.checked ? { widthPercent: 160, startPercent: 0 } : undefined)} />
            允许横向观察
          </label>
          {panorama && <>
            <div className="case-link-pair">
              <ReadingEffectNumberField label="全景宽度（%）" value={panorama.widthPercent}
                min={MIN_INVESTIGATION_PANORAMA_WIDTH} max={MAX_INVESTIGATION_PANORAMA_WIDTH}
                onChange={widthPercent => setPanorama({ ...panorama, widthPercent: Math.round(widthPercent) })} />
              <ReadingEffectNumberField label="起始视野（%）" value={panorama.startPercent} min={0} max={100}
                onChange={startPercent => setPanorama({ ...panorama, startPercent: Math.round(startPercent) })} />
            </div>
            <small>{multiView ? '黄色框标出打开时看到的范围。调查点坐标基于整张全景。'
              : '横向观察在弹窗调查中启用。其他模式可用文字触发全景调查点。'}</small>
          </>}
        </section>
        <label>
          调查动作
          <select aria-label="调查动作" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {actions.map((a, i) => (
              <option key={a.id} value={a.id}>
                {i + 1} · {a.label}
              </option>
            ))}
          </select>
        </label>
        <div
          className="case-point-board"
          aria-label="现场调查图"
          style={previewPanorama ? { aspectRatio: investigationPanoramaAspect(previewPanorama) } : undefined}
          onPointerDown={(e) => {
            if (!action || e.button !== 0 || !e.isPrimary) return;
            const id = (e.target as HTMLElement).closest<HTMLElement>('[data-marker]')?.dataset.marker || selected;
            setSelected(id);
            gesture.current = { id, pointer: e.pointerId, before: actions.find((a) => a.id === id)?.point };
            e.currentTarget.setPointerCapture(e.pointerId);
            locate(e, id);
          }}
          onPointerMove={(e) => {
            if (gesture.current?.pointer === e.pointerId) locate(e, gesture.current.id);
          }}
          onPointerUp={(e) => {
            if (gesture.current?.pointer === e.pointerId) {
              locate(e, gesture.current.id);
              gesture.current = null;
            }
          }}
          onLostPointerCapture={() => {
            if (gesture.current) {
              put(gesture.current.id, gesture.current.before);
              gesture.current = null;
            }
          }}
        >
          {visibleBoard?.url && (
            <img
              alt={label}
              src={visibleBoard.url}
              draggable={false}
              onError={() => {
                setBoard({ image, url: '', notice: '图片无法显示，可用坐标调整调查点。' });
              }}
            />
          )}
          {previewPanorama && <div className="case-point-start-viewport" aria-hidden="true" style={{
            left: (100 - visibleWidth) * previewPanorama.startPercent / 100 + '%', width: visibleWidth + '%',
          }} />}
          {actions.map((row) => {
            if (!onView(row)) return null;
            const positioned = readInvestigationPoint(row.point);
            if (!positioned?.area) return null;
            return <div key={row.id} data-region={row.id} data-selected={row.id === selected} aria-hidden="true"
              style={{
                left: positioned.x + '%',
                top: positioned.y + '%',
                width: positioned.area.width + '%',
                height: positioned.area.height + '%',
              }} />;
          })}
          {actions.map(
            (a, i) =>
              a.point && onView(a) && (
                <span
                  key={a.id}
                  data-marker={a.id}
                  data-current={a.id === selected}
                  title={a.label}
                  style={{ left: a.point.x + '%', top: a.point.y + '%' }}
                >
                  {i + 1}
                </span>
              ),
          )}
        </div>
        <small>{visibleBoard?.notice || (!image ? '为当前视角选择图片后可对照图片布点。' : '点击图片放置当前调查点，拖动编号可调整位置。')}</small>
        {action?.point && !point && <small>此动作已布置在其他视角。在这里放置会将它移到当前视角。</small>}
        {action && point ? (
          <>
            <div className="case-link-pair">
              {(['x', 'y'] as const).map((k) => (
                <label key={k}>
                  {k === 'x' ? '横向位置（%）' : '纵向位置（%）'}
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={point[k]}
                    onChange={(e) => {
                      if (Number.isFinite(e.target.valueAsNumber))
                        put(action.id, { ...point, [k]: percent(e.target.valueAsNumber) });
                    }}
                  />
                </label>
              ))}
            </div>
            <label>命中形状
              <select aria-label="命中形状" value={point.area ? 'area' : 'point'} onChange={event => {
                const { area: _area, ...position } = point;
                put(action.id, event.currentTarget.value === 'area' ? { ...position, area: { width: 20, height: 20 } } : position);
              }}>
                <option value="point">圆形标记</option>
                <option value="area">矩形范围</option>
              </select>
            </label>
            {area && <div className="case-link-pair">
              {(['width', 'height'] as const).map(axis => <ReadingEffectNumberField key={axis}
                label={axis === 'width' ? '范围宽度（%）' : '范围高度（%）'} value={area[axis]}
                min={MIN_INVESTIGATION_AREA_PERCENT} max={100} step={0.1}
                onChange={value => put(action.id, { ...point, area: { ...area, [axis]: value } })} />)}
            </div>}
            {area && <small>矩形以编号为中心，拖动编号可移动整个范围。</small>}
          </>
        ) : (
          <button type="button" disabled={!action} onClick={() => action && put(action.id, placePoint(50, 50, action.point))}>
            在中央放置
          </button>
        )}
        {invalidArea && <p role="alert">请将各调查动作的范围宽高设在 {MIN_INVESTIGATION_AREA_PERCENT}% 到 100% 之间。</p>}
        {invalidViews && <p role="alert">请为每个调查视角填写不同的名称。</p>}
        {invalidPanorama && <p role="alert">请检查各视角的全景宽度和起始位置。宽度须为 {MIN_INVESTIGATION_PANORAMA_WIDTH}% 到 {MAX_INVESTIGATION_PANORAMA_WIDTH}%，起始视野须为 0% 到 100%。</p>}
      </div>
      <footer className="testimony-footer">
        <button type="button" aria-haspopup="dialog" disabled={!editRewards} title={editRewards ? undefined : "请先应用玩法以建立这个调查动作"} onClick={editRewards}>给予共享道具</button>
        <button disabled={!action?.point} onClick={() => action && put(action.id, undefined)}>
          移除当前点
        </button>
        <button className="studio-primary" disabled={invalidArea || invalidViews || invalidPanorama}
          onClick={() => onApply(actions, views.map(row => ({ ...row, label: row.label.trim() })), mainPanorama)}>
          采用调查点
        </button>
      </footer>
    </WorkspaceDialog>
  );
}
