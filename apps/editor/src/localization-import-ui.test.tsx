import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { createAssetIndex, createAssetLifecycleManifest } from "@world-studio/project-persistence";
import { projectCanonicalFromStory } from "./canonical-project-adapter";
import { addLocalizationTarget } from "./localization-production";
import { localizationExchangeMatrix } from "./localization-exchange";
import { importLocalizationFile } from "./localization-file-client";
import { ProductionWorkspace } from "./ProductionWorkspace";

vi.mock("./localization-file-client", () => ({ importLocalizationFile: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
const base = () => addLocalizationTarget(projectCanonicalFromStory({ schemaVersion: 0, id: "translation-ui", title: "Translation", entrySceneId: "entry", characters: [], scenes: [{ id: "entry", title: "Entry", statements: [{ id: "line", kind: "narration", textId: "text", text: "你好" }, { id: "end", kind: "end", endingName: "完" }] }] }, "translation-ui"), "zh-Hans", "en");
function setup() {
  const project = base(), index = createAssetIndex(), change = vi.fn();
  const props = { project, index, lifecycle: createAssetLifecycleManifest(index, 0), dicingReport: null, storageStatus: "ready" as const, section: "localization" as const, onOpenPipeline: () => {}, onProjectChange: change };
  const view = render(<ProductionWorkspace {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "文件交换" }));
  return { project, change, props, ...view };
}
const select = () => fireEvent.change(screen.getByLabelText("导入 CSV 或 XLSX"), { target: { files: [new File(["pending"], "words.xlsx")] } });
it("cancels immediately, accepts a retry and discards the cancelled request's late result", async () => {
  const { project, change } = setup();
  let first!: (matrix: string[][]) => void;
  vi.mocked(importLocalizationFile).mockImplementationOnce(() => new Promise(resolve => { first = resolve; }));
  select();
  fireEvent.click(screen.getByRole("button", { name: "取消文件导入" }));
  expect(screen.getByLabelText("导入 CSV 或 XLSX")).toBeEnabled();
  const matrix = localizationExchangeMatrix(project, "en"); matrix[1]![4] = "Hello";
  vi.mocked(importLocalizationFile).mockResolvedValueOnce(matrix);
  select();
  await screen.findByRole("button", { name: "确认写入 1 项" });
  await act(async () => { first([["stale"]]); });
  expect(screen.getByRole("button", { name: "确认写入 1 项" })).toBeEnabled();
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "确认写入 1 项" }));
  expect(change).toHaveBeenCalledOnce();
});
it("invalidates pending imports and prepared previews when the project changes", async () => {
  const { project, change, props, rerender } = setup();
  let finish!: (matrix: string[][]) => void;
  vi.mocked(importLocalizationFile).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  select();
  const newer = { ...project, manifest: { ...project.manifest, title: "Newer" } };
  rerender(<ProductionWorkspace {...props} project={newer} />);
  await act(async () => { finish(localizationExchangeMatrix(project, "en")); });
  expect(screen.queryByRole("dialog", { name: "翻译导入预览" })).not.toBeInTheDocument();
  expect(change).not.toHaveBeenCalled();
  vi.mocked(importLocalizationFile).mockResolvedValueOnce(localizationExchangeMatrix(newer, "en")); select();
  await screen.findByRole("dialog", { name: "翻译导入预览" });
  rerender(<ProductionWorkspace {...props} project={{ ...newer }} />);
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "翻译导入预览" })).not.toBeInTheDocument());
});
