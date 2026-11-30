import { useState, type ReactNode } from "react";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, readWebPlayerAppearance, loadProject, saveProject, type CanonicalProject, type WebReadingObject, type WebReadingEffectPreset, type WebReadingRevealPart } from "@world-studio/project-domain";
import { PlayerAppearanceSettings } from "./PlayerAppearanceSettings";
import { ReadingRevealPartLibrary } from "./ReadingRevealPartLibrary";
vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ project, previewNotice }: { project: CanonicalProject | null; previewNotice?: ReactNode }) => <aside>{previewNotice}<output data-testid="preview">{JSON.stringify(project ? readWebPlayerAppearance(project)?.skin?.readingObjects?.text : null)}</output></aside> }));
const source = { effect: "custom" as const, y: 8, scale: 70, duration: 650, delay: 1200, stagger: 55, color: "#ffd58a", bold: true };
const body: WebReadingObject = { appearance: { normal: { font: "serif", color: "#123456" } }, textMotion: { effect: "wave", amplitude: 3, period: 1600, stagger: 80 }, reveal: { effect: "custom", interval: 100, duration: 500, group: "word", order: "center", groupInterval: 700, x: -12, rotate: -28, phrases: [{ id: "revealphrase_source", enabled: true, match: "all", parts: [{ text: "Every ", value: { color: "#123456", effect: "fade", delay: 800, x: 19 } }, { text: "cue ", value: source }] }] } };
function project() { const original = createProjectTemplate("局部片段", "018f08d8-71a1-7bc2-a627-2f4a843ee543"), scene = original.scenes[0]!; return applyWebPlayerAppearance({ ...original, scripts: { [scene.id]: { ...original.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "text", text: "Every cue must remain ordered." }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: body } } }); }
const click = (name: string) => { const group = screen.queryByRole("group", { name: "手动短语编辑器" }), local = group ? within(group).queryAllByRole("button", { name }) : []; fireEvent.click(local.length === 1 ? local[0]! : screen.getByRole("button", { name })); }, change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } }), preview = (): WebReadingObject => JSON.parse(screen.getByTestId("preview").textContent!);
function open() { fireEvent.click(within(screen.getByRole("navigation", { name: "游戏界面分区" })).getByRole("button", { name: /阅读与选项/u })); for (const name of ["正文", "文字效果", "逐字呈现"]) click(name); }

it("saves a group without its literal, locates another group in time, previews only rhythm, applies once and reopens the project", () => {
  const initial = project(), apply = vi.fn(); render(<PlayerAppearanceSettings project={initial} onChange={apply} onDirtyChange={() => {}} />); open();
  click("编辑时间组第2组：cue"); change("文字组片段名称", "轻弹重音"); click("另存本组为片段"); click("编辑时间组第1组：Every");
  fireEvent.click(screen.getByLabelText("片段取用：入场动效")); fireEvent.click(screen.getByLabelText("片段取用：入场动效"));
  fireEvent.click(screen.getByLabelText("片段取用：文字装饰")); fireEvent.click(screen.getByLabelText("片段取用：文字装饰"));
  click("静音试看文字组取用"); const result = preview(), target = result.reveal!.phrases![0]!.parts[0]!;
  expect(target).toEqual({ text: "Every ", value: { color: "#123456", effect: "fade", x: 19, duration: 650, delay: 1200, stagger: 55 } });
  click("返回当前外观草稿"); expect(preview()).toEqual(body); click("应用片段到本组"); expect(preview()).toEqual(result);
  fireEvent.click(screen.getByLabelText("撤销外观调整")); expect(preview()).toEqual(body); fireEvent.click(screen.getByLabelText("重做外观调整")); expect(preview()).toEqual(result);
  fireEvent.click(screen.getByLabelText("应用玩家外观")); const saved = loadProject(saveProject(apply.mock.lastCall![0])), skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.readingEffectPresets).toEqual([{ id: expect.stringMatching(/^readingfx_/u), name: "轻弹重音", kind: "part", value: source }]); expect(skin.readingObjects!.text).toEqual(result); expect(saved.scripts).toEqual(initial.scripts);
});
it("creates an automatic time group's local rule only on an explicit customize action", () => {
  render(<PlayerAppearanceSettings project={project()} onChange={vi.fn()} onDirtyChange={() => {}} />); open(); click("定制时间组第3组：must");
  expect(screen.getByLabelText("规则中的本组文字")).toHaveValue("must "); change("本组额外延迟 ms", "900");
  const current = preview(); expect(current.reveal!.phrases).toHaveLength(2); expect(current.reveal!.phrases![0]).toEqual(body.reveal!.phrases![0]); expect(current.reveal!.phrases![1]).toMatchObject({ parts: [{ text: "must ", value: { delay: 900 } }] });
  click("编辑时间组第2组：cue"); expect(screen.getByLabelText("规则中的本组文字")).toHaveValue("cue "); expect(screen.getByLabelText("本组额外延迟 ms")).toHaveValue(1200);
});
it("edits local fonts, shadows and continuous effects and borrows only a period without replacing target looks", async () => {
  const initial = project(), apply = vi.fn(); render(<PlayerAppearanceSettings project={initial} onChange={apply} onDirtyChange={() => {}} />); open(); click("编辑时间组第2组：cue");
  fireEvent.click(screen.getByText("本组字体、底色与描边阴影")); fireEvent.click(screen.getByText("本组连续动效 · 继承正文")); await waitFor(() => expect(screen.getByLabelText("本组字体")).toBeInTheDocument());
  change("本组字体", "sans"); fireEvent.click(screen.getByLabelText("独立设置本组字号比例")); change("本组字号比例 %", "125"); change("本组描边", "none"); change("本组阴影", "custom"); change("本组阴影模糊 px", "12"); change("本组动效", "float"); change("本组动效幅度 px", "4"); change("本组动效周期 ms", "2000"); change("本组相邻字错开 ms", "35");
  const styled = preview().reveal!.phrases![0]!.parts[1]!.value!; expect(styled).toMatchObject({ font: "sans", fontScale: 125, stroke: null, shadow: { blur: 12 }, textMotion: { effect: "float", amplitude: 4, period: 2000, stagger: 35 } });
  change("文字组片段名称", "局部重音"); click("另存本组为片段"); click("编辑时间组第1组：Every"); change("本组动效", "shake"); change("本组相邻字错开 ms", "25"); const before = preview();
  const group = screen.getByRole("group", { name: "手动短语编辑器" }); for (const field of within(group).getAllByRole("checkbox", { name: /^片段参数：/u })) if ((field as HTMLInputElement).checked) fireEvent.click(field); fireEvent.click(screen.getByLabelText("片段参数：连续动效周期"));
  click("静音试看文字组取用"); const result = preview(); expect(result.reveal!.phrases![0]!.parts[0]).toEqual({ ...before.reveal!.phrases![0]!.parts[0], value: { ...before.reveal!.phrases![0]!.parts[0]!.value, textMotion: { effect: "shake", amplitude: 1, period: 2000, stagger: 25 } } });
  click("返回当前外观草稿"); expect(preview()).toEqual(before); click("应用片段到本组"); fireEvent.click(screen.getByLabelText("撤销外观调整")); expect(preview()).toEqual(before); fireEvent.click(screen.getByLabelText("重做外观调整")); expect(preview()).toEqual(result);
  click("编辑时间组第2组：cue"); click("恢复本组字体与装饰继承"); expect(preview().reveal!.phrases![0]!.parts[1]!.value).toEqual({ ...source, textMotion: styled.textMotion });
  fireEvent.click(screen.getByLabelText("应用玩家外观")); const saved = loadProject(saveProject(apply.mock.lastCall![0])); expect(readWebPlayerAppearance(saved)!.skin!.readingEffectPresets![0]!.value).toEqual(styled); expect(saved.scripts).toEqual(initial.scripts);
}, 12000);
it("updates, renames and removes independent snapshots while inheriting or keeping missing fields explicitly", () => {
  function Host() { const [library, setLibrary] = useState<readonly WebReadingEffectPreset[]>([{ id: "readingfx_part", name: "来源", kind: "part", value: { duration: 650 }, pauseMethods: [{ id: "readingpause_keep", name: "保留方法", version: 1, mode: "merge", entrance: [{ after: 1, duration: 500 }] }], segmentMethods: [{ id: "readingspeed_keep", name: "保留速度方法", version: 1, mode: "merge", entrance: [{ from: 1, to: 3, speed: 200 }] }] }]), [part, setPart] = useState<WebReadingRevealPart>({ text: "目标", value: { duration: 300, delay: 800, color: "#123456" } }); return <><ReadingRevealPartLibrary part={part} library={library} onLibraryChange={setLibrary} onChange={setPart} valid /><output data-testid="state">{JSON.stringify({ part, library })}</output><button onClick={() => setPart({ ...part, value: { ...part.value, duration: 700 } })}>调整目标</button></>; }
  render(<Host />); const state = () => JSON.parse(screen.getByTestId("state").textContent!); fireEvent.click(screen.getByLabelText("片段取用：出现节奏")); fireEvent.click(screen.getByLabelText("片段只叠加已设置参数")); click("应用片段到本组"); expect(state().part.value).toEqual({ duration: 650, delay: 800, color: "#123456" });
  fireEvent.click(screen.getByLabelText("片段只叠加已设置参数")); click("应用片段到本组"); expect(state().part.value).toEqual({ duration: 650, color: "#123456" }); click("调整目标"); expect(state().library[0].value).toEqual({ duration: 650 });
  change("文字组片段名称", "新名称"); click("重命名文字组片段"); expect(state().library[0]).toMatchObject({ name: "新名称", value: { duration: 650 } }); click("用本组效果更新片段"); expect(state().library[0].value).toEqual({ duration: 700, color: "#123456" }); expect(state().library[0].pauseMethods).toEqual([{ id: "readingpause_keep", name: "保留方法", version: 1, mode: "merge", entrance: [{ after: 1, duration: 500 }] }]); expect(state().library[0].segmentMethods).toEqual([{ id: "readingspeed_keep", name: "保留速度方法", version: 1, mode: "merge", entrance: [{ from: 1, to: 3, speed: 200 }] }]);
  click("删除文字组片段"); expect(state().library).toEqual([]); expect(state().part).toEqual({ text: "目标", value: { duration: 700, color: "#123456" } });
});
