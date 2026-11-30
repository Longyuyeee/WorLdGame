import { useState } from "react";
import { fireEvent, render, screen, waitFor, cleanup, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadProject, migrateS0Project, type S0Project } from "@world-studio/project-domain";
import branching from "../../../fixtures/projects/branching/project.s0.json";
import { AtlasExportSettings } from "./AtlasExportSettings";
import { atlasExportGroups, setAtlasExportGroups } from "./atlas-export";
import { PublicationOptimizationDialog } from "./PublicationOptionsDialogs";
import { nativeAtlasEnabled } from "./native-atlas-export";
afterEach(cleanup);
const source = () => loadProject(migrateS0Project(branching as S0Project).files);
describe("Atlas export author controls", () => {
  it("lists published groups and preserves explicit selection across refresh", async () => {
    function Harness() { const [project, setProject] = useState(source()); return <AtlasExportSettings project={project} onChange={setProject} disabled={false} reader={reader} />; }
    const reader = { loadLifecycle: async () => ({ roots: [{ rootId: "build:dicing:group0" }, { rootId: "build:dicing:group1" }, { rootId: "other" }] }) };
    render(<Harness />);
    const checkbox = await screen.findByRole("checkbox", { name: "Atlas 兼容导出组：group1" });
    fireEvent.click(checkbox); expect(checkbox).toBeChecked();
    const groups = within(screen.getByRole("region", { name: "可选图集" }));
    expect(groups.getAllByRole("checkbox").map(choice => choice.getAttribute("aria-label"))).toEqual(["Atlas 兼容导出组：group0", "Atlas 兼容导出组：group1"]);
    fireEvent.click(screen.getByRole("button", { name: "刷新已发布 Atlas 组" }));
    expect(screen.getByRole("checkbox", { name: "Atlas 兼容导出组：group1" })).toBe(checkbox);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Atlas 兼容导出组：group1" })).toBeChecked());
  });
  it("shows missing migrated selections and permits opting out", async () => {
    let latest = setAtlasExportGroups(source(), ["missing"]);
    render(<AtlasExportSettings project={latest} onChange={p => { latest = p; }} disabled={false} reader={null} />);
    expect(screen.getByText(/本机派生缺失/)).toBeVisible(); fireEvent.click(screen.getByRole("checkbox", { name: "Atlas 兼容导出组：missing" }));
    expect(latest.manifest.preservedFields?.atlasExportGroups).toEqual([]);
  });
  it("blocks changes and refresh while building or editing unpublished drafts", () => {
    render(<AtlasExportSettings project={setAtlasExportGroups(source(), ["group1"])} onChange={() => { throw Error("must remain disabled"); }} disabled reader={null} />);
    screen.getAllByRole("checkbox").forEach(checkbox => expect(checkbox).toBeDisabled()); expect(screen.getByRole("button")).toBeDisabled();
  });
  it("keeps pending Atlas choices separate until both dialogs confirm the change", async () => {
    const apply = vi.fn();
    const reader = { loadLifecycle: async () => ({ roots: [{ rootId: "build:dicing:group1" }] }) };
    render(<PublicationOptimizationDialog project={source()} reader={reader} build={null} onApply={apply} onClose={vi.fn()} />);
    const options = within(screen.getByRole("dialog", { name: "素材优化与高级交付设置" }));
    const openAtlas = () => {
      fireEvent.click(options.getByRole("button", { name: "配置图集" }));
      return within(screen.getByRole("dialog", { name: "Atlas 图集设置" }));
    };
    let atlas = openAtlas();
    const group = await atlas.findByRole("checkbox", { name: "Atlas 兼容导出组：group1" });
    await waitFor(() => expect(group).toBeEnabled());
    fireEvent.click(group);
    fireEvent.click(atlas.getByRole("button", { name: "取消" }));
    expect(options.getByRole("button", { name: "应用素材优化设置" })).toBeDisabled();
    atlas = openAtlas();
    const nextGroup = await atlas.findByRole("checkbox", { name: "Atlas 兼容导出组：group1" });
    await waitFor(() => expect(nextGroup).toBeEnabled());
    expect(nextGroup).not.toBeChecked();
    fireEvent.click(nextGroup);
    fireEvent.click(atlas.getByRole("checkbox", { name: "原生 Atlas 绘制与离线原图回退" }));
    fireEvent.click(atlas.getByRole("button", { name: "确认图集设置" }));
    expect(apply).not.toHaveBeenCalled();
    expect(options.getByText("已选 1 组 · 已启用原生绘制")).toBeVisible();
    fireEvent.click(options.getByRole("button", { name: "应用素材优化设置" }));
    const saved = apply.mock.calls[0]![0];
    expect(atlasExportGroups(saved)).toEqual(["group1"]);
    expect(nativeAtlasEnabled(saved)).toBe(true);
  });
});
