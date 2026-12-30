import type { CaseLocationConnections, CasePlace, CaseRecipe } from './interactive-case';

export interface InvestigationRule {
  match: 'all' | 'any';
  requires: { clue: string; state: 'found' | 'verified' }[];
  locked: 'explain' | 'hide';
  hint: string;
}
type BasicAccessTarget = { kind: 'place' | 'find' | 'update' | 'talk'; id: string };
type RouteAccessTarget = { kind: 'route'; origin: string; id: string };
export type AccessTarget = BasicAccessTarget | RouteAccessTarget;

export interface InvestigationRouteRule {
  destination: string;
  rule: InvestigationRule;
}

export function readInvestigationRule(value: unknown): InvestigationRule {
  if (
    !value ||
    typeof value !== 'object' ||
    !('match' in value) ||
    (value.match !== 'all' && value.match !== 'any') ||
    !('locked' in value) ||
    (value.locked !== 'explain' && value.locked !== 'hide') ||
    !('hint' in value) ||
    typeof value.hint !== 'string' ||
    !('requires' in value) ||
    !Array.isArray(value.requires) ||
    !value.requires.length
  )
    throw Error('调查解锁规则格式有误。');
  const requires = value.requires.map((item: unknown) => {
    if (
      !item ||
      typeof item !== 'object' ||
      !('clue' in item) ||
      typeof item.clue !== 'string' ||
      !('state' in item) ||
      (item.state !== 'found' && item.state !== 'verified')
    )
      throw Error('调查条件缺少线索或取得状态。');
    return { clue: item.clue, state: item.state } as InvestigationRule['requires'][number];
  });
  return { match: value.match, requires, locked: value.locked, hint: value.hint };
}

type AccessSubject = AccessTarget & { label: string; rule: InvestigationRule | undefined };

export function locationRouteRule(origin: CasePlace, destination: string) {
  return origin.routeRules?.find(row => row.destination === destination)?.rule;
}

export function investigationRouteTarget(recipe: CaseRecipe, target: RouteAccessTarget): AccessSubject {
  const origin = recipe.places.find(place => place.id === target.origin)!;
  const destination = recipe.places.find(place => place.id === target.id);
  return {
    ...target,
    label: '「' + origin.name + '」→「' + (destination?.name ?? target.id) + '」',
    rule: locationRouteRule(origin, target.id),
  };
}

export function investigationTargets(r: CaseRecipe): AccessSubject[] {
  return [
    ...r.places.map((p) => ({
      kind: 'place' as const,
      id: p.id,
      label: '进入「' + p.name + '」',
      rule: p.access,
    })),
    ...r.places.flatMap(place => (place.routeRules ?? []).map(row =>
      investigationRouteTarget(r, { kind: 'route', origin: place.id, id: row.destination }))),
    ...r.places.flatMap(place => place.conversation?.topics.map(topic => ({
      kind: 'talk' as const, id: topic.id, label: '交谈「' + topic.label + '」', rule: topic.access,
    })) ?? []),
    ...r.clues.flatMap((c) => [
      { kind: 'find' as const, id: c.id, label: '取得「' + c.name + '」', rule: c.findAccess },
      { kind: 'update' as const, id: c.id, label: '核实「' + c.name + '」', rule: c.updateAccess },
    ]),
  ];
}
export function setInvestigationRule(r: CaseRecipe, target: AccessTarget, rule: InvestigationRule | undefined) {
  if (target.kind === 'route') {
    const place = r.places.find(row => row.id === target.origin)!;
    const rules = (place.routeRules ?? []).filter(row => row.destination !== target.id);
    if (rule) rules.push({ destination: target.id, rule });
    if (rules.length) place.routeRules = rules;
    else delete place.routeRules;
    return;
  }
  if (target.kind === 'talk') {
    const topic = r.places.flatMap(place => place.conversation?.topics ?? []).find(row => row.id === target.id)!;
    if (rule) topic.access = rule;
    else delete topic.access;
    return;
  }
  if (target.kind === 'place') {
    const place = r.places.find((row) => row.id === target.id)!;
    if (rule) place.access = rule;
    else delete place.access;
  } else {
    const clue = r.clues.find((row) => row.id === target.id)!;
    const key = target.kind === 'find' ? 'findAccess' : 'updateAccess';
    if (rule) clue[key] = rule;
    else delete clue[key];
  }
}
function hasRequiredClue(item: InvestigationRule['requires'][number], inventory: ReadonlyMap<string, number>) {
  return (inventory.get(item.clue) ?? 0) >= (item.state === 'found' ? 1 : 2);
}
export function ruleSatisfied(rule: InvestigationRule | undefined, inventory: ReadonlyMap<string, number>) {
  if (!rule) return true;
  const meets = (item: InvestigationRule['requires'][number]) => hasRequiredClue(item, inventory);
  return rule.match === 'all' ? rule.requires.every(meets) : rule.requires.some(meets);
}
export function ruleHint(r: CaseRecipe, rule: InvestigationRule) {
  if (rule.hint.trim()) return rule.hint.trim();
  const parts = rule.requires.map(
    (req) =>
      (req.state === 'found' ? '取得' : '核实') +
      '「' +
      (r.clues.find((c) => c.id === req.clue)?.name ?? req.clue) +
      '」',
  );
  return ('需要' + parts.join(rule.match === 'all' ? '，并' : '，或')).replace(/[\r\n\u0000]/g, ' ').slice(0, 500);
}

export function defaultLocationConnections(places: readonly CasePlace[], place: CasePlace): CaseLocationConnections {
  return { inOverview: true, direct: places.filter(row => row.id !== place.id).map(row => row.id) };
}

export function locationConnections(recipe: CaseRecipe, place: CasePlace): CaseLocationConnections {
  return recipe.look.locationMenu && place.connections ? place.connections : defaultLocationConnections(recipe.places, place);
}

export function investigationProblem(r: CaseRecipe): string {
  const targets = investigationTargets(r);
  const routed = !!r.look.locationMenu && r.places.some(place => place.connections || place.routeRules?.length);
  if (!routed && !targets.some((t) => t.rule)) return '';
  for (const t of targets) {
    if (!t.rule) continue;
    const { requires, hint } = t.rule;
    if (!requires.length || new Set(requires.map((q) => q.clue)).size !== requires.length)
      return t.label + '的前置线索为空或重复。';
    if (hint.length > 500 || /[\r\n\u0000]/.test(hint)) return t.label + '的提示须为 500 字以内的单行文字。';
    const owner = r.clues.find((c) => c.id === t.id);
    if ((t.kind === 'find' && !owner?.place) || (t.kind === 'update' && !owner?.updatePlace))
      return t.label + '需先指定调查地点。';
    for (const q of requires) {
      const c = r.clues.find((c) => c.id === q.clue);
      if (!c) return t.label + '引用了已移除的线索。';
      if (q.state === 'verified' && !c.updatePlace)
        return t.label + '需要核实「' + c.name + '」，请先设置它的核实地点。';
    }
  }
  // Investigation only adds knowledge. Iterate until every reachable acquisition and verification has settled.
  const inventory = new Map(r.clues.map((c) => [c.id, c.place ? 0 : 1])),
    places = new Set<string>();
  const entries = new Set<string>();
  const inherited = new Set<string>();
  const incoming = new Map<string, { origin: string; rule?: InvestigationRule | undefined }[]>();
  if (routed) {
    for (const p of r.places) {
      const links = locationConnections(r, p);
      if (links.inOverview) {
        entries.add(p.id);
        inherited.add(p.id);
      }
      for (const destination of links.direct) {
        const ownRule = locationRouteRule(p, destination);
        if (!ownRule) inherited.add(destination);
        const route = { origin: p.id, rule: ownRule };
        const sources = incoming.get(destination);
        if (sources) sources.push(route);
        else incoming.set(destination, [route]);
      }
    }
  }
  let changed: boolean;
  do {
    changed = false;
    for (const p of r.places) {
      if (places.has(p.id)) continue;
      const openByDefault = (!routed || entries.has(p.id)) && ruleSatisfied(p.access, inventory);
      const openByRoute = incoming.get(p.id)?.some(route =>
        places.has(route.origin) && ruleSatisfied(route.rule ?? p.access, inventory));
      if (openByDefault || openByRoute) {
        places.add(p.id);
        changed = true;
      }
    }
    for (const c of r.clues) {
      if (!inventory.get(c.id) && places.has(c.place) && ruleSatisfied(c.findAccess, inventory)) {
        inventory.set(c.id, 1);
        changed = true;
      }
      if (inventory.get(c.id) === 1 && places.has(c.updatePlace) && ruleSatisfied(c.updateAccess, inventory)) {
        inventory.set(c.id, 2);
        changed = true;
      }
    }
  } while (changed);
  const unreachable = targets.find(t => t.rule &&
    (t.kind !== 'route' || routed) && (t.kind !== 'place' || !routed || inherited.has(t.id)) &&
    !ruleSatisfied(t.rule, inventory));
  if (!unreachable?.rule) {
    const blocked = routed && r.clues.find(clue => clue.required && !inventory.get(clue.id));
    return blocked ? '移动路线无法取得必需线索「' + blocked.name + '」。请检查总览入口和沿途连接。' : '';
  }
  const missing = unreachable.rule.requires.filter((q) => !hasRequiredClue(q, inventory));
  return (
    unreachable.label +
    '从开场无法解锁。' +
    missing
      .map(
        (q) => (q.state === 'found' ? '取得' : '核实') + '「' + r.clues.find((c) => c.id === q.clue)!.name + '」',
      )
      .join('、') +
    '也被当前调查路线挡住了。'
  );
}
