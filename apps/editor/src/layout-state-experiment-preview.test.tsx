import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPageLayout, defaultWebPlayerLayout, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, type WebLayoutComponent } from "@world-studio/project-domain";
import { PlayerSkinPreview } from "./player-skin-preview";
vi.mock("virtual:world-player-export", () => ({ default: { javascript: "", css: "" } }));
it("updates and resets temporary values in the ready preview without rebuilding the frame or changing the project", async () => {
  const base = createProjectTemplate("状态试验", "condition-preview"), variables = { schemaVersion: 1 as const, variables: [{ id: "affection", name: "好感度", type: "number", defaultValue: 10, scope: "story" }] };
  const component: WebLayoutComponent = { id: "layout_1", text: "条件入口", kind: "button", assetId: "", action: "preferences", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, conditions: { enabled: { match: "all", rules: [{ variableId: "affection", operator: "gte", value: 50 }] } } };
  const project = applyWebPlayerAppearance({ ...base, variables }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...defaultWebPlayerLayout(), title: { ...defaultWebPageLayout("title"), enabled: true, components: [component] } } } });
  render(<PlayerSkinPreview project={project} reader={null} surface="title" setSurface={() => {}} />);
  const frame = await screen.findByTitle("游戏界面真实预览") as HTMLIFrameElement, document = frame.srcdoc, payload = JSON.parse(new DOMParser().parseFromString(document, "text/html").querySelector("#world-project")!.textContent!), send = vi.spyOn(frame.contentWindow!, "postMessage");
  fireEvent.click(screen.getByText("状态试验 · 切换变量看界面")); fireEvent.change(screen.getByLabelText("测试变量：好感度"), { target: { value: "80" } }); fireEvent.click(screen.getByRole("button", { name: "应用测试值并查看" })); expect(send).not.toHaveBeenCalled();
  fireEvent(window, new MessageEvent("message", { source: frame.contentWindow, data: { kind: "world-layout-preview-ready", token: "old-token", projectId: payload.project.manifest.projectId } })); expect(send).not.toHaveBeenCalled();
  fireEvent(window, new MessageEvent("message", { source: frame.contentWindow, data: { kind: "world-layout-preview-ready", token: payload.editorPreview.layoutVariablePreviewToken, projectId: payload.project.manifest.projectId } }));
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "world-layout-set-test-values", values: { affection: 80 }, revision: 1 }), "*"); expect(frame.srcdoc).toBe(document); expect(payload.project.variables).toEqual(variables); expect(project.variables).toEqual(variables);
  fireEvent.click(screen.getByRole("button", { name: "放大预览" })); const expanded = screen.getByTitle("游戏界面真实预览") as HTMLIFrameElement, expandedSend = vi.spyOn(expanded.contentWindow!, "postMessage"); expect(expanded).not.toBe(frame);
  fireEvent(window, new MessageEvent("message", { source: expanded.contentWindow, data: { kind: "world-layout-preview-ready", token: payload.editorPreview.layoutVariablePreviewToken, projectId: payload.project.manifest.projectId } })); expect(expandedSend).toHaveBeenLastCalledWith(expect.objectContaining({ values: { affection: 80 }, revision: 2 }), "*");
  fireEvent.click(screen.getByRole("button", { name: "恢复全部初始测试值" })); await waitFor(() => expect(expandedSend).toHaveBeenLastCalledWith(expect.objectContaining({ values: { affection: 10 }, revision: 3 }), "*")); expect(expanded.srcdoc).toBe(document);
});
