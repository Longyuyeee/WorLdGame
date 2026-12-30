import { useState } from 'react';
import type { CaseLocationConnections, CasePlace, CaseRecipe } from './interactive-case';
import { defaultLocationConnections, type InvestigationRouteRule } from './investigation-access';
import { InvestigationAccessDialog } from './InvestigationAccessDialog';
import { WorkspaceDialog } from './WorkspaceDialog';

export function CaseLocationConnectionsDialog({ place, recipe, onClose, onApply }: {
  place: CasePlace;
  recipe: CaseRecipe;
  onClose: () => void;
  onApply: (connections: CaseLocationConnections | undefined, rules: InvestigationRouteRule[]) => void;
}) {
  const places = recipe.places;
  const defaults = defaultLocationConnections(places, place);
  const [draft, setDraft] = useState(() => place.connections ?? defaults);
  const [rules, setRules] = useState(place.routeRules ?? []);
  const [destination, setDestination] = useState<string>();
  const other = places.filter(row => row.id !== place.id);
  const direct = other.filter(row => draft.direct.includes(row.id)).map(row => row.id);
  const routeRules = rules.filter(row => direct.includes(row.destination));
  const connections = draft.inOverview && direct.length === defaults.direct.length
    ? undefined : { inOverview: draft.inOverview, direct };
  const candidate: CasePlace = { ...place };
  if (connections) candidate.connections = connections;
  else delete candidate.connections;
  if (routeRules.length) candidate.routeRules = routeRules;
  else delete candidate.routeRules;

  return <WorkspaceDialog title="移动路线" location={place.name}
    className="testimony-chapter-dialog case-location-connections-dialog" onClose={onClose}
    footer={<footer className="testimony-footer">
      <button type="button" disabled={!connections && !rules.length} onClick={() => {
        setDraft(defaults);
        setRules([]);
      }}>恢复默认</button>
      <div className="case-actions">
        <button type="button" onClick={onClose}>取消</button>
        <button type="button" className="studio-primary"
          onClick={() => onApply(connections, routeRules)}>采用移动路线</button>
      </div>
    </footer>}>
    <div className="testimony-body">
      <section aria-labelledby="case-location-overview-heading">
        <h3 id="case-location-overview-heading">地点总览</h3>
        <label className="testimony-check">
          <input type="checkbox" checked={draft.inOverview}
            onChange={event => setDraft({ ...draft, inOverview: event.currentTarget.checked })} />
          在地点总览中列出「{place.name}」
        </label>
        <small>取消后，玩家可从连接到这里的地点进入。</small>
      </section>
      <section aria-labelledby="case-location-direct-heading">
        <h3 id="case-location-direct-heading">从这里可以直达</h3>
        {other.map(row => {
          const included = direct.includes(row.id);
          const localRule = routeRules.find(rule => rule.destination === row.id);
          return <div className="case-route-condition-row" key={row.id}>
            <label className="testimony-check">
              <input type="checkbox" checked={included} onChange={event => setDraft({
                ...draft,
                direct: event.currentTarget.checked ? [...direct, row.id] : direct.filter(id => id !== row.id),
              })} />
              <span>{row.name}{included && <small>{localRule ? ' · 专属路线条件' : row.access ? ' · 沿用地点条件' : ''}</small>}</span>
            </label>
            <button type="button" aria-haspopup="dialog" aria-label={row.name + '的路线条件'} disabled={!included}
              onClick={() => setDestination(row.id)}>{localRule ? '编辑路线条件' : '设置路线条件'}</button>
          </div>;
        })}
        <small>{direct.length ? '只有设置了专属条件的路线会改用自己的通行要求。' : '此处没有直达目的地，玩家仍可返回地点总览。'}</small>
      </section>
    </div>
    {destination && <InvestigationAccessDialog
      recipe={{ ...recipe, places: places.map(row => row.id === place.id ? candidate : row) }}
      target={{ kind: 'route', origin: place.id, id: destination }}
      onClose={() => setDestination(undefined)} onApply={rule => {
        const next = rules.filter(row => row.destination !== destination);
        if (rule) next.push({ destination, rule });
        setRules(next);
        setDestination(undefined);
      }} />}
  </WorkspaceDialog>;
}
