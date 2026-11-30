import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { createBlobDigest } from "@world-studio/project-persistence";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPlayerLayout, defaultWebPlayerSkin, readWebPlayerAppearance, type WebLayoutComponentTemplate } from "@world-studio/project-domain";
import { LayoutTemplatePreview } from "./LayoutTemplatePreview";
import { layoutComponentPreviewProject } from "./layout-component-preview";
import { inspectPreviewComponent, revealPreviewComponent } from "./PlayerLayoutCanvas";
vi.mock("virtual:world-player-export", () => ({ default: { javascript: "", css: "" } }));
const bytes = new Uint8Array([1, 2, 3]), digest = createBlobDigest(bytes), reader = { read: vi.fn(async () => bytes) };
const template: WebLayoutComponentTemplate = { id: "component_1", name: "真实素材按钮", surface: "reading", component: { id: "layout_3", kind: "button", text: "打开菜单", action: "menu", assetId: "", fit: "contain", desktop: { anchor: "middle-left", x: 0, y: 0, width: 24, height: 12 }, mobile: null, appearance: { normal: { font: "asset:local_font", imageAssetId: "local_image", frame: { enabled: true, top: 2, right: 2, bottom: 2, left: 2 } }, disabled: { imageAssetId: "" } }, motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise") } } };
function fixture() {
  const base = createProjectTemplate("正式模板预览", "018f08d8-71a1-7bc2-a627-2f4a843ee462"), layout = defaultWebPlayerLayout();
  const assets = ["local_font", "local_image"].map(assetId => ({ assetId, displayName: assetId, kind: assetId === "local_font" ? "font" : "cg", source: { digest, byteLength: bytes.length, mimeType: assetId === "local_font" ? "font/woff2" : "image/png" }, assetIndexMetadata: { inspection: { status: "pass", width: 32, height: 32 } } }));
  return applyWebPlayerAppearance({ ...base, assets: { ...base.assets, assets } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), componentTemplates: [template], layout: { ...layout, reading: { ...layout.reading, enabled: true, components: [template.component] } } } });
}
function payload() { const doc = new DOMParser().parseFromString(screen.getByTitle("游戏界面真实预览").getAttribute("srcdoc")!, "text/html"); return JSON.parse(doc.querySelector("#world-project")!.textContent!); }
it("reveals a partially clipped object and ignores matching measuring probes", () => {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  try {
    const doc = frame.contentDocument!;
    doc.body.innerHTML = '<main class="player-stage"><div data-layout-measuring><div data-layout-component="layout_1"></div></div><div id="outer" data-layout-container="container_outer"><div id="scroll" data-layout-container="container_inner" style="overflow-y:auto"><div data-layout-component="layout_1" data-layout-appearance-state="夜间外观"><button>入口</button></div></div><div data-layout-component="layout_2"><button>遮挡物</button></div></div></main>';
    const outer=doc.querySelector<HTMLElement>("#outer")!,scroll = doc.querySelector<HTMLElement>("#scroll")!, target = scroll.firstElementChild!;
    vi.spyOn(frame, "clientWidth", "get").mockReturnValue(300);
    vi.spyOn(frame, "clientHeight", "get").mockReturnValue(300);
    vi.spyOn(scroll, "clientHeight", "get").mockReturnValue(100);
    vi.spyOn(scroll, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 250, 100));
    vi.spyOn(target, "getBoundingClientRect").mockImplementation(() => new DOMRect(10, 82 - scroll.scrollTop, 80, 40));
    const scope = { surface: "title" as const };
    expect(inspectPreviewComponent(frame, scope, "layout_1")).toMatchObject({ visibility: "partial", stateName: "夜间外观" });
    expect(revealPreviewComponent(frame, scope, "layout_1")).toBe(target);
    expect(scroll.scrollTop).toBe(22);
    expect(inspectPreviewComponent(frame, scope, "layout_1").visibility).toBe("visible");
    scroll.scrollTop=0;
    outer.style.overflowX="hidden";
    vi.spyOn(outer,"clientWidth","get").mockReturnValue(65);
    vi.spyOn(outer,"getBoundingClientRect").mockReturnValue(new DOMRect(0,0,65,200));
    vi.spyOn(target.querySelector("button")!,"getBoundingClientRect").mockImplementation(()=>target.getBoundingClientRect());
    for(const id of ["layout_3","layout_4"]){
      outer.insertAdjacentHTML("beforeend",`<div data-layout-component="${id}"><button>相叠对象</button></div>`);
    }
    const hit=(id:string)=>doc.querySelector(`[data-layout-component="${id}"] button`);
    Object.defineProperty(doc,"elementsFromPoint",{value:()=>[hit("layout_3"),hit("layout_3"),hit("layout_2"),hit("layout_1"),hit("layout_4")]});
    expect(inspectPreviewComponent(frame,scope,"layout_1")).toMatchObject({clipContainers:["container_inner","container_outer"],coveredBy:["layout_3","layout_2"]});
    target.remove();
    expect(inspectPreviewComponent(frame, scope, "layout_1").visibility).toBe("missing");
  } finally {
    frame.remove();
  }
});
it("carries finite range selection as temporary preview state", async () => {
  const request = { phase: "entrance" as const, effectIds: ["effect_2", "effect_3"], serial: 3 };
  render(<LayoutTemplatePreview project={fixture()} template={template} source={undefined} surface="reading" state="normal" motionPreview={request} action="menu" reader={reader} />);
  await screen.findByTitle("游戏界面真实预览"); expect(payload().editorPreview.layoutComponentState.motionPreview).toEqual(request); expect(JSON.stringify(payload().project)).not.toContain("effectIds"); expect(screen.getByText(/范围 2 项/)).toBeVisible();
});
it("carries whole-group and selected-effect previews to the player without saving preview state", async () => {
  const project = fixture(), end = vi.fn(), request = { phase: "entrance" as const, effectId: "effect_2", serial: 1 };
  const view = render(<LayoutTemplatePreview project={project} template={template} source={undefined} surface="reading" state="normal" motionPreview={request} onEndPreview={end} action="menu" reader={reader} />);
  await screen.findByTitle("游戏界面真实预览"); expect(payload().editorPreview.layoutComponentState.motionPreview).toEqual(request); expect(JSON.stringify(payload().project)).not.toContain("motionPreview");
  fireEvent.click(screen.getByText("结束动效试播", { selector: "button" })); expect(end).toHaveBeenCalledOnce();
  view.rerender(<LayoutTemplatePreview project={project} template={template} source={undefined} surface="reading" state="normal" motionPreview={{ phase: "entrance", serial: 2 }} action="menu" reader={reader} />);
  await waitFor(() => expect(payload().editorPreview.layoutComponentState.motionPreview).toEqual({ phase: "entrance", serial: 2 }));
});
it("passes repeatable isolated emphasis independently from saved trigger policy", async () => {
  const controlled = { ...template, component: { ...template.component, motion: { emphasis: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), loop: true, trigger: "click" as const, retrigger: "toggle" as const } } } }, project = fixture();
  const view = render(<LayoutTemplatePreview project={project} template={controlled} source={undefined} surface="reading" state="normal" emphasisPreview={1} action="menu" reader={reader} />);
  await screen.findByTitle("游戏界面真实预览"); expect(payload().editorPreview.layoutComponentState).toEqual({ componentId: "layout_1", state: "normal", emphasisPreview: 1 }); expect(readWebPlayerAppearance(payload().project)!.skin!.layout!.reading.components[0]!.motion).toEqual(controlled.component.motion);
  view.rerender(<LayoutTemplatePreview project={project} template={controlled} source={undefined} surface="reading" state="normal" emphasisPreview={2} action="menu" reader={reader} />); await waitFor(() => expect(payload().editorPreview.layoutComponentState.emphasisPreview).toBe(2)); expect(JSON.stringify(payload().project)).not.toContain("emphasisPreview");
  const endTest = vi.fn(); view.rerender(<LayoutTemplatePreview project={project} template={controlled} source={undefined} surface="reading" state="normal" triggerTest onEndPreview={endTest} action="menu" reader={reader} />); await waitFor(() => expect(payload().editorPreview.layoutComponentState.triggerTest).toBe(true)); expect(payload().editorPreview.layoutComponentState.emphasisPreview).toBeUndefined(); expect(JSON.stringify(payload().project)).not.toContain("triggerTest");
  expect(screen.getByText(/本页触发测试中/)).toBeVisible(); fireEvent.click(screen.getByText("结束触发测试", { selector: "button" })); expect(endTest).toHaveBeenCalledOnce();
});
it("passes repeatable exit demonstration to the real player payload without modifying the project", async () => {
  const project = fixture(), before = JSON.stringify(project), view = render(<LayoutTemplatePreview project={project} template={template} source={undefined} surface="reading" state="normal" exitPreview={1} action="menu" reader={reader} />);
  await screen.findByTitle("游戏界面真实预览"); expect(payload().editorPreview.layoutComponentState).toEqual({ componentId: "layout_1", state: "normal", exitPreview: 1 });
  view.rerender(<LayoutTemplatePreview project={project} template={template} source={undefined} surface="reading" state="normal" exitPreview={2} action="menu" reader={reader} />);
  await waitFor(() => expect(payload().editorPreview.layoutComponentState.exitPreview).toBe(2)); expect(JSON.stringify(project)).toBe(before); expect(JSON.stringify(payload().project)).not.toContain("exitPreview");
});
it("isolates a real template without writing its sample story or replacing existing objects", () => {
  const project = fixture(), before = JSON.stringify(project), preview = layoutComponentPreviewProject(project, template, "reading");
  expect(JSON.stringify(project)).toBe(before); expect(readWebPlayerAppearance(preview)!.skin!.componentTemplates).toEqual([]);
  expect(readWebPlayerAppearance(preview)!.skin!.layout!.reading.components).toEqual([{ ...template.component, id: "layout_1", name: template.name, hidden: false, locked: false, visibility: "all" }]);
  expect(Object.values(preview.scripts).flatMap(script => script.statements).some(row => row.kind === "narration")).toBe(true);
  expect(Object.values(project.scripts).flatMap(script => script.statements).every(row => row.kind === "end")).toBe(true);
  expect(() => layoutComponentPreviewProject(project, template, "title")).toThrow("动作");
});
it("requires a target action and supports a source-page preview with actual resources and forced state", async () => {
  render(<LayoutTemplatePreview project={fixture()} template={template} source={undefined} surface="title" state="disabled" action={undefined} reader={reader} />);
  fireEvent.change(screen.getByLabelText("模板预览所在页面"), { target: { value: "target" } });
  expect(screen.getByText("请先选择本页按钮动作，或切换到来源页面预览。")).toBeVisible(); expect(screen.queryByTitle("游戏界面真实预览")).toBeNull();
  fireEvent.change(screen.getByLabelText("模板预览所在页面"), { target: { value: "source" } });
  await screen.findByTitle("游戏界面真实预览"); const result = payload();
  expect(result.editorPreview).toMatchObject({ autoStart: true, layoutComponentState: { componentId: "layout_1", state: "disabled" } });
  expect(result.mediaAssets.map((row: { assetId: string }) => row.assetId).sort()).toEqual(["local_font", "local_image"]);
  expect(readWebPlayerAppearance(result.project)!.skin!.layout!.reading.components[0]!.motion).toEqual(template.component.motion);
  fireEvent.click(screen.getByRole("button", { name: "停止预览" })); expect(screen.queryByTitle("游戏界面真实预览")).toBeNull(); fireEvent.click(screen.getByRole("button", { name: "重播效果" })); await screen.findByTitle("游戏界面真实预览");
});
it("compares the existing page object without changing the selected template or inheriting its action", async () => {
  const project = fixture(), { motion: _motion, ...plain } = template.component, source = { ...plain, text: "当前按钮", action: "preferences" as const, appearance: { normal: { color: "#123456" } } };
  const view = render(<LayoutTemplatePreview project={project} template={template} source={source} surface="title" state="normal" action="start" reader={reader} />);
  await screen.findByTitle("游戏界面真实预览"); expect(readWebPlayerAppearance(payload().project)!.skin!.layout!.title.components[0]!.action).toBe("start");
  fireEvent.change(screen.getByLabelText("模板预览对照对象"), { target: { value: "current" } });
  await waitFor(() => expect(readWebPlayerAppearance(payload().project)!.skin!.layout!.title.components[0]!.text).toBe("当前按钮"));
  const current = readWebPlayerAppearance(payload().project)!.skin!.layout!.title.components[0]!; expect(current.action).toBe("preferences"); expect(current.motion).toBeUndefined(); expect(template.component.text).toBe("打开菜单");
  view.rerender(<LayoutTemplatePreview project={null} template={template} source={source} surface="title" state="normal" action="start" reader={reader} />);
  expect(screen.getByText("请先修正外观草稿中的参数，再查看模板预览。")).toBeVisible();
});
