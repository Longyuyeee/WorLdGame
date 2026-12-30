import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createVariableEntity, defaultWebRouteMap, defaultWebRouteMapBookmarks, isWebPlayerSkin, defaultWebPlayerSkin, loadProject, migrateS0Project } from "@world-studio/project-domain";
import { advancePlayerCore, backPlayerCoreToHistoryEntryV1, selectPlayerCoreChoice, createPlayerCore, createPlayerCoreSnapshotV1, startPlayerCore } from "@world-studio/player-core";
import { hasRouteReturn, PlayerRouteMap } from "./PlayerRouteMap";
import { matchesRouteReminder } from "./RouteDepartureDialog";
import { isPlayerRouteBookmarks, makePlayerRouteBookmark } from "./player-route-bookmarks";

const base = loadProject(migrateS0Project({ schemaVersion: 0, id: "tide_route", title: "潮汐线索", entrySceneId: "pier", characters: [], scenes: [
  { id: "pier", title: "栈桥", statements: [{ kind: "choice", id: "crossroad", prompt: "往哪里走？", options: [
    { id: "go_west", label: "向西", targetSceneId: "west" },
    { id: "go_east", label: "向东", targetSceneId: "east" }
  ] }] },
  { id: "west", title: "西侧", statements: [
    { kind: "set", id: "mark_west", variable: "marked", expression: "true" },
    { kind: "narration", id: "west_first", textId: "west_first_text", text: "一排旧系船桩。" },
    { kind: "narration", id: "west_second", textId: "west_second_text", text: "桥面留下了水痕。" },
    { kind: "end", id: "west_end", endingName: "灯暗了" }
  ] },
  { id: "east", title: "东侧", statements: [
    { kind: "narration", id: "east_first", textId: "east_first_text", text: "灯塔亮了。" },
    { kind: "end", id: "east_end", endingName: "天亮了" }
  ] }
] }).files);
const project = { ...base, variables: { ...base.variables, variables: [createVariableEntity("marked", "到过西侧", "boolean", false, "story")] } };
const settings = { ...defaultWebRouteMap, enabled: true, title: "潮汐路线图", markers: [
  { sceneId: "pier", title: "第一处分岔" }, { sceneId: "west" }, { sceneId: "east" }
] };
const initial = startPlayerCore(createPlayerCore(project), project);
const forkId = createPlayerCoreSnapshotV1(initial).history!.activeEntries[0]!.entryId;

it("identifies same-title marks without removing or returning to the wrong checkpoint", () => {
  const west = selectPlayerCoreChoice(initial, "go_west");
  const fork = makePlayerRouteBookmark(initial.historySession!.checkpoints[1]!.state);
  const next = makePlayerRouteBookmark(west.runtimeState!);
  const onRemove = vi.fn(), onNavigate = vi.fn();
  render(<PlayerRouteMap settings={{ ...settings, presentation:"chart", bookmarks:defaultWebRouteMapBookmarks,
    markers:[{sceneId:"pier",title:"车站"},{sceneId:"west",title:"车站"}] }}
    scenes={project.scenes} history={createPlayerCoreSnapshotV1(west).history!} session={west.historySession!} canNavigate
    bookmarks={{records:[next, fork], canPlace:true, onPlace:vi.fn(), onRemove}} onNavigate={onNavigate}/>);
  fireEvent.click(screen.getByRole("button", {name:"标记 · 车站 · 01"}));
  expect(screen.getByText("车站 · 01 · 已放置标记")).toBeVisible();
  expect(onNavigate).not.toHaveBeenCalled();
  expect(onRemove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", {name:"移除标记"}));
  expect(onRemove).toHaveBeenCalledExactlyOnceWith(fork.fingerprint);
});

it("lets readers inspect a marked fork on the chart before spending the mark", () => {
  const fork = makePlayerRouteBookmark(initial.historySession!.checkpoints[1]!.state);
  const west = selectPlayerCoreChoice(initial, "go_west");
  const onNavigate = vi.fn();
  render(<PlayerRouteMap settings={{ ...settings, presentation: "chart", openFirst: true,
    bookmarks: { ...defaultWebRouteMapBookmarks, name: "潮签", onlyBookmarks: true } }}
    scenes={project.scenes} history={createPlayerCoreSnapshotV1(west).history!} session={west.historySession!} canNavigate
    bookmarks={{ records: [fork], canPlace: true, onPlace: vi.fn(), onRemove: vi.fn() }} onNavigate={onNavigate}/>);
  const chart = within(screen.getByRole("region", { name: "潮汐路线图" }));
  expect(chart.queryByRole("button", { name: /东侧/ })).toBeNull();
  fireEvent.click(chart.getByRole("button", { name: "潮签 · 第一处分岔" }));
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(chart.getByRole("button", { name: "使用潮签返回" }));
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(forkId, fork.fingerprint);
});

it("validates the optional map configuration and rejects duplicate checkpoint scenes", () => {
  const skin = defaultWebPlayerSkin();
  expect(isWebPlayerSkin(skin)).toBe(true);
  expect(isWebPlayerSkin({ ...skin, routeMap: settings })).toBe(true);
  expect(isWebPlayerSkin({ ...skin, routeMap: { ...settings, markers: [...settings.markers, settings.markers[0]] } })).toBe(false);
  expect(isWebPlayerSkin({ ...skin, routeMap: { ...settings, bookmarks: defaultWebRouteMapBookmarks } })).toBe(true);
  expect(isWebPlayerSkin({ ...skin, routeMap: { ...settings, bookmarks: { ...defaultWebRouteMapBookmarks, limit: 0 } } })).toBe(false);
});

it("places an exact mark, navigates by it after progress rebases, and declines off-route markers", () => {
  const onPlace = vi.fn(), onNavigate = vi.fn(), onRemove = vi.fn();
  const markedSettings = { ...settings, bookmarks: { ...defaultWebRouteMapBookmarks, name: "潮签", onlyBookmarks: true } };
  const fork = makePlayerRouteBookmark(initial.historySession!.checkpoints[1]!.state);
  const west = selectPlayerCoreChoice(initial, "go_west");
  const westMark = makePlayerRouteBookmark(west.runtimeState!);
  const element = (state: typeof initial, records: readonly (typeof fork)[]) => <PlayerRouteMap settings={markedSettings}
    scenes={project.scenes} history={createPlayerCoreSnapshotV1(state).history!} session={state.historySession!} canNavigate
    bookmarks={{ records, onPlace, onRemove, canPlace: true }} onNavigate={onNavigate}/>;
  const view = render(element(initial, []));
  fireEvent.click(screen.getByRole("button", { name: "在此放置潮签" }));
  expect(onPlace).toHaveBeenCalledExactlyOnceWith(fork);
  expect(isPlayerRouteBookmarks([fork, westMark])).toBe(true);
  expect(isPlayerRouteBookmarks([fork, fork])).toBe(false);
  expect(makePlayerRouteBookmark({ ...initial.runtimeState!, metaProgress: {
    ...initial.runtimeState!.metaProgress, readTextIds: ["west_first_text"],
  } })).toEqual(fork);

  view.rerender(element(west, [fork, westMark]));
  expect(screen.getByRole("button", { name: "在此放置潮签" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "回到第一处分岔" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "使用潮签返回第一处分岔" }));
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(forkId, fork.fingerprint);

  const other = selectPlayerCoreChoice(backPlayerCoreToHistoryEntryV1(west, forkId), "go_east");
  expect(hasRouteReturn(createPlayerCoreSnapshotV1(other).history!, other.historySession!, [westMark])).toBe(false);
  view.rerender(element(other, [fork, westMark]));
  expect(screen.getByRole("button", { name: "使用潮签返回第一处分岔" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "使用潮签返回西侧" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "移除西侧的潮签" }));
  expect(onRemove).toHaveBeenCalledExactlyOnceWith(westMark.fingerprint);
});

it("only reveals visited scenes, returns to the exact checkpoint and displays the old branch as an excerpt", () => {
  const picked = advancePlayerCore(selectPlayerCoreChoice(initial, "go_west"));
  expect(picked.runtimeState?.variables.marked).toBe(true);
  const onNavigate = vi.fn();
  const element = (state: typeof initial) => <PlayerRouteMap settings={settings} scenes={project.scenes}
    history={createPlayerCoreSnapshotV1(state).history!} session={state.historySession!} canNavigate onNavigate={onNavigate}/>;
  const view = render(element(picked));
  const map = screen.getByRole("region", { name: "潮汐路线图" });
  expect(within(map).queryByRole("heading", { name: "东侧" })).toBeNull();
  expect(within(map).getAllByRole("heading", { name: "西侧" })).toHaveLength(1);
  fireEvent.click(within(map).getByRole("button", { name: "回到第一处分岔" }));
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(forkId);

  const backed = backPlayerCoreToHistoryEntryV1(picked, forkId);
  expect(backed.runtimeState?.variables.marked).toBe(false);
  view.rerender(element(backed));
  expect(within(map).getByText("曾读至此")).toBeInTheDocument();
  expect(within(map).queryByRole("button", { name: "回到西侧" })).toBeNull();
  view.rerender(element(selectPlayerCoreChoice(backed, "go_east")));
  expect(within(map).getByRole("heading", { name: "东侧" }).parentElement).toHaveAttribute("aria-current", "location");
  expect(within(map).getByRole("list", { name: "曾走过的分支" })).toHaveTextContent("一排旧系船桩。");
  expect(within(map).queryByRole("button", { name: "回到西侧" })).toBeNull();
});

it("opens a return guide on the nearest valid mark, with no jump until confirmation", () => {
  const west = selectPlayerCoreChoice(initial, "go_west");
  const next = advancePlayerCore(west);
  const history = createPlayerCoreSnapshotV1(next).history!;
  const markAt = (i: number) => makePlayerRouteBookmark(next.historySession!.checkpoints[i]!.state);
  const fork = markAt(1);
  const here = markAt(2);
  const onNavigate = vi.fn();
  const props = {
    settings: { ...settings, presentation: "chart" as const, bookmarks: defaultWebRouteMapBookmarks },
    guide: { action: "return" as const, message: "取回物品后可以回到桥边。" },
    scenes: project.scenes, history, session: next.historySession!, canNavigate: true, onNavigate,
    bookmarks: { records: [here, fork], canPlace: true, onPlace: vi.fn(), onRemove: vi.fn() },
  };
  expect(hasRouteReturn(history, props.session, [here])).toBe(true);
  expect(hasRouteReturn(history, props.session, [markAt(history.cursor)])).toBe(false);
  const { rerender } = render(<PlayerRouteMap {...props}/>);
  const action = screen.getByRole("button", {name:"使用标记返回"});
  expect(action).toHaveFocus();
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(action);
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(history.activeEntries[1]!.entryId, here.fingerprint);
  rerender(<PlayerRouteMap {...props} bookmarks={{ ...props.bookmarks, records:[] }}/>);
  expect(screen.getByText(/没有可返回的标记/)).toBeVisible();
  expect(screen.queryByRole("button",{ name:"使用标记返回" })).toBeNull();
});

it("keeps guidance optional and rejects broken completion conditions", () => {
  const complete = {choiceId:"crossroad",optionId:"go_east",prompt:"现在可以向东走了。"};
  const accepts = (guide: unknown) => isWebPlayerSkin({ ...defaultWebPlayerSkin(), routeMap: {
    ...settings, markers:[{sceneId:"pier", guide}]
  }});
  expect(accepts({action:"place",complete,placedPrompt:"可以出发了"})).toBe(true);
  expect(accepts({action:"return",placedPrompt:"出发"})).toBe(false);
  expect(accepts({action:"place",placedPrompt:"  "})).toBe(false);
  expect(accepts({action:"return",complete})).toBe(false);
  expect(accepts({action:"place",complete:{...complete, prompt:" "}})).toBe(false);
  expect(accepts({action:"place",message:"x".repeat(49)})).toBe(false);
  expect(accepts({action:"place",beforeLeaving:{}})).toBe(true);
  expect(accepts({action:"place",beforeLeaving:{option:{choiceId:"x"}}})).toBe(false);
  expect(accepts({action:"return",beforeLeaving:{}})).toBe(false);
  expect(accepts({action:"place",beforeLeaving:{prompt:"x".repeat(49)}})).toBe(false);
});

it("only warns for the configured choice and option, unless all ordinary options were selected", () => {
  const option = {choiceId:"crossroad",optionId:"go_west"};
  const guide = {action:"place" as const, beforeLeaving:{option, prompt:"先留个记号吗？"}};
  expect(matchesRouteReminder(guide,"crossroad","go_west")).toBe(true);
  expect(matchesRouteReminder(guide,"crossroad","go_east")).toBe(false);
  expect(matchesRouteReminder(guide,"next","go_west")).toBe(false);
  expect(matchesRouteReminder({action:"place",beforeLeaving:{}},"next","go_west")).toBe(true);
  expect(matchesRouteReminder({action:"place"},"next","go_west")).toBe(false);
  expect(matchesRouteReminder(undefined,"next","go_west")).toBe(false);
});
