import { readFieldLayout, type FieldLayout } from "./field-layout";
import { readInvestigationPoint } from "./investigation-point";
import { readSharedInventory } from "./shared-items";
import { itemFeedbackStageAssetOptions } from "./item-feedback-stage";
import { webPlayerCoverAssets } from "./web-player-appearance";
import { isWebLayoutComponentAppearance, type WebLayoutComponentAppearance } from "./web-layout-component-appearance";
import type { GameplayDevice } from "./web-gameplay-layout";
import type { CanonicalProject, JsonObject, JsonValue } from "./types";

export interface BranchInvestigationPoint extends JsonObject {
  readonly x: number;
  readonly y: number;
  readonly area?: { readonly width: number; readonly height: number };
  readonly detail?: BranchInvestigationPointDetail;
  readonly revisit?: InvestigationRevisit;
  readonly prop?: { readonly image:string; readonly angle:number };
  readonly markerIcon?: keyof typeof investigationObjectIcons;
  readonly actions?: readonly InvestigationObjectAction[];
}

export const investigationObjectIcons = { inspect: "观察", take: "拿取", open: "打开", talk: "交谈", move: "移动", use: "使用" } as const;
function isObjectIcon(value: unknown): value is keyof typeof investigationObjectIcons {
  return typeof value === "string" && Object.hasOwn(investigationObjectIcons, value);
}
export interface InvestigationObjectAction extends JsonObject {
  optionId: string;
  icon: keyof typeof investigationObjectIcons;
  label?: string;
}

export interface BranchInvestigationPointDetail extends JsonObject {
  readonly text: string;
  readonly actionLabel?: string;
  readonly reading?: InvestigationReading;
}

export type InvestigationCondition = { readonly itemId: string } | { readonly variableId: string };
export interface InvestigationRevisit extends JsonObject {
  readonly when: InvestigationCondition;
  readonly detail: BranchInvestigationPointDetail;
  readonly label?: string;
}

export interface InvestigationReadingPage extends JsonObject {
  readonly text: string;
  readonly speaker?: string;
  readonly portrait?: InvestigationReadingPortrait;
}

export interface InvestigationReadingPortrait extends JsonObject {
  readonly asset: string;
  readonly position: "left" | "center" | "right";
}
export interface InvestigationReading extends JsonObject {
  readonly pace?: "project" | number;
  readonly speaker?: string;
  readonly portrait?: InvestigationReadingPortrait;
  readonly pages: readonly InvestigationReadingPage[];
  readonly finish: "option" | "return";
  readonly finishLabel?:string;
}
export const INVESTIGATION_READING_PAGE_LIMIT = 12;

export interface BranchInvestigationProgressItem extends JsonObject {
  readonly itemId: string;
  readonly hint?: string;
}

export interface BranchInvestigationProgress extends JsonObject {
  readonly title: string;
  readonly items: readonly BranchInvestigationProgressItem[];
}

export interface BranchInvestigationGuidanceStep extends JsonObject {
  readonly optionId: string;
  readonly text: string;
  readonly until?: InvestigationCondition;
}

export interface BranchInvestigationGuidance extends JsonObject {
  readonly pinToScene?: true;
  readonly markOption?: true;
  readonly locate?: true;
  readonly title: string;
  readonly steps: readonly BranchInvestigationGuidanceStep[];
}

export const BRANCH_INVESTIGATION_GUIDE_TITLE_LIMIT = 24;
export const BRANCH_INVESTIGATION_GUIDE_TEXT_LIMIT = 120;

export const branchInvestigationCommands = {
  inspect: "查看现场", move: "移动", talk: "交谈", present: "现场出示", evidence: "证物册",
} as const;
export type BranchInvestigationCommand = keyof typeof branchInvestigationCommands;
export type BranchInvestigationDock = "above" | "below";
export interface BranchInvestigationSlot extends JsonObject {
  readonly dock: BranchInvestigationDock;
  readonly row: number;
  readonly column: number;
  readonly columns: number;
}
export type BranchInvestigationSlots = Readonly<Partial<Record<BranchInvestigationCommand, BranchInvestigationSlot>>>;
export type BranchInvestigationCommandLooks = Readonly<Partial<Record<BranchInvestigationCommand, WebLayoutComponentAppearance>>>;
export const BRANCH_INVESTIGATION_GRID_COLUMNS = 12;
export const BRANCH_INVESTIGATION_GRID_ROWS = Object.keys(branchInvestigationCommands).length;

export interface BranchInvestigation extends JsonObject {
  readonly image: string;
  readonly points: Readonly<Record<string, BranchInvestigationPoint>>;
  readonly routes?: readonly string[];
  readonly routeImages?: Readonly<Record<string,string>>;
  readonly routePoints?: Readonly<Record<string, { readonly x: number; readonly y: number }>>;
  readonly moveLabel?: string;
  readonly evidenceOption?: string;
  readonly menuRecord?: true;
  readonly presentOption?: string;
  readonly inspectLabel?: string;
  readonly topics?: Readonly<Record<string, string>>;
  readonly talkLabel?: string;
  readonly conversation?: {
    readonly speaker: string;
    readonly prompt: string;
    readonly layout?: "left" | "right";
    readonly skin?: "ink";
    readonly replies?: Readonly<Record<string, string>>;
    readonly confirmations?: Readonly<Record<string, { prompt:string; label:string }>>;
    readonly point?: { readonly x: number; readonly y: number; readonly area?: { readonly width:number; readonly height:number } };
  };
  readonly actionsAbove?: true;
  readonly presentation?: "stage" | "field";
  readonly markerView?: "icons";
  readonly directMove?: true;
  readonly guideDock?: "commands" | "primary";
  readonly objectShortcuts?: "hover" | "guide" | "action" | "beacon";
  readonly probeInput?: "place" | "identify";
  readonly objectCommands?: "compact";
  readonly entryCursor?: { x: number; y: number };
  readonly locationBadge?: "left" | "right";
  readonly exploration?: "resume" | "direct";
  readonly commandView?: "scene" | "ribbon";
  readonly actionSlots?: Readonly<Partial<Record<GameplayDevice, BranchInvestigationSlots>>>;
  readonly fieldLayout?: FieldLayout;
  readonly actionLooks?: BranchInvestigationCommandLooks;
  readonly progress?: BranchInvestigationProgress;
  readonly guidance?: BranchInvestigationGuidance;
}

export const BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT = 24;
export const BRANCH_INVESTIGATION_DETAIL_LIMIT = 400;

type Scope = { sceneId: string; choiceId: string };
const record = (value: JsonValue | undefined): JsonObject | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;
const validActionLabel = (value: JsonValue | undefined): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= BRANCH_INVESTIGATION_MOVE_LABEL_LIMIT && !/[\r\n\u0000]/u.test(value);
function validReadingText(text: JsonValue | undefined): text is string {
  return typeof text === "string" && !!text.trim() && text.length <= BRANCH_INVESTIGATION_DETAIL_LIMIT && !text.includes("\u0000");
}
function readConversation(value: JsonValue | undefined, topics: NonNullable<BranchInvestigation["topics"]>): BranchInvestigation["conversation"] {
  const row = record(value);
  if (!row || !validActionLabel(row.speaker) || !validReadingText(row.prompt) ||
      (row.layout !== undefined && row.layout !== "left" && row.layout !== "right") ||
      (row.skin !== undefined && row.skin !== "ink")) return;
  const point = readInvestigationPoint(row.point);
  if (row.point !== undefined && !point) return;
  const confirmations = Object.fromEntries(Object.entries(record(row.confirmations) ?? {}).flatMap(([id, raw]) => {
    const value=record(raw);
    if (!Object.hasOwn(topics,id) || !value || !validReadingText(value.prompt) || !validActionLabel(value.label)) return [];
    return [[id,{ prompt:value.prompt.trim(), label:value.label.trim() }] as const];
  }));
  const replies = Object.fromEntries(Object.entries(record(row.replies) ?? {}).flatMap(([id, line]) =>
    Object.hasOwn(topics, id) && (line === "" || validReadingText(line)) ? [[id, line.trim()]] : []));
  return { speaker:row.speaker.trim(), prompt:row.prompt.trim(), ...(row.layout ? { layout:row.layout } : {}),
    ...(Object.keys(confirmations).length ? {confirmations} : {}),
    ...(row.skin ? { skin:row.skin } : {}), ...(point ? { point } : {}), ...(Object.keys(replies).length ? { replies } : {}) };
}
function isReadingPortrait(value: JsonValue | undefined): value is InvestigationReadingPortrait {
  const row = record(value);
  return !!row && typeof row.asset === "string" && !!row.asset.trim() &&
    (row.position === "left" || row.position === "center" || row.position === "right");
}
function readInspectionReading(raw: JsonValue | undefined): InvestigationReading | undefined {
  const reading = record(raw);
  if (!reading || (reading.finish !== "option" && reading.finish !== "return") ||
      (reading.pace !== undefined && reading.pace !== "project" && !(typeof reading.pace === "number" && Number.isInteger(reading.pace) && reading.pace >= 1 && reading.pace <= 120)) ||
      (reading.finishLabel !== undefined && (typeof reading.finishLabel!=="string" || !reading.finishLabel.trim() || reading.finishLabel.length>10)) ||
      (reading.speaker !== undefined && !validActionLabel(reading.speaker)) ||
      (reading.portrait !== undefined && !isReadingPortrait(reading.portrait)) ||
      !Array.isArray(reading.pages) || reading.pages.length >= INVESTIGATION_READING_PAGE_LIMIT) return;
  const pages: InvestigationReadingPage[] = [];
  for (const rawPage of reading.pages) {
    const page = record(rawPage);
    if (!page || !validReadingText(page.text) || (page.speaker !== undefined && !validActionLabel(page.speaker)) ||
        (page.portrait !== undefined && !isReadingPortrait(page.portrait))) return;
    pages.push({ text: page.text.trim(), ...(typeof page.speaker === "string" ? { speaker: page.speaker.trim() } : {}),
      ...(page.portrait ? { portrait: page.portrait } : {}) });
  }
  return { finish: reading.finish, ...(reading.finish==="option" && typeof reading.finishLabel==="string" ? {finishLabel:reading.finishLabel.trim()} : {}), pages, ...(reading.pace !== undefined ? {pace:reading.pace} : {}), ...(typeof reading.speaker === "string" ? { speaker: reading.speaker.trim() } : {}),
    ...(reading.portrait ? { portrait: reading.portrait } : {}) };
}
function readPointDetail(value: JsonValue | undefined): BranchInvestigationPointDetail | undefined {
  const detail = record(value);
  if (!detail || !validReadingText(detail.text) ||
      (detail.actionLabel !== undefined && !validActionLabel(detail.actionLabel))) return;
  if (detail.reading !== undefined) {
    const reading = readInspectionReading(detail.reading);
    if (!reading) return;
    return { text: detail.text.trim(), reading };
  }
  return { text: detail.text.trim(), ...(validActionLabel(detail.actionLabel) ? { actionLabel: detail.actionLabel.trim() } : {}) };
}
function readObjectActions(raw: JsonValue | undefined, owner: string, available: ReadonlySet<unknown>, occupied: ReadonlySet<unknown>) {
  if (!Array.isArray(raw)) return;
  const actions: InvestigationObjectAction[] = [];
  for (const value of raw) {
    const row = record(value);
    if (!row || typeof row.optionId !== "string" || !available.has(row.optionId) ||
        (row.optionId !== owner && occupied.has(row.optionId)) || actions.some(action => action.optionId === row.optionId) ||
        typeof row.icon !== "string" || !Object.hasOwn(investigationObjectIcons, row.icon) ||
        (row.label !== undefined && !validActionLabel(row.label))) continue;
    actions.push({optionId:row.optionId, icon:row.icon as InvestigationObjectAction["icon"], ...(typeof row.label === "string" ? {label:row.label.trim()} : {})});
  }
  return actions.some(action => action.optionId === owner) ? actions : undefined;
}
const booleanVariableIds = (project: CanonicalProject) => new Set(project.variables.variables
  .flatMap(variable => variable.type === "boolean" && typeof variable.id === "string" ? [variable.id] : []));

export function isBranchInvestigationSlots(value: JsonValue | undefined): value is BranchInvestigationSlots {
  const slots = record(value);
  if (!slots) return false;
  const cells = new Set<string>();
  for (const [id, raw] of Object.entries(slots)) {
    const slot = record(raw);
    if (!Object.hasOwn(branchInvestigationCommands, id) || !slot) return false;
    const { dock, row, column, columns } = slot;
    if (dock !== "above" && dock !== "below") return false;
    if (typeof row !== "number" || !Number.isInteger(row) || row < 1 || row > BRANCH_INVESTIGATION_GRID_ROWS ||
      typeof column !== "number" || !Number.isInteger(column) || column < 1 ||
      typeof columns !== "number" || !Number.isInteger(columns) || columns < 2 ||
      column + columns - 1 > BRANCH_INVESTIGATION_GRID_COLUMNS) return false;
    for (let occupied = column; occupied < column + columns; occupied++) {
      const key = `${dock}:${row}:${occupied}`;
      if (cells.has(key)) return false;
      cells.add(key);
    }
  }
  return true;
}

function isBranchInvestigationCommandLooks(value: JsonValue | undefined): value is BranchInvestigationCommandLooks {
  const looks = record(value);
  return !!looks && Object.entries(looks).every(([id, look]) =>
    Object.hasOwn(branchInvestigationCommands, id) && isWebLayoutComponentAppearance(look, true) &&
    Object.entries(look).every(([state, style]) => state !== "selected" &&
      Object.keys(record(style) ?? {}).every(key => key === "color" || key === "background" || key === "borderColor")));
}

function readProgress(project: CanonicalProject, value: JsonValue | undefined): BranchInvestigationProgress | undefined {
  const progress = record(value);
  if (!progress || typeof progress.title !== "string" || !progress.title.trim() || !Array.isArray(progress.items)) return;
  const available = new Set(readSharedInventory(project).items.map(item => item.id));
  const items: BranchInvestigationProgressItem[] = [];
  for (const raw of progress.items) {
    const item = record(raw);
    if (!item || typeof item.itemId !== "string" || !available.delete(item.itemId)) continue;
    const hint = typeof item.hint === "string" ? item.hint.trim() : "";
    items.push({ itemId: item.itemId, ...(hint ? { hint } : {}) });
  }
  if (items.length) return { title: progress.title.trim(), items };
}

function readCondition(value: JsonValue | undefined, items: ReadonlySet<string>, flags: ReadonlySet<string>): InvestigationCondition | undefined {
  const condition = record(value);
  if (typeof condition?.itemId === "string" && items.has(condition.itemId) && !Object.hasOwn(condition, "variableId"))
    return { itemId: condition.itemId };
  if (typeof condition?.variableId === "string" && flags.has(condition.variableId) && !Object.hasOwn(condition, "itemId"))
    return { variableId: condition.variableId };
}

function readRevisit(value: JsonValue | undefined, items: ReadonlySet<string>, flags: ReadonlySet<string>): InvestigationRevisit | undefined {
  const row = record(value);
  if (!row || (row.label !== undefined && !validActionLabel(row.label))) return;
  const when = readCondition(row.when, items, flags);
  const detail = readPointDetail(row.detail);
  if (when && detail?.reading?.finish === "return")
    return { when, detail, ...(typeof row.label === "string" ? { label: row.label.trim() } : {}) };
}

function readGuidance(project: CanonicalProject, ids: ReadonlySet<unknown>, value: JsonValue | undefined): BranchInvestigationGuidance | undefined {
  const guide = record(value);
  if (!guide || typeof guide.title !== "string" || !guide.title.trim() ||
    guide.title.length > BRANCH_INVESTIGATION_GUIDE_TITLE_LIMIT || !Array.isArray(guide.steps)) return;
  const items = new Set(readSharedInventory(project).items.map(item => item.id));
  const flags = booleanVariableIds(project);
  const steps: BranchInvestigationGuidanceStep[] = [];
  const used = new Set<string>();
  for (const raw of guide.steps) {
    const row = record(raw);
    if (!row || typeof row.optionId !== "string" || !ids.has(row.optionId) || used.has(row.optionId) ||
      typeof row.text !== "string" || !row.text.trim() || row.text.length > BRANCH_INVESTIGATION_GUIDE_TEXT_LIMIT) continue;
    const base = { optionId: row.optionId, text: row.text.trim() };
    if (row.until === undefined) steps.push(base);
    else {
      const until = readCondition(row.until, items, flags);
      if (!until) continue;
      steps.push({ ...base, until });
    }
    used.add(row.optionId);
  }
  return steps.length ? { title: guide.title.trim(), steps, ...(guide.pinToScene === true ? {pinToScene:true,...(guide.markOption === true ? {markOption:true} : {}),...(guide.locate === true ? {locate:true} : {})} : {}) } : undefined;
}

function optionIds(project: CanonicalProject, { sceneId, choiceId }: Scope) {
  const choice = project.scripts[sceneId]?.statements.find(row => row.id === choiceId && row.kind === "choice");
  if (!choice || !Array.isArray(choice.options)) return;
  return new Set(choice.options.map(option => record(option)?.id));
}

function readProp(project:CanonicalProject,value:JsonValue | undefined) {
  const row=record(value);
  if (!row || typeof row.image!=="string" || typeof row.angle!=="number" ||
      !Number.isFinite(row.angle) || Math.abs(row.angle)>180 ||
      !webPlayerCoverAssets(project).some(asset=>(asset.assetId ?? asset.id)===row.image)) return;
  return {image:row.image,angle:row.angle};
}

export function readBranchInvestigation(project: CanonicalProject, scope: Scope): BranchInvestigation | undefined {
  const saved = record(record(project.scripts[scope.sceneId]?.preservedFields?.branchInvestigations)?.[scope.choiceId]);
  if (!saved || typeof saved.image !== "string" || !saved.image) return;
  const ids = optionIds(project, scope);
  if (!ids) return;
  const flags = booleanVariableIds(project);
  const items = new Set(readSharedInventory(project).items.map(item => item.id));
  const points: Record<string, BranchInvestigationPoint> = Object.fromEntries(Object.entries(record(saved.points) ?? {}).flatMap(([id, point]) => {
    const position = ids.has(id) ? readInvestigationPoint(point) : undefined;
    if (!position) return [];
    const detail = readPointDetail(record(point)?.detail);
    const icon = record(point)?.markerIcon;
    const prop = position.area && readProp(project,record(point)?.prop);
    const revisit = readRevisit(record(point)?.revisit, items, flags);
    return [[id, { x:position.x, y:position.y, ...(prop ? {prop} : {}), ...(isObjectIcon(icon) ? {markerIcon:icon} : {}), ...(position.area ? { area:{...position.area} } : {}), ...(detail ? { detail } : {}), ...(revisit ? {revisit} : {}) }]];
  }));
  const routes = Array.isArray(saved.routes) ? [...new Set(saved.routes.filter((id): id is string =>
    typeof id === "string" && ids.has(id) && !Object.hasOwn(points, id)))] : [];
  const routeImages = Object.fromEntries(Object.entries(record(saved.routeImages) ?? {}).flatMap(([id, photo]) =>
    routes.includes(id) && typeof photo === "string" && webPlayerCoverAssets(project).some(asset => (asset.assetId ?? asset.id) === photo) ? [[id,photo]] : []));
  const routePoints = Object.fromEntries(Object.entries(record(saved.routePoints) ?? {}).flatMap(([id, raw]) => {
    const point = readInvestigationPoint(raw);
    return routes.includes(id) && point ? [[id, { x: point.x, y: point.y }]] : [];
  }));
  const topics = Object.fromEntries(Object.entries(record(saved.topics) ?? {}).flatMap(([id, flag]) =>
    ids.has(id) && typeof flag === "string" && !Object.hasOwn(points, id) && !routes.includes(id)
      ? [[id, flags.has(flag) ? flag : ""]] : []));
  const itemOption = (id: JsonValue | undefined) => typeof id === "string" && ids.has(id) &&
    !Object.hasOwn(points, id) && !routes.includes(id) && !Object.hasOwn(topics, id) ? id : undefined;
  const evidence = itemOption(saved.evidenceOption);
  const present = itemOption(saved.presentOption);
  const occupied = new Set([...Object.keys(points), ...routes, ...Object.keys(topics), evidence, present]);
  const rawPoints = record(saved.points);
  for (const [id, point] of Object.entries(points)) {
    const actions = readObjectActions(record(rawPoints?.[id])?.actions, id, ids, occupied);
    if (actions) points[id] = {...point, actions};
  }
  const progress = readProgress(project, saved.progress);
  const cursor = readInvestigationPoint(saved.entryCursor);
  const conversation = Object.keys(topics).length ? readConversation(saved.conversation, topics) : undefined;
  const guidance = readGuidance(project, ids, saved.guidance);
  const slots = record(saved.actionSlots);
  const actionSlots = Object.fromEntries((["desktop", "mobile"] as const).flatMap(device =>
    isBranchInvestigationSlots(slots?.[device]) ? [[device, slots[device]]] : []));
  const source: BranchInvestigation = {
    image: saved.image,
    points,
    ...(routes.length ? { routes } : {}),
    ...(Object.keys(routeImages).length ? {routeImages} : {}),
    ...(Object.keys(routePoints).length ? {routePoints} : {}),
    ...(routes.length && validActionLabel(saved.moveLabel) ? { moveLabel: saved.moveLabel.trim() } : {}),
    ...((Object.keys(points).length || Object.keys(routePoints).length || conversation?.point) && validActionLabel(saved.inspectLabel) ? { inspectLabel: saved.inspectLabel.trim() } : {}),
    ...(Object.keys(topics).length ? { topics, ...(validActionLabel(saved.talkLabel) ? { talkLabel: saved.talkLabel.trim() } : {}) } : {}),
    ...(evidence ? { evidenceOption: evidence, ...(saved.menuRecord===true ? {menuRecord:true} : {}) } : {}),
    ...(present && present !== evidence ? { presentOption: present } : {}),
    ...(saved.actionsAbove === true ? { actionsAbove: true } : {}),
    ...(saved.presentation === "stage" || saved.presentation === "field" ? { presentation: saved.presentation } : {}),
    ...(cursor ? { entryCursor: { x: cursor.x, y: cursor.y } } : {}),
    ...(conversation ? { conversation } : {}),
    ...(saved.markerView === "icons" ? { markerView: "icons" as const } : {}),
    ...(routes.length && saved.directMove === true ? {directMove:true as const} : {}),
    ...(saved.guideDock === "commands" || saved.guideDock === "primary" ? {guideDock: saved.guideDock as "commands" | "primary"} : {}),
    ...(saved.objectShortcuts === "hover" || saved.objectShortcuts === "guide" || saved.objectShortcuts === "action" || saved.objectShortcuts === "beacon" ? {objectShortcuts:saved.objectShortcuts as NonNullable<BranchInvestigation["objectShortcuts"]>} : {}),
    ...(saved.probeInput === "place" || saved.probeInput === "identify" ? { probeInput: saved.probeInput as "place" | "identify" } : {}),
    ...(saved.objectCommands === "compact" ? { objectCommands: "compact" as const } : {}),
    ...(saved.locationBadge === "left" || saved.locationBadge === "right" ? { locationBadge: saved.locationBadge } : {}),
    ...(saved.exploration === "direct" || saved.exploration === "resume" ? { exploration: saved.exploration } : {}),
    ...(saved.commandView === "scene" || saved.commandView === "ribbon" ? { commandView: saved.commandView } : {}),
    ...(Object.keys(actionSlots).length ? { actionSlots } : {}),
    ...(isBranchInvestigationCommandLooks(saved.actionLooks) ? { actionLooks: saved.actionLooks } : {}),
    ...(progress ? { progress } : {}),
    ...(guidance ? { guidance } : {}),
  };
  const fieldLayout = readFieldLayout(saved.fieldLayout,source,flags,items);
  return fieldLayout ? {...source,fieldLayout} : source;
}

export function applyBranchInvestigation(project: CanonicalProject, scope: Scope, value: BranchInvestigation | undefined): CanonicalProject {
  const script = project.scripts[scope.sceneId];
  const ids = optionIds(project, scope);
  if (!script || !ids) throw Error("找不到这个剧情分支。");
  if (value && !webPlayerCoverAssets(project).some(asset => (asset.assetId ?? asset.id) === value.image))
    throw Error("请选择工程中的图片作为调查画面。");
  if (value && Object.entries(value.points).some(([id, point]) => !ids.has(id) || !readInvestigationPoint(point)))
    throw Error("请选择当前分支的选项，并把位置放在画面内。");
  if (value) {
    if (Object.values(value.points).some(point => point.detail !== undefined && !readPointDetail(point.detail)))
      throw Error("热点详情需要 1 至 400 字正文。操作文字须为 1 至 24 字的单行文字。");
    const assigned = [...Object.keys(value.points), ...(value.routes ?? []), ...Object.keys(value.topics ?? {}),
      ...[value.evidenceOption, value.presentOption].filter(id => id !== undefined)];
    if (assigned.some(id => !ids.has(id)) || new Set(assigned).size !== assigned.length)
      throw Error("每个选项只能作为一个热点、地点、话题或道具命令入口。");
    const occupied = new Set(assigned);
    const flags = booleanVariableIds(project);
    const items = new Set(readSharedInventory(project).items.map(item => item.id));
    for (const [id, point] of Object.entries(value.points)) {
      if (point.prop!==undefined && (!point.area || !readProp(project,point.prop)))
        throw Error("现场实物图需要矩形范围、工程图片和 −180 至 180 度的倾斜角度。");
      if (point.markerIcon !== undefined && !isObjectIcon(point.markerIcon)) throw Error("现场物件图标无效。");
      if (point.revisit !== undefined && !readRevisit(point.revisit, items, flags))
        throw Error("复查对白需要有效的道具或开关条件，以及读完返回现场的对白。");
      for (const reading of [point.detail?.reading, point.revisit?.detail.reading]) if (reading && [reading, ...reading.pages].some(page => page.portrait &&
          !itemFeedbackStageAssetOptions(project, "image").some(asset => (asset.assetId ?? asset.id) === page.portrait!.asset)))
        throw Error("调查对白的立绘需要使用工程内的图片。");
      if (point.actions !== undefined && (!Array.isArray(point.actions) || !point.actions.length ||
          readObjectActions(point.actions, id, ids, occupied)?.length !== point.actions.length))
        throw Error("物件动作必须包含自身选项。其他动作请选择未占用的分支，名称最多 24 字。");
    }
    if ([value.moveLabel, value.inspectLabel, value.talkLabel].some(label => label !== undefined && !validActionLabel(label)))
      throw Error("操作按钮文字须为 1 至 24 字的单行文字。");
    if (Object.values(value.topics ?? {}).some(flag => flag !== "" && !flags.has(flag)))
      throw Error("请选择布尔变量记录已交谈状态。");
    if (value.routeImages && Object.entries(value.routeImages).some(([id,photo]) =>
      !value.routes?.includes(id) || !webPlayerCoverAssets(project).some(asset => (asset.assetId ?? asset.id) === photo)))
      throw Error("目的地预览图需要有效的地点选项和图片。");
    if (value.fieldLayout && !readFieldLayout(value.fieldLayout,value,flags,items,true))
      throw Error("请检查自由布局的范围、显示条件和绑定，每个现场操作只保留一次。");
    if (value.actionSlots && Object.entries(value.actionSlots).some(([device, slots]) =>
      device !== "desktop" && device !== "mobile" || !isBranchInvestigationSlots(slots)))
      throw Error("现场按钮超出网格或占用了同一个位置。");
    if (value.actionLooks && !isBranchInvestigationCommandLooks(value.actionLooks))
      throw Error("现场按钮的状态颜色无效。");
    if (value.presentation !== undefined && value.presentation !== "stage" && value.presentation !== "field")
      throw Error("调查画面的呈现方式无效。");
    if (value.markerView !== undefined && value.markerView !== "icons") throw Error("现场物件标记方式无效。");
    if (value.directMove !== undefined && (value.directMove !== true || !value.routes?.length)) throw Error("请选择有效的移动方式。");
    if (value.guideDock !== undefined && value.guideDock !== "commands" && value.guideDock !== "primary") throw Error("请选择有效的现场目标位置。");
    if (value.objectShortcuts !== undefined && value.objectShortcuts !== "hover" && value.objectShortcuts !== "guide" && value.objectShortcuts !== "action" && value.objectShortcuts !== "beacon") throw Error("物件直达方式无效。");
    if (value.probeInput !== undefined && value.probeInput !== "place" && value.probeInput !== "identify") throw Error("放大镜确认方式无效。");
    if (value.objectCommands !== undefined && value.objectCommands !== "compact") throw Error("物件动作样式无效。");
    if (value.entryCursor !== undefined && !readInvestigationPoint(value.entryCursor)) throw Error("调查起点应位于现场图内。");
    if (value.conversation !== undefined && (!Object.keys(value.topics ?? {}).length || !readConversation(value.conversation, value.topics ?? {})))
      throw Error("请为交谈配置话题、人物名称和开场白，并将交谈点放在画面内。");
    const confirmations=value.conversation?.confirmations;
    if (confirmations !== undefined && (!record(confirmations) || Object.entries(confirmations).some(([id,action]) =>
      !Object.hasOwn(value.topics ?? {},id) || !action || !validReadingText(action.prompt) || !validActionLabel(action.label))))
      throw Error("请为需要确认的话题填写说明和按钮文字。");
    if (value.conversation?.replies !== undefined && (!record(value.conversation.replies) || Object.entries(value.conversation.replies).some(([id,line]) =>
      !Object.hasOwn(value.topics ?? {}, id) || (line !== "" && !validReadingText(line)))))
      throw Error("接续对白需要关联本地点的话题，正文最多 400 字。");
    if (value.locationBadge !== undefined && value.locationBadge !== "left" && value.locationBadge !== "right") throw Error("现场地点牌的位置无效。");
    if (value.exploration !== undefined && value.exploration !== "direct" && value.exploration !== "resume") throw Error("调查进入方式无效。");
    if (value.routePoints && Object.entries(value.routePoints).some(([id, point]) => !value.routes?.includes(id) || !readInvestigationPoint(point)))
      throw Error("请为移动选项选择画面内的出口位置。");
    if (value.commandView !== undefined && value.commandView !== "scene" && value.commandView !== "ribbon")
      throw Error("调查操作的显示方式无效。");
    if (value.progress && readProgress(project, value.progress)?.items.length !== value.progress.items.length)
      throw Error("进度清单需要标题，并且只能添加工程中存在的道具，同一道具只能添加一次。");
    if (value.guidance && readGuidance(project, ids, value.guidance)?.steps.length !== value.guidance.steps.length)
      throw Error("任务引导需要标题、提示文字和有效的完成条件，同一分支选项只能引导一次。");
  }

  const { branchInvestigations, ...preserved } = script.preservedFields ?? {};
  const next = { ...record(branchInvestigations) };
  if (value) next[scope.choiceId] = value;
  else delete next[scope.choiceId];
  return { ...project, scripts: { ...project.scripts, [scope.sceneId]: {
    ...script, preservedFields: { ...preserved, ...(Object.keys(next).length ? { branchInvestigations: next } : {}) },
  } } };
}
