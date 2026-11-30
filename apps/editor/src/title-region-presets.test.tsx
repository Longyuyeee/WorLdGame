import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, createWebCustomPage, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPlayerLayout, defaultWebPlayerSkin, isWebButtonLooks, loadProject, readWebPlayerAppearance, remapWebButtonLooks, resolveWebSaveButtonLook, saveProject, webButtonLookReferences, withWebSaveButtonLook, type CanonicalProject, type WebButtonLooks, type WebPlayerSkin } from "@world-studio/project-domain";
import { PlayerAppearanceSettings } from "./PlayerAppearanceSettings";
import {applyButtonLookFields} from "./ButtonLookDialog";
import {selectButtonLookFields,withButtonLookLibrary} from "./button-look-authoring";
import {applyButtonLookBatch,matchingButtonStateTakes,emptyButtonTargetTake,type ButtonTargetTake} from "./button-look-batch";
import { captureButtonTakeRow, restoreButtonTakeRow, withButtonTakeProfiles } from "./button-look-take-profiles";
import { exportButtonLookPackage, prepareButtonLookPackage, readButtonLookPackage } from "./button-look-package";
import { conditionalProject } from "./choice-availability-fixture";
import { optionScope } from "./choice-option-test-fixture";
import type { LayoutEditorBinding } from "./PlayerLayoutCanvas";
import { pickLayoutObject } from "./pick-layout-object.test-helper";

vi.mock("./player-skin-preview", () => ({ PlayerSkinPreview: ({ project, layoutEditor }: { project: CanonicalProject | null; layoutEditor?: LayoutEditorBinding }) => <aside>
  <output aria-label="标题预览参数">{JSON.stringify(project && readWebPlayerAppearance(project)?.skin)}</output>
  {layoutEditor?.titlePresetRegions && <button type="button" onClick={event=>layoutEditor.onTakePreset?.("primary",event.currentTarget)}>测试舞台标题预设</button>}
</aside> }));

it("compares title-region presets from the stage and layer, then saves only the chosen scope", async () => {
  const project = createProjectTemplate("纸上来信", "018f08d8-71a1-7bc2-a627-2f4a843ee491"), apply = vi.fn();
  render(<PlayerAppearanceSettings project={project} onChange={apply} onDirtyChange={()=>{}} />);
  const stage = screen.getByRole("button", { name: "测试舞台标题预设" });
  fireEvent.click(stage);
  const heading = within(screen.getByRole("dialog", { name: "为「作品信息」取用标题预设" }));
  const preview = () => JSON.parse(heading.getByLabelText("标题预览参数").textContent!);
  fireEvent.change(heading.getByLabelText("标题预设来源"), { target: { value: "letter" } });
  fireEvent.click(heading.getByRole("checkbox", { name: "标题字体" }));
  expect(preview()).toMatchObject({ title: { fontSize: 54, startLabel: "开始故事" }, fonts: { title: "serif", body: "inherit" }, motion: { title: "none" } });
  fireEvent.change(heading.getByLabelText("标题预设比较画面"), { target: { value: "before" } });
  expect(preview()).toMatchObject({ title: { fontSize: 72 }, fonts: { title: "inherit" } });
  fireEvent.click(heading.getByRole("button", { name: "取消标题预设" }));
  await waitFor(()=>expect(stage).toHaveFocus());
  expect(screen.getByLabelText("标题字号")).toHaveValue("72");
  fireEvent.click(screen.getByText("标题自由组件与响应式布局"));
  pickLayoutObject("secondary");
  const layer = screen.getByRole("button", { name: "图层取用标题预设：开始与作品操作" });
  fireEvent.click(layer);
  const actions = within(screen.getByRole("dialog", { name: "为「开始与作品操作」取用标题预设" }));
  fireEvent.change(actions.getByLabelText("标题预设来源"), { target: { value: "ocean" } });
  fireEvent.click(actions.getByRole("button", { name: "采用标题预设到外观草稿" }));
  await waitFor(()=>expect(layer).toHaveFocus());
  expect(screen.getByLabelText("开始按钮圆角")).toHaveValue("28");
  fireEvent.click(screen.getByRole("button", { name: "应用玩家外观" }));
  const saved = loadProject(saveProject(apply.mock.lastCall![0]));
  const skin = readWebPlayerAppearance(saved)!.skin!;
  expect(skin.title).toMatchObject({ actionRadius: 28, buttonRadius: 18, fontSize: 72, startLabel: "开始故事" });
  expect(skin.layout?.title?.enabled).toBeFalsy();
  expect(saved.scripts).toEqual(project.scripts);
});

it("restores title and ending styles independently of the authored copy", () => {
  const project = createProjectTemplate("夜车到站", "018f08d8-71a1-7bc2-a627-2f4a843ee491"), apply = vi.fn();
  render(<PlayerAppearanceSettings project={project} onChange={apply} onDirtyChange={()=>{}} />);
  const input=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
  input("开始按钮文字","登上夜车");
  input("标题简介","站台还亮着一盏灯。");
  input("标题字号","42");
  fireEvent.click(screen.getByRole("button",{name:"恢复标题样式默认"}));
  expect(screen.getByLabelText("标题字号")).toHaveValue("72");
  expect(screen.getByLabelText("开始按钮文字")).toHaveValue("登上夜车");
  expect(screen.getByLabelText("标题简介")).toHaveValue("站台还亮着一盏灯。");
  fireEvent.click(screen.getByRole("button",{name:"其他页面"}));
  input("正在编辑的界面","ending");
  input("结局引导文字","下一站见。");
  fireEvent.click(screen.getByRole("button",{name:"侧边抽屉"}));
  fireEvent.click(screen.getByRole("button",{name:"恢复本页窗体默认"}));
  expect(screen.getByLabelText("本页位置")).toHaveValue("center");
  expect(screen.getByLabelText("结局引导文字")).toHaveValue("下一站见。");
  fireEvent.click(screen.getByRole("button",{name:"应用玩家外观"}));
  expect(readWebPlayerAppearance(apply.mock.lastCall![0])?.skin?.screens?.ending.caption).toBe("下一站见。");
});

it("takes only selected button fields and keeps existing labels, states, feedback and the preset library", () => {
  const project=createProjectTemplate("夜车到站","018f08d8-71a1-7bc2-a627-2f4a843ee491");
  const hover=defaultWebLayoutMotionCue("hover","lift"),click=defaultWebLayoutMotionCue("click","press");
  const skin:WebPlayerSkin={...defaultWebPlayerSkin(),readingToolbar:{buttons:{menu:{
    content:{label:"手札菜单",icon:"book"},appearance:{normal:{radius:19},hover:{color:"#eeeeee"}},feedback:{hover},
  }}},buttonLooks:{presets:[{id:"buttonlook_night",name:"夜车绿",look:{appearance:{normal:{background:"#346f63"}}}}]}};
  const transferred=applyButtonLookFields(skin,"menu","hover",{appearance:{hover:{background:"#346f63"}},feedback:{click}});
  const withTitle=applyButtonLookFields(transferred,"titleStart","pressed",{appearance:{pressed:{radius:28}}});
  const saved=loadProject(saveProject(applyWebPlayerAppearance(project,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:withTitle})));
  expect(readWebPlayerAppearance(saved)?.skin?.readingToolbar?.buttons?.menu).toEqual({
    content:{label:"手札菜单",icon:"book"},appearance:{normal:{radius:19},hover:{color:"#eeeeee",background:"#346f63"}},feedback:{hover,click},
  });
  expect(readWebPlayerAppearance(saved)?.skin?.buttonLooks).toEqual({titleStart:{appearance:{pressed:{radius:28}}},presets:skin.buttonLooks!.presets});
});

it("inherits scoped save-button fields, remaps assets and restores just one override", () => {
  const looks:WebButtonLooks={
    saveAction:{appearance:{normal:{radius:9,color:"#ffffff"},hover:{font:"asset:base_font"}}},
    saveScopes:{
      "manual:all":{appearance:{normal:{radius:24,background:"#222222"}}},
      "all:load":{appearance:{normal:{background:"#327259"}}},
      "manual:load":{appearance:{normal:{radius:31},hover:{imageAssetId:"hover_card"}}},
    },
  };
  expect(isWebButtonLooks(looks)).toBe(true);
  expect(isWebButtonLooks({saveScopes:{"quick:confirm":looks.saveAction}})).toBe(false);
  expect(resolveWebSaveButtonLook(looks,{kind:"manual",action:"load"}).appearance).toEqual({
    normal:{radius:31,color:"#ffffff",background:"#327259"},hover:{font:"asset:base_font",imageAssetId:"hover_card"},
  });
  expect(resolveWebSaveButtonLook(looks,{kind:"manual",action:"save"}).appearance?.normal?.background).toBe("#222222");
  expect(webButtonLookReferences(looks)).toEqual({fonts:["base_font"],images:["hover_card"]});
  const mapped=remapWebButtonLooks(looks,id=>"copy_"+id);
  expect(webButtonLookReferences(mapped)).toEqual({fonts:["copy_base_font"],images:["copy_hover_card"]});
  const restored=withWebSaveButtonLook(mapped,{kind:"manual",action:"load"},undefined);
  expect(resolveWebSaveButtonLook(restored,{kind:"manual",action:"load"}).appearance?.normal).toEqual({
    radius:24,color:"#ffffff",background:"#327259",
  });
  expect(restored.saveScopes?.["manual:all"]).toEqual(mapped.saveScopes?.["manual:all"]);
});

it("retains favorite template identities and builds independent patches for two targets", () => {
  const look={appearance:{normal:{background:"#346f63",radius:31}}};
  const preset={id:"buttonlook_night",name:"夜车绿",look};
  const skin=withButtonLookLibrary(defaultWebPlayerSkin(),[preset],[preset.id]);
  expect(isWebButtonLooks(skin.buttonLooks)).toBe(true);
  expect(isWebButtonLooks({...skin.buttonLooks,favoritePresetIds:["missing"]})).toBe(false);
  expect(remapWebButtonLooks(skin.buttonLooks!,id=>id).favoritePresetIds).toEqual([preset.id]);
  const title=applyButtonLookFields(skin,"titleStart","normal",selectButtonLookFields(look,"normal","normal",new Set(["background"])));
  const batch=applyButtonLookFields(title,"saveAction","hover",selectButtonLookFields(look,"normal","hover",new Set(["radius"])),{kind:"quick",action:"load"});
  expect(batch.buttonLooks?.titleStart?.appearance).toEqual({normal:{background:"#346f63"}});
  expect(batch.buttonLooks?.saveScopes?.["quick:load"]?.appearance).toEqual({hover:{radius:31}});
  expect(withButtonLookLibrary(batch,[]).buttonLooks?.favoritePresetIds).toBeUndefined();
});

it("takes several states and overlapping save scopes in one batch while preserving local exceptions", () => {
  const click = defaultWebLayoutMotionCue("click", "press");
  const look = {
    appearance: { normal: { radius: 31, background: "#346f63" }, hover: { background: "#815437" }, pressed: { color: "#f0e4ca" } },
    feedback: { click },
  };
  const all = matchingButtonStateTakes(look);
  expect([...all.hover!.fields]).toEqual(["background"]);
  const skin = applyButtonLookFields(defaultWebPlayerSkin(), "menu", "normal", { appearance: { normal: { radius: 23 } } });
  const at = (kind: "manual" | "quick" | "all", action: "confirm" | "all" | "load") => emptyButtonTargetTake({ target: "saveAction", scope: { kind, action } });
  const selection: ButtonTargetTake[] = [
    { ...at("manual", "confirm"), states: { normal: { sourceState: "hover", fields: new Set(["background"]) } }, feedback: new Set(["click"]) },
    { ...at("all", "all"), states: { normal: all.normal!, hover: all.hover! } },
    { ...at("quick", "load"), states: { disabled: { sourceState: "normal", fields: new Set(["radius"]) } } },
    emptyButtonTargetTake({ target: "menu", scope: { kind: "all", action: "all" } }),
  ];
  const result = applyButtonLookBatch(skin, look, selection);
  expect(result.changed).toBe(3);
  expect(result.skin.readingToolbar).toBe(skin.readingToolbar);
  const looks = result.skin.buttonLooks;
  expect(resolveWebSaveButtonLook(looks, { kind: "manual", action: "confirm" })).toEqual({
    appearance: { normal: { radius: 31, background: "#815437" }, hover: { background: "#815437" } }, feedback: { click },
  });
  expect(resolveWebSaveButtonLook(looks, { kind: "quick", action: "load" }).appearance?.disabled).toEqual({ radius: 31 });
  expect(resolveWebSaveButtonLook(looks, { kind: "manual", action: "load" }).feedback).toBeUndefined();
  expect(applyButtonLookBatch(result.skin, look, selection)).toEqual({ skin: result.skin, changed: 0 });
});

it("copies a contextual button state without copying choice conditions, navigation or unrelated effects", () => {
  const project = conditionalProject(), appearance = readWebPlayerAppearance(project)!;
  const page = createWebCustomPage("page_letters", "手札", "info"), back = page.layout.components[2]!;
  const click = defaultWebLayoutMotionCue("click", "press"), entrance = defaultWebLayoutMotionCue("entrance", "fade");
  const pages = [{ ...page, layout: { ...page.layout, components: [...page.layout.components.slice(0, 2), { ...back, motion: { entrance } }] } }];
  const skin: WebPlayerSkin = {
    ...appearance.skin!, layout: { ...defaultWebPlayerLayout(), pages },
    readingObjects: { ...appearance.skin!.readingObjects, choice: {
      choiceOptionLooks: [{ ...optionScope, typography: { stroke: null } }],
    } },
  };
  const take = { sourceState: "hover" as const, fields: new Set(["radius"]) };
  const look = { appearance: { hover: { radius: 27, background: "#815437" } }, feedback: { click } };
  const rows: ButtonTargetTake[] = [
    { ...emptyButtonTargetTake({ target: "choiceOption", scope: optionScope, label: "去车站", branchLabel: "庭院来信", optionIndex: 1 }), states: { disabled: take }, feedback: new Set(["click"]) },
    { ...emptyButtonTargetTake({ target: "customButton", pageId: page.id, componentId: back.id, label: "返回" }), states: { selected: take }, feedback: new Set(["click"]) },
  ];
  const result = applyButtonLookBatch(skin, look, rows);
  expect(result.changed).toBe(2);
  const saved = loadProject(saveProject(applyWebPlayerAppearance(project, { ...appearance, skin: result.skin })));
  expect(saved.scripts).toEqual(project.scripts);
  const loaded = readWebPlayerAppearance(saved)!.skin!;
  expect(loaded.readingObjects!.choice).toEqual({
    choiceOptionLooks: [{ ...optionScope, appearance: { disabled: { radius: 27 } }, typography: { stroke: null } }],
  });
  expect(loaded.layout!.pages![0]!.layout.components[2]).toEqual({
    ...back, appearance: { ...back.appearance, selected: { radius: 27 } }, motion: { entrance, click },
  });
  expect(applyButtonLookBatch(result.skin, look, rows).changed).toBe(0);
});

it("keeps selected-state resources in portable templates and out of native button overrides", () => {
  const look = { appearance: { selected: { radius: 25, imageAssetId: "selected_ink", font: "asset:selected_font" as const } } };
  const template = { id: "buttonlook_selected", name: "选中态", look };
  const library = { presets: [template] };
  expect(isWebButtonLooks(library)).toBe(true);
  expect(isWebButtonLooks({ titleStart: look })).toBe(false);
  expect(webButtonLookReferences(library)).toEqual({ fonts: ["selected_font"], images: ["selected_ink"] });
  expect(remapWebButtonLooks(library, id => "copy_" + id).presets?.[0]?.look).toEqual({
    appearance: { selected: { radius: 25, imageAssetId: "copy_selected_ink", font: "asset:copy_selected_font" } },
  });
});

it("round-trips take profiles in projects and template packages, then rebinds the source and target slots", async () => {
  const choice = emptyButtonTargetTake({ target: "choiceOption", scope: optionScope, label: "去车站", branchLabel: "庭院来信", optionIndex: 1 });
  const foreign = emptyButtonTargetTake({ target: "customButton", pageId: "page_letters", componentId: "layout_1", label: "来信" });
  const rows = [
    captureButtonTakeRow({ ...choice, states: { selected: { sourceState: "hover", fields: new Set(["radius", "background"]) } } }, "取用态"),
    captureButtonTakeRow(emptyButtonTargetTake({ target: "choiceOption",
      scope: { ...optionScope, optionId: "take_left" }, label: "留在庭院", branchLabel: "庭院来信", optionIndex: 0 }), "保留态"),
  ];
  const project = conditionalProject();
  const source = { appearance: { hover: { radius: 27 } } };
  const preset = { id: "buttonlook_selected", name: "来信字体", look: source };
  const profile = { id: "profile_1", name: "选项设置", source: preset.id, sourceScope: { kind: "all", action: "all" } as const, rows };
  const skin = withButtonTakeProfiles(withButtonLookLibrary(defaultWebPlayerSkin(), [preset]), [profile]);
  const saved = loadProject(saveProject(applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })));
  expect(readWebPlayerAppearance(saved)!.skin!.buttonLooks!.takeProfiles).toEqual([profile]);
  const signal = new AbortController().signal;
  const pack = await readButtonLookPackage(await exportButtonLookPackage(saved, preset, null, signal, [profile]), signal);
  expect(pack.profiles[0]!.rows.map(row => row.key)).toEqual(["slot:1", "slot:2"]);
  const imported = await prepareButtonLookPackage({
    bundle: pack.bundle, project: saved, appearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin },
    preset: { ...pack.preset, id: "buttonlook_imported", name: "来信字体 (2)" }, choices: {}, profiles: pack.profiles,
    target: "titleStart", reader: null, standalone: undefined, signal,
  });
  const added = imported.plan.appearance.skin!.buttonLooks!.takeProfiles![1]!;
  expect(added).toMatchObject({ source: "buttonlook_imported", name: "选项设置 (2)" });
  expect(added.id).not.toBe(profile.id);
  const [take, preserve] = added.rows;
  const restored = restoreButtonTakeRow(foreign, take!, source, ["normal", "selected"]);
  expect(restored.states.selected).toEqual({ sourceState: "hover", fields: new Set(["radius"]) });
  expect(restoreButtonTakeRow(restored, preserve!, source, ["normal", "selected"]).states).toEqual({});
});
