import {
  commandOriginKey,
  saveProjectScript,
  sharedItemCandidates,
  sharedItemCaseOrigin,
  type CanonicalProject,
  type ChapterDocument,
  type ItemCommand,
  type ItemCommandOrigin,
  type ItemSource,
  type JsonObject,
  type SharedInventory,
  type SharedItem,
} from "@world-studio/project-domain";
import { choiceOrigins } from "./item-command-authoring";
import { readCase, recipeField } from "./interactive-case";
import { caseGraph } from "./interactive-case-graph";

type Review = "ready" | "review" | "keep";
interface MigrationEntry {
  id: string;
  scene: string;
  prompt: string;
  option: string;
  origin?: ItemCommandOrigin;
  status: Review;
  reason?: string;
  menuConflict: boolean;
}
interface MigrationEvidence {
  id: string;
  item: SharedItem;
  existing?: SharedItem;
  source?: ItemSource;
  sourceLabel: string;
  responseId: string;
  response: string;
  status: Review;
  reason?: string;
}
type ActualChoice = ReturnType<typeof choiceOrigins>[number];

export function canMigrateCaseCommands(chapter: ChapterDocument) {
  return (
    (!!chapter.preservedFields?.[recipeField] && /^chapter_play_[a-z0-9]+$/u.test(chapter.id)) ||
    /^chapter_case_[a-z0-9]+$/u.test(chapter.id)
  );
}

export function inspectCaseCommandMigration(
  project: CanonicalProject,
  config: SharedInventory,
  chapterId: string,
) {
  const chapter = project.chapters.find((row) => row.id === chapterId);
  if (!chapter || !canMigrateCaseCommands(chapter)) throw Error("请选择已有的盘问章节。");
  const legacy = chapter.id.startsWith("chapter_case_");
  const choices = choiceOrigins(project);
  const occupied = new Set((config.commands ?? []).flatMap((command) => command.origins.map(commandOriginKey)));
  const occupiedMenus = new Set(
    (config.commands ?? [])
      .filter((command) => command.trigger === "menu")
      .flatMap((command) => command.origins.map((origin) => JSON.stringify([origin.sceneId, origin.stepId]))),
  );
  const sceneName = (id: string) => project.scenes.find((scene) => scene.id === id)?.title ?? id;
  function inspectEntry(
    sceneId: string,
    current: ActualChoice | undefined,
    book: string,
    reviewBook: boolean,
  ): MigrationEntry {
    const scene = sceneName(sceneId),
      id = current?.key ?? sceneId;
    if (!current)
      return {
        id,
        scene,
        prompt: "",
        option: "旧证物册入口未识别",
        status: "keep",
        reason: "找不到唯一的原证物册选项。",
        menuConflict: false,
      };
    const { origin, prompt, option } = current;
    const menuConflict = occupiedMenus.has(JSON.stringify([origin.sceneId, origin.stepId]));
    let status: Review = "ready",
      reason: string | undefined;
    if (occupied.has(id)) {
      status = "keep";
      reason = "已有命令接管此选项。";
    } else if (current.target !== book) {
      status = "keep";
      reason = "原选项现在通往「" + sceneName(current.target) + "」。";
    } else if (reviewBook) {
      status = "review";
      reason = "原证物册含手写步骤或选项。采用会直接打开新选物框。";
    }
    return { id, scene, prompt, option, origin, status, ...(reason ? { reason } : {}), menuConflict };
  }
  function inspectEvidence(
    item: SharedItem,
    responseId: string,
    sourceLabel: string,
    reviewReason?: string,
    source?: ItemSource,
  ): MigrationEvidence {
    const existing = config.items.find((row) => row.stock === item.stock);
    const stock = project.variables.variables.find((row) => row.id === item.stock);
    let status: Review = reviewReason ? "review" : "ready";
    let reason = reviewReason;
    if (!project.scripts[responseId]?.statements.length) {
      status = "keep";
      reason = "原回应场景缺失或为空。";
    } else if (!legacy && (stock?.type !== "number" || stock.scope !== "story")) {
      status = "keep";
      reason = "找不到原案件的本局数值库存。";
    } else if (
      existing &&
      (existing.caseKey !== item.caseKey || existing.clue !== item.clue || existing.limit !== 1)
    ) {
      status = "keep";
      reason = "共享目录对这份库存已有不同的数量或核实设置。";
    } else if (!existing && config.items.some((row) => row.id === item.id)) {
      status = "keep";
      reason = "此目录标识已被另一个库存使用。";
    } else if (legacy && stock && (stock.type !== "number" || stock.scope !== "story")) {
      status = "keep";
      reason = "预计使用的库存变量已被其他用途占用。";
    }
    return {
      id: item.id,
      item,
      responseId,
      response: sceneName(responseId),
      status,
      sourceLabel,
      ...(existing ? { existing } : {}),
      ...(source ? { source } : {}),
      ...(reason ? { reason } : {}),
    };
  }

  if (legacy) {
    const key = chapter.id.slice("chapter_case_".length),
      prefix = "scene_case_" + key + "_",
      book = prefix + "dossier";
    const sceneIds = chapter.scenePaths.map((path) => path.slice(7, -5)).filter((id) => id.startsWith(prefix));
    const bookOptions = choices.filter((row) => row.origin.sceneId === book);
    const itemPrefix = prefix + "item_";
    const bookEdited =
      project.scripts[book]?.statements.length !== 1 ||
      bookOptions.some((row) => row.target !== prefix + "resume" && !row.target.startsWith(itemPrefix));
    const entries = sceneIds
      .filter((id) => /^line_\d+$/u.test(id.slice(prefix.length)))
      .map((id) => {
        const matches = choices.filter((row) => row.origin.sceneId === id && row.target === book);
        return inspectEntry(id, matches.length === 1 ? matches[0] : undefined, book, bookEdited);
      });
    const evidence = sceneIds
      .filter((id) => /^item_\d+$/u.test(id.slice(prefix.length)))
      .map((id) => {
        const index = id.slice(itemPrefix.length),
          response = prefix + "present_" + index;
        const menus = choices.filter((row) => row.origin.sceneId === id);
        const first = menus[0],
          bookRows = bookOptions.filter((row) => row.target === id);
        const prompt = first?.prompt ?? "",
          separator = prompt.indexOf("｜");
        const itemId = "item_case_" + key + "_" + index;
        const item: SharedItem = {
          id: itemId,
          stock: "stock_" + itemId,
          discoveryId: "seen_case_" + key + "_" + index,
          name: bookRows[0]?.option || (separator < 0 ? "" : prompt.slice(0, separator)) || sceneName(id),
          detail: separator < 0 ? prompt : prompt.slice(separator + 1),
          image: "",
          limit: 1,
        };
        const entryId = prefix + "opening";
        const source: ItemSource = {
          id: "case_entry_" + key + "_" + index,
          item: itemId,
          scene: entryId,
          step: "",
          option: "",
          amount: 1,
          once: true,
        };
        const altered =
          bookRows.length !== 1 ||
          project.scripts[id]?.statements.length !== 1 ||
          menus.length !== 2 ||
          !menus.some((row) => row.target === book) ||
          !menus.some((row) => row.target === response);
        const row = inspectEvidence(
          item,
          response,
          "初次进入原盘问章时发放",
          altered ? "原证物册条目或详情的出示路径有手写改动。" : undefined,
          source,
        );
        const existingSource = config.sources.find(
          (s) => s.item === (row.existing?.id ?? itemId) && s.scene === entryId && !s.step,
        );
        if (existingSource) {
          row.sourceLabel = "沿用原开场来源 · " + (existingSource.once ? "每局一次" : "每次进入");
        }
        return project.scripts[entryId]?.statements.length
          ? row
          : { ...row, status: "keep" as const, reason: "原盘问开场场景缺失，无法发放证物。" };
      });
    return { chapter, legacy, label: "出示证物", entries, evidence };
  }

  const source = chapter.preservedFields![recipeField] as JsonObject;
  const recipe = readCase(source);
  const key = chapter.id.slice("chapter_play_".length),
    prefix = "scene_play_" + key + "_",
    book = prefix + "book";
  const baseline = caseGraph(recipe, key, source.storyCallVersion === 1).scenes;
  function hasHandEdits(id: string) {
    const expected = baseline.get(id)?.steps;
    const actual = project.scripts[id];
    return (
      !!expected &&
      (!actual || saveProjectScript(actual) !== saveProjectScript({ ...actual, statements: expected }))
    );
  }
  const expectedEntries = [...baseline.keys()].filter(
    (id) => id.startsWith(prefix + "line_") || id.startsWith(prefix + "revised_"),
  );
  const bookEdited = hasHandEdits(book);
  const entries = expectedEntries.map((id) => {
    const row = choices.find(
      (choice) => choice.origin.sceneId === id && choice.origin.optionId.endsWith("_menu_dossier"),
    );
    return inspectEntry(id, row, book, bookEdited);
  });
  const evidence = sharedItemCandidates(project)
    .filter((item) => item.caseKey === key)
    .map((item) => {
      const nativeSource = sharedItemCaseOrigin(project, item);
      const detailEdited =
        hasHandEdits(prefix + "detail_" + item.clue) || hasHandEdits(prefix + "verified_" + item.clue);
      return inspectEvidence(
        item,
        prefix + "use_" + item.clue,
        nativeSource?.label ?? "沿用原剧本对库存的变化",
        detailEdited ? "原证物详情含手写步骤或选项。采用会直接进入原回应场景。" : undefined,
      );
    });
  return { chapter, legacy, label: recipe.labels.submit || "出示证物", entries, evidence };
}
export type CaseCommandMigration = ReturnType<typeof inspectCaseCommandMigration>;

export function adoptCaseCommandMigration(
  migration: CaseCommandMigration,
  config: SharedInventory,
  selection: {
    entries: readonly string[];
    evidence: readonly string[];
    trigger: ItemCommand["trigger"];
  },
  fresh: () => string,
) {
  const items = [...config.items],
    sources = [...config.sources],
    routes: ItemCommand["routes"] = [];
  for (const row of migration.evidence) {
    if (!selection.evidence.includes(row.id) || row.status === "keep") continue;
    const item = row.existing ?? { ...row.item, discoveryId: row.item.discoveryId ?? "seen_" + fresh() };
    if (!row.existing) items.push(item);
    const entrySource = row.source;
    if (
      entrySource &&
      !sources.some((source) => source.item === item.id && source.scene === entrySource.scene && !source.step)
    ) {
      const sourceId = sources.some((source) => source.id === entrySource.id)
        ? "grant_" + fresh()
        : entrySource.id;
      sources.push({ ...entrySource, id: sourceId, item: item.id });
    }
    routes.push({ itemId: item.id, targetSceneId: row.responseId, consume: false });
  }
  const origins = migration.entries.flatMap((row) =>
    row.origin &&
    row.status !== "keep" &&
    selection.entries.includes(row.id) &&
    (selection.trigger !== "menu" || !row.menuConflict)
      ? [row.origin]
      : [],
  );
  if (!routes.length) throw Error("请选择至少一件证物。");
  if (!origins.length) throw Error("请选择至少一个可接入的盘问入口。");
  const command: ItemCommand = {
    id: "command_" + fresh(),
    label: migration.label,
    trigger: selection.trigger,
    mode: "submit",
    origins,
    routes,
  };
  return { items, sources, command };
}
