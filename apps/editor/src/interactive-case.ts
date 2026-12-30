import {
  isInvestigationLayout,
  readInvestigationMenuAppearance,
  readInvestigationMenuItemAppearance,
  readInvestigationPanorama,
  readInvestigationPoint,
  type InvestigationLayout,
  type InvestigationMenuAppearance,
  type InvestigationMenuItemAppearance,
  type InvestigationPanorama,
  type InvestigationPoint,
  type CanonicalProject,
  type JsonObject,
} from '@world-studio/project-domain';

import {
  investigationProblem,
  investigationTargets,
  readInvestigationRule,
  type InvestigationRule,
  type InvestigationRouteRule,
} from './investigation-access';

export interface CaseTopic {
  id: string;
  label: string;
  speakerId: string;
  reply: string;
  access?: InvestigationRule;
  menuItem?: InvestigationMenuItemAppearance;
}
export interface CaseConversation {
  label: string;
  topics: CaseTopic[];
}
export interface CaseLocationConnections {
  inOverview: boolean;
  direct: string[];
}
export interface CaseInvestigationView {
  id: string;
  label: string;
  image: string;
  panorama?: InvestigationPanorama;
}
export interface CaseInvestigationPoint extends InvestigationPoint {
  viewId?: string;
}
export interface CasePlace {
  id: string;
  name: string;
  description: string;
  image: string;
  investigationViews?: CaseInvestigationView[];
  investigationPanorama?: InvestigationPanorama;
  investigationButton?: string;
  conversation?: CaseConversation;
  presentation?: boolean;
  connections?: CaseLocationConnections;
  routeRules?: InvestigationRouteRule[];
  moveItem?: InvestigationMenuItemAppearance;
  access?: InvestigationRule;
}
export interface CaseClue {
  id: string;
  name: string;
  detail: string;
  image: string;
  place: string;
  inspect: string;
  updatePlace: string;
  updateInspect: string;
  updated: string;
  required: boolean;
  findPoint?: CaseInvestigationPoint;
  updatePoint?: CaseInvestigationPoint;
  findAccess?: InvestigationRule;
  updateAccess?: InvestigationRule;
}
export interface CaseLine {
  id: string;
  text: string;
  press: string;
  revised: string;
  after: string;
  solutions: string[];
  updatedOnly: string[];
  rejections: { clue: string; text: string }[];
}
export interface CaseRound {
  id: string;
  name: string;
  goal: string;
  success: string;
  image: string;
  lines: CaseLine[];
}
export interface CaseRecipe {
  title: string;
  places: CasePlace[];
  clues: CaseClue[];
  rounds: CaseRound[];
  chances: number;
  wrong: string;
  exit: string;
  result: string;
  look: {
    custom: boolean;
    panel: string;
    ink: string;
    accent: string;
    columns: boolean;
    context: boolean;
    investigationLayout?: InvestigationLayout;
    locationMenu?: { label: string };
    locationPanels?: Partial<Record<'move' | 'talk', InvestigationMenuAppearance>>;
    evidenceCard?: boolean;
    testimonyNavigation?: { previous: string; next: string };
  };
  labels: { investigate: string; start: string; press: string; list: string; submit: string; ending: string };
}

export const caseKey = () => 'x' + crypto.randomUUID().replaceAll('-', '');
export const newCaseTopic = (id = caseKey()): CaseTopic => ({ id, label: '', speakerId: '', reply: '' });
export const newPlace = (id = caseKey()): CasePlace => ({ id, name: '新地点', description: '', image: '' });
export const newClue = (id = caseKey()): CaseClue => ({
  id,
  name: '新线索',
  detail: '',
  image: '',
  place: '',
  inspect: '查看记录',
  updatePlace: '',
  updateInspect: '核实记录',
  updated: '',
  required: false,
});
export const newLine = (id = caseKey()): CaseLine => ({
  id,
  text: '',
  press: '',
  revised: '',
  after: '',
  solutions: [],
  updatedOnly: [],
  rejections: [],
});
export const newRound = (id = caseKey()): CaseRound => ({
  id,
  name: '新一轮',
  goal: '',
  success: '',
  image: '',
  lines: [newLine()],
});

export function caseExample(diagnosis = false): CaseRecipe {
  const p = (id: string, name: string, description: string) => ({ ...newPlace(id), name, description });
  const c = (id: string, name: string, place: string, inspect: string, detail: string): CaseClue => ({
    ...newClue(id),
    name,
    place,
    inspect,
    detail,
    required: true,
  });
  const l = (id: string, text: string, press: string, solutions: string[] = []): CaseLine => ({
    ...newLine(id),
    text,
    press,
    solutions,
  });
  const a = diagnosis;
  const first = l(
    'one',
    a ? '报警来自备用泵。' : '我一直坐在邮局柜台。',
    a ? '看看控制器的通道号。' : '封袋的时间，是我听钟声估出来的。',
  );
  first.revised = a ? '报警通道还没有复核。' : '我没有看表。';
  const hidden = l(
    'two',
    a ? '报警时电机已经断电。' : '墙上的钟敲了九下。',
    a ? '值班表上写着断电。' : '我记得听到了九下。',
    ['record'],
  );
  hidden.after = first.id;
  hidden.rejections = [{ clue: 'ticket', text: a ? '巡检单上没有电流读数。' : '收据只能证明寄件时间。' }];
  const second = l(
    'three',
    a ? '这次停机没有留下任何记录。' : '当晚没有人再进过邮局。',
    a ? '请把原始记录调出来。' : '我锁门之后就离开了。',
    ['ticket', 'record'],
  );
  second.updatedOnly = ['record'];
  const record = c(
    'record',
    a ? '电流曲线' : '维修记录',
    'desk',
    a ? '读取电表' : '查看挂钟',
    a ? '停机前电流仍有读数。' : '挂钟报时锤当晚拆下检修。',
  );
  record.updatePlace = 'store';
  record.updateInspect = a ? '校对采样时间' : '核对维修签字';
  record.updated = a
    ? '已校时的曲线显示二号泵仍在运行，记录已存档。'
    : '签字单确认报时锤次日装回，维修员当晚进过邮局。';
  return {
    title: a ? '泵站停机诊断' : '钟楼邮局',
    places: [
      p('desk', a ? '控制室' : '营业厅', a ? '电表仍保留最后的读数。' : '柜台上方挂着一座老钟。'),
      p('store', a ? '维护间' : '值班室', a ? '工作台上有本次巡检记录。' : '壁橱里收着签字簿。'),
    ],
    clues: [
      record,
      c(
        'ticket',
        a ? '巡检单' : '进出登记',
        'store',
        a ? '翻阅巡检本' : '翻开登记簿',
        a ? '巡检单保留了本次停机的工单号。' : '维修员在九点半登记入内。',
      ),
    ],
    rounds: [
      {
        id: 'first',
        name: a ? '检查报警' : '封袋时间',
        goal: a ? '查明停机时是否断电。' : '核实证人所说的报时声。',
        image: '',
        lines: [first, hidden],
        success: a ? '供电正常，继续核对停机记录。' : '钟无法报时，证人改了口。',
      },
      {
        id: 'second',
        name: a ? '复核记录' : '最后的来客',
        goal: a ? '确认记录是否留存。' : '找出当晚进入邮局的人。',
        image: '',
        lines: [second],
        success: a ? '定位完成，交给维护班处理。' : '值班记录补齐了当晚的时间线。',
      },
    ],
    chances: 2,
    wrong: a ? '这项检测不能支持当前诊断。' : '这份线索不能反驳当前陈述。',
    exit: '',
    result: '',
    look: {
      custom: true,
      panel: a ? '#142d36' : '#302928',
      ink: a ? '#edfffb' : '#fff7ea',
      accent: a ? '#7ce5d4' : '#ffd18c',
      columns: a,
      context: true,
    },
    labels: {
      investigate: a ? '检测站点' : '调查现场',
      start: a ? '开始诊断' : '开始盘问',
      press: a ? '复测这项描述' : '追问这句',
      list: a ? '检测记录' : '证物册',
      submit: a ? '用这项记录验证' : '出示这件证物',
      ending: a ? '故障已定位' : '案件已结',
    },
  };
}

export function caseVerdict(recipe: CaseRecipe, round: CaseRound, line: CaseLine, clue: string, updated = false) {
  const needsUpdate = line.updatedOnly.includes(clue) && !updated;
  const pass = line.solutions.includes(clue) && !needsUpdate;
  return {
    pass,
    text: pass
      ? round.success
      : needsUpdate
        ? '请先回到现场核实这件线索。'
        : line.rejections.find((r) => r.clue === clue)?.text || recipe.wrong,
  };
}

export function caseProblem(r: CaseRecipe): string {
  if (![r.look.ink, r.look.panel, r.look.accent].every((v) => /^#[0-9a-f]{6}$/i.test(v)))
    return '请选择有效的玩法颜色。';
  if (!r.title.trim() || !r.wrong.trim() || Object.values(r.labels).some((v) => !v.trim()))
    return '请补齐玩法名称、玩家按钮文案与失误反馈。';
  if (r.look.testimonyNavigation && Object.values(r.look.testimonyNavigation).some(v => !v.trim() || v.length > 48))
    return '请为横向翻证词填写 1 到 48 字的按钮名称。';
  if (r.look.locationMenu && (!r.look.locationMenu.label.trim() || r.look.locationMenu.label.length > 48))
    return '请为换地点按钮填写 1 到 48 字的文字。';
  if (Object.values(r.look.locationPanels ?? {}).some(value => !readInvestigationMenuAppearance(value)))
    return '现场菜单版式或文案无效。';
  if (!Number.isInteger(r.chances) || r.chances < 0 || r.chances > 9) return '每轮机会须为 0 至 9 的整数。';
  if (!r.places.length || !r.clues.length || !r.rounds.length) return '至少需要一个地点、一件线索和一轮判定。';
  const distinct = (rows: { id: string }[]) =>
    rows.every((i) => /^[a-z][a-z0-9]*$/.test(i.id)) && new Set(rows.map((i) => i.id)).size === rows.length;
  if (![r.places, r.clues, r.rounds, r.rounds.flatMap((x) => x.lines), r.places.flatMap(place => place.conversation?.topics ?? [])].every(distinct))
    return '项目标识重复或格式不正确。';
  const names = (rows: { name: string }[]) =>
    rows.every((i) => i.name.trim()) && new Set(rows.map((i) => i.name.trim())).size === rows.length;
  if (![r.places, r.clues, r.rounds].every(names)) return '请为同类地点、线索和轮次填写不同的名称。';
  const places = new Set(r.places.map((i) => i.id)),
    clues = new Set(r.clues.map((i) => i.id));
  for (const p of r.places) {
    if (!p.description.trim()) return p.name + '：请填写地点描述。';
    const views = p.investigationViews ?? [];
    if (!distinct(views) || new Set(views.map(view => view.label.trim())).size !== views.length ||
      views.some(view => !view.label.trim() || view.label.trim() === '主视角' || view.label.length > 48 || /[\r\n\u0000]/u.test(view.label)))
      return p.name + '：请为每个调查视角填写不同的名称。';
    if ([p.investigationPanorama, ...views.map(view => view.panorama)].some(panorama =>
      panorama !== undefined && !readInvestigationPanorama(panorama)))
      return p.name + '：调查全景的宽度或起始视野无效。';
    if (p.connections && (new Set(p.connections.direct).size !== p.connections.direct.length ||
      p.connections.direct.some(id => id === p.id || !places.has(id))))
      return p.name + '：移动路线含有重复、已移除或指向自身的地点。';
    const routeDestinations = p.routeRules?.map(row => row.destination) ?? [];
    if (new Set(routeDestinations).size !== routeDestinations.length || routeDestinations.some(id =>
      id === p.id || !places.has(id) || p.connections && !p.connections.direct.includes(id)))
      return p.name + '：路线条件必须对应未重复的直达目的地。';
    if ((p.investigationButton?.length ?? 0) > 48) return p.name + '：调查按钮文字不能超过 48 字。';
    if (p.moveItem && !readInvestigationMenuItemAppearance(p.moveItem)) return p.name + '：目的地卡片设置无效。';
    if (p.conversation?.topics.length) {
      const issue = caseConversationProblem(p.conversation);
      if (issue) return p.name + '：' + issue;
    }
  }
  for (const c of r.clues) {
    if (
      (c.findPoint && (!c.place || !readInvestigationPoint(c.findPoint))) ||
      (c.updatePoint && (!c.updatePlace || !readInvestigationPoint(c.updatePoint)))
    )
      return c.name + '：请检查调查点的位置与地点。';
    for (const [point, placeId] of [[c.findPoint, c.place], [c.updatePoint, c.updatePlace]] as const) {
      if (point?.viewId !== undefined && !r.places.find(place => place.id === placeId)
        ?.investigationViews?.some(view => view.id === point.viewId))
        return c.name + '：调查点引用的视角已移除或不在该地点。';
    }
    if (!c.detail.trim() || (c.place && (!places.has(c.place) || !c.inspect.trim())))
      return c.name + '：请补齐初始详情与取得地点的调查动作。';
    if (c.updatePlace && (!places.has(c.updatePlace) || !c.updateInspect.trim() || !c.updated.trim()))
      return c.name + '：请补齐核实地点、动作与更新详情。';
  }
  for (const round of r.rounds) {
    if (!round.goal.trim() || !round.success.trim() || !round.lines.length)
      return round.name + '：请填写目标、通过反馈与陈述。';
    const unlocked = new Set<string>();
    for (let i = 0; i < round.lines.length; i++) {
      const before = unlocked.size;
      for (const line of round.lines) if (!line.after || unlocked.has(line.after)) unlocked.add(line.id);
      if (before === unlocked.size) break;
    }
    if (unlocked.size !== round.lines.length)
      return round.name + '：陈述的解锁条件形成循环或引用了本轮以外的陈述。';
    if (!round.lines.some((l) => l.solutions.length)) return round.name + '：请至少为一句陈述选择能通过的线索。';
    for (const [i, l] of round.lines.entries()) {
      const where = round.name + ' · 陈述 ' + (i + 1) + '：';
      if (!l.text.trim() || !l.press.trim()) return where + '请填写陈述与追问回应。';
      if ([...l.solutions, ...l.rejections.map((x) => x.clue)].some((id) => !clues.has(id)))
        return where + '引用的线索已移除。';
      if (l.updatedOnly.some((id) => !l.solutions.includes(id) || !r.clues.find((c) => c.id === id)?.updatePlace))
        return where + '指定了核实后才能通过的线索，请为它设置核实地点。';
      if (
        l.rejections.some((x) => !x.text.trim() || l.solutions.includes(x.clue)) ||
        new Set(l.rejections.map((x) => x.clue)).size !== l.rejections.length
      )
        return where + '请检查专属驳回反馈及其对应线索。';
    }
  }
  return investigationProblem(r);
}

export function caseConversationProblem(conversation: CaseConversation) {
  if (!conversation.topics.length) return '';
  const valid = (label: string) => !!label.trim() && label.length <= 48;
  if (!valid(conversation.label)) return '请填写 1 到 48 字的交谈按钮文字。';
  if (conversation.topics.some(topic => !valid(topic.label) || !topic.reply.trim()))
    return '请填写每个话题的名称和回应。';
  if (conversation.topics.some(topic => topic.menuItem && !readInvestigationMenuItemAppearance(topic.menuItem)))
    return '话题卡片设置无效。';
  if (new Set(conversation.topics.map(topic => topic.label.trim())).size !== conversation.topics.length)
    return '同一地点的话题名称需要不同。';
  return '';
}

export const caseImages = (p: CanonicalProject) =>
  p.assets.assets.filter((a) => a.kind === 'cg' || a.kind === 'background');
export const caseImageId = (asset: JsonObject) => String(asset.assetId ?? asset.id);
export const caseVariables = (p: CanonicalProject) => p.variables.variables.filter((v) => v.type === 'boolean');
export function bindingProblem(r: CaseRecipe, p: CanonicalProject) {
  const images = caseImages(p);
  for (const row of [...r.places, ...r.clues, ...r.rounds])
    if (row.image && !images.some((a) => caseImageId(a) === row.image))
      return row.name + '：图片已不存在，请重新绑定。';
  for (const place of r.places)
    for (const view of place.investigationViews ?? [])
      if (view.image && !images.some(asset => caseImageId(asset) === view.image))
        return place.name + ' · ' + view.label + '：视角图片已不存在，请重新绑定。';
  if (r.exit && !p.scripts[r.exit]) return '剧情出口已不存在，请重新绑定。';
  if (r.result && !caseVariables(p).some((v) => v.id === r.result)) return '完成标记已不存在，请选择布尔变量。';
  for (const topic of r.places.flatMap(place => place.conversation?.topics ?? []))
    if (topic.speakerId && !p.characters.characters.some(character => character.id === topic.speakerId))
      return topic.label + '：说话人已不存在，请重新选择。';
  return '';
}

// Read only the versioned fields. The specimen also describes the types of list elements.
function decode(value: unknown, spec: unknown): unknown {
  if (Array.isArray(spec) && Array.isArray(value)) return value.map((v) => decode(v, spec[0]));
  if (
    spec &&
    typeof spec === 'object' &&
    !Array.isArray(spec) &&
    value &&
    typeof value === 'object' &&
    !Array.isArray(value)
  ) {
    return Object.fromEntries(
      Object.entries(spec).map(([k, v]) => [k, decode((value as Record<string, unknown>)[k], v)]),
    );
  }
  if (typeof spec === typeof value && ['string', 'number', 'boolean'].includes(typeof spec)) return value;
  throw Error('玩法文件字段不完整或类型不正确。');
}
export function readCase(value: unknown): CaseRecipe {
  const spec = caseExample();
  spec.rounds[0]!.lines[0]!.solutions = ['id'];
  spec.rounds[0]!.lines[0]!.updatedOnly = ['id'];
  spec.rounds[0]!.lines[0]!.rejections = [{ clue: 'id', text: '' }];
  const source =
    value && typeof value === 'object' && !('look' in value)
      ? { ...value, look: { ...spec.look, custom: false } }
      : value;
  const recipe = decode(source, spec) as CaseRecipe;
  const card = (source as {look: Record<string, unknown>}).look.evidenceCard;
  if (card !== undefined) {
    if (typeof card !== 'boolean') throw Error('证物插画展示设置有误。');
    recipe.look.evidenceCard = card;
  }
  const navigation = (source as { look: Record<string, unknown> }).look.testimonyNavigation;
  if (navigation !== undefined) {
    recipe.look.testimonyNavigation = decode(navigation, { previous: '', next: '' }) as NonNullable<CaseRecipe['look']['testimonyNavigation']>;
  }
  const investigationLayout = (source as { look: Record<string, unknown> }).look.investigationLayout;
  if (investigationLayout !== undefined) {
    if (!isInvestigationLayout(investigationLayout)) throw Error('调查入口展示设置有误。');
    recipe.look.investigationLayout = investigationLayout;
  }
  const locationMenu = (source as { look: Record<string, unknown> }).look.locationMenu;
  if (locationMenu !== undefined) {
    const { label } = decode(locationMenu, { label: '' }) as NonNullable<CaseRecipe['look']['locationMenu']>;
    if (!label.trim() || label.length > 48) throw Error('请为换地点按钮填写 1 到 48 字的文字。');
    recipe.look.locationMenu = { label };
  }
  const locationPanels = (source as { look: Record<string, unknown> }).look.locationPanels;
  if (locationPanels !== undefined) {
    if (!locationPanels || typeof locationPanels !== 'object' || Array.isArray(locationPanels))
      throw Error('现场菜单版式或文案无效。');
    const panels: NonNullable<CaseRecipe['look']['locationPanels']> = {};
    for (const kind of ['move', 'talk'] as const) {
      if (!Object.hasOwn(locationPanels, kind)) continue;
      const appearance = readInvestigationMenuAppearance((locationPanels as Record<string, unknown>)[kind]);
      if (!appearance) throw Error('现场菜单版式或文案无效。');
      panels[kind] = appearance;
    }
    if (Object.keys(panels).length) recipe.look.locationPanels = panels;
  }
  // Older recipes only store the text actions. Image points are optional.
  const rawClues = (source as { clues: Record<string, unknown>[] }).clues;
  const rawPlaces = (source as { places: Record<string, unknown>[] }).places;
  for (const [i, place] of recipe.places.entries()) {
    const sourcePlace = rawPlaces[i];
    const views = sourcePlace?.investigationViews;
    if (sourcePlace?.investigationPanorama !== undefined) {
      const panorama = readInvestigationPanorama(sourcePlace.investigationPanorama);
      if (!panorama) throw Error(place.name + '：调查全景的宽度或起始视野无效。');
      place.investigationPanorama = panorama;
    }
    if (views !== undefined) {
      const entries = decode(views, [{ id: '', label: '', image: '' }]) as CaseInvestigationView[];
      const rawViews = views as Record<string, unknown>[];
      for (const [index, view] of entries.entries()) {
        const raw = rawViews[index]?.panorama;
        if (raw === undefined) continue;
        const panorama = readInvestigationPanorama(raw);
        if (!panorama) throw Error(view.label + '：调查全景的宽度或起始视野无效。');
        view.panorama = panorama;
      }
      place.investigationViews = entries;
    }
    const button = sourcePlace?.investigationButton;
    if (button !== undefined) {
      if (typeof button !== 'string' || button.length > 48) throw Error('调查按钮文字须在 48 字以内。');
      if (button.trim()) place.investigationButton = button.trim();
    }
    const raw = sourcePlace?.access;
    if (raw !== undefined) place.access = readInvestigationRule(raw);
    if (sourcePlace?.presentation !== undefined) {
      if (typeof sourcePlace.presentation !== 'boolean') throw Error('现场出示设置有误。');
      if (sourcePlace.presentation) place.presentation = true;
    }
    if (sourcePlace?.connections !== undefined)
      place.connections = decode(sourcePlace.connections, { inOverview: true, direct: ['id'] }) as CaseLocationConnections;
    if (sourcePlace?.routeRules !== undefined) {
      const definitions = decode(sourcePlace.routeRules, [{ destination: '' }]) as { destination: string }[];
      const sourceRules = sourcePlace.routeRules as InvestigationRouteRule[];
      if (definitions.length) place.routeRules = definitions.map((row, index) => ({
        destination: row.destination,
        rule: readInvestigationRule(sourceRules[index]?.rule),
      }));
    }
    if (sourcePlace?.moveItem !== undefined) {
      const appearance = readInvestigationMenuItemAppearance(sourcePlace.moveItem);
      if (!appearance) throw Error(place.name + '：目的地卡片设置无效。');
      place.moveItem = appearance;
    }
    if (sourcePlace?.conversation !== undefined) {
      const conversation = decode(sourcePlace.conversation, { label: '', topics: [newCaseTopic('topic')] }) as CaseConversation;
      const rawTopics = (sourcePlace.conversation as CaseConversation).topics;
      conversation.topics.forEach((topic, index) => {
        if (rawTopics[index]?.access !== undefined) topic.access = readInvestigationRule(rawTopics[index].access);
        if (rawTopics[index]?.menuItem !== undefined) {
          const appearance = readInvestigationMenuItemAppearance(rawTopics[index].menuItem);
          if (!appearance) throw Error(topic.label + '：话题卡片设置无效。');
          topic.menuItem = appearance;
        }
      });
      if (conversation.topics.length) place.conversation = conversation;
    }
  }
  for (const [i, clue] of recipe.clues.entries()) {
    for (const field of ['findAccess', 'updateAccess'] as const) {
      const raw = rawClues[i]?.[field];
      if (raw !== undefined) clue[field] = readInvestigationRule(raw);
    }
    for (const field of ['findPoint', 'updatePoint'] as const) {
      const raw = rawClues[i]?.[field];
      if (raw === undefined) continue;
      const point = readInvestigationPoint(raw);
      if (!point) throw Error(clue.name + '：调查点坐标或命中范围无效。');
      const viewId = (raw as { viewId?: unknown }).viewId;
      if (viewId !== undefined && (typeof viewId !== 'string' || !/^[a-z][a-z0-9]*$/u.test(viewId)))
        throw Error(clue.name + '：调查视角标识无效。');
      clue[field] = typeof viewId === 'string' ? { ...point, viewId } : point;
    }
  }
  const issue = caseProblem(recipe);
  if (issue) throw Error(issue);
  return recipe;
}
export const recipeField = 'interactiveCaseV1';
export const toJson = (r: CaseRecipe): JsonObject => JSON.parse(JSON.stringify(r));
interface CaseBinding {
  slot: string;
  name: string;
}
export function portableCase(r: CaseRecipe, p: CanonicalProject) {
  const recipe = structuredClone(r),
    bindings: CaseBinding[] = [];
  for (const [kind, rows] of [
    ['place', recipe.places],
    ['clue', recipe.clues],
    ['round', recipe.rounds],
  ] as const) {
    for (const row of rows)
      if (row.image) {
        const asset = p.assets.assets.find((a) => caseImageId(a) === row.image);
        bindings.push({ slot: kind + '/' + row.id, name: String(asset?.displayName || asset?.name || row.image) });
        row.image = '';
      }
  }
  for (const topic of recipe.places.flatMap(place => place.conversation?.topics ?? [])) {
    if (!topic.speakerId) continue;
    const character = p.characters.characters.find(row => row.id === topic.speakerId);
    bindings.push({ slot: 'topic/' + topic.id, name: String(character?.displayName || topic.speakerId) });
    topic.speakerId = '';
  }
  for (const place of recipe.places)
    for (const view of place.investigationViews ?? []) {
      if (!view.image) continue;
      const asset = p.assets.assets.find(row => caseImageId(row) === view.image);
      bindings.push({ slot: 'view/' + place.id + '/' + view.id, name: String(asset?.displayName || asset?.name || view.image) });
      view.image = '';
    }
  if (recipe.result)
    bindings.push({
      slot: 'result',
      name: String(p.variables.variables.find((v) => v.id === recipe.result)?.name || recipe.result),
    });
  if (recipe.exit)
    bindings.push({ slot: 'exit', name: p.scenes.find((s) => s.id === recipe.exit)?.title || recipe.exit });
  recipe.result = '';
  recipe.exit = '';
  return {
    format: 'world-studio-interactive-case',
    version: investigationTargets(recipe).some((t) => t.rule) ? 2 : 1,
    recipe,
    bindings,
  };
}
export function importCase(text: string) {
  const raw = JSON.parse(text);
  if (raw?.format !== 'world-studio-interactive-case' || ![1, 2].includes(raw.version))
    throw Error('请选择版本 1 或 2 的互动推理玩法文件。');
  const recipe = readCase(raw.recipe);
  for (const row of [...recipe.places, ...recipe.clues, ...recipe.rounds]) row.image = '';
  for (const place of recipe.places)
    for (const view of place.investigationViews ?? []) view.image = '';
  for (const topic of recipe.places.flatMap(place => place.conversation?.topics ?? [])) topic.speakerId = '';
  recipe.exit = '';
  recipe.result = '';
  const bindings = decode(raw.bindings, [{ slot: '', name: '' }]) as CaseBinding[];
  return { recipe, bindings };
}
