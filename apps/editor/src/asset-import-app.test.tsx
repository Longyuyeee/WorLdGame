import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildLosslessDicingAtlas,
  createBlobDigest,
  createLosslessDicingPngDeliveryManifest,
  serializeLosslessDicingPngDeliveryManifest
} from "@world-studio/project-persistence";
import { App } from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
});

function openVaultTool(label: string | RegExp, name: string) {
  fireEvent.click(screen.getByRole("button", { name: label }));
  return within(screen.getByRole("dialog", { name }));
}
const openFiles = () => openVaultTool(/^文件信息与维护/, "文件信息与维护");
const openMaintenance = () => openVaultTool("高级资源维护与优化", "高级资源维护与优化");

describe("S0.30 typed resource manifest compiler integration", () => {
  it("keeps the asset dialog open for IME Escape and closes it for a normal Escape", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory()); render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "素材" }));
    fireEvent.click(await screen.findByRole("button", { name: "导入与管理素材" }));
    const dialog = screen.getByRole("dialog", { name: "素材管理" }), input = screen.getByLabelText("资源显示名称");
    fireEvent.keyDown(input, { key: "Escape", isComposing: true }); expect(dialog).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Escape", keyCode: 229 }); expect(dialog).toBeInTheDocument();
    fireEvent(dialog, new Event("cancel", { cancelable: true })); expect(screen.queryByRole("dialog", { name: "素材管理" })).not.toBeInTheDocument();
  });
  it("imports real File bytes, persists stable metadata and reports exact deduplication", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: "素材" }));
    expect(screen.getByRole("heading", { name: "素材库" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "素材处理进度与检查" }));
    await waitFor(() => expect(screen.getByText("先导入素材")).toBeVisible());
    fireEvent.click(within(screen.getByRole("dialog", { name: "素材处理进度与检查" })).getByRole("button", { name: "关闭" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "导入与管理素材" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "导入与管理素材" }));

    let maintenance = openMaintenance();
    expect(screen.getByRole("heading", { name: "资源血缘与安全回收" })).toBeVisible();
    expect(maintenance.getByText("Lifecycle r1")).toBeVisible();
    expect(screen.getByRole("button", { name: "安全扫描" })).toBeEnabled();
    fireEvent.click(maintenance.getByRole("button", { name: "关闭" }));

    const picker = screen.getByLabelText("选择资源文件");
    const png = new Uint8Array(10_000);
    png.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 7, 128, 0, 0, 4, 56, 8, 6, 0, 0, 0, 0, 0, 0, 0]);
    const firstFile = new File([png], "Broadcast CG.png", {
      type: "image/png"
    });
    fireEvent.change(picker, { target: { files: [firstFile] } });
    expect(screen.getByLabelText("资源 Asset ID")).toHaveValue("broadcast_cg");
    expect(screen.getByLabelText("资源显示名称")).toHaveValue("Broadcast CG");
    expect(screen.getByLabelText("资源类型")).toHaveValue("cg");
    fireEvent.click(screen.getByRole("button", { name: "导入到资源保险库" }));

    await waitFor(() => expect(screen.getByText(/媒体检查通过；新 Blob 与 broadcast_cg 已原子写入 Index r1/)).toBeVisible());
    maintenance = openMaintenance();
    expect(maintenance.getByText("Lifecycle r2")).toBeVisible();
    expect(screen.getAllByText("1", { selector: ".asset-lifecycle__metrics strong" })).toHaveLength(2);
    fireEvent.click(maintenance.getByRole("button", { name: "图集优化" }));
    expect(screen.getByRole("button", { name: "分析候选 · 1" })).toBeDisabled();
    fireEvent.click(maintenance.getByRole("button", { name: "关闭" }));
    let files = openFiles();
    expect(within(screen.getByLabelText("已导入资源")).getByText("Broadcast CG")).toBeVisible();
    expect(within(screen.getByLabelText("已导入资源")).getByText(/PASS · PNG · 1920×1080/)).toBeVisible();
    expect(screen.getByRole("button", { name: "保存到本机" })).toBeVisible();

    fireEvent.click(files.getByRole("button", { name: "更多文件工具：Broadcast CG" }));
    const tools = within(screen.getByRole("dialog", { name: "文件工具" }));
    expect(tools.getByRole("button", { name: "生成缩略图" })).toBeEnabled();
    fireEvent.click(tools.getByRole("button", { name: "生成 Sidecar" }));
    await waitFor(() => expect(tools.getByRole("status")).toHaveTextContent(/Sidecar 已原子发布/));
    fireEvent.click(tools.getByRole("button", { name: "生成 Sidecar" }));
    await waitFor(() => expect(tools.getByRole("status")).toHaveTextContent(/Sidecar 已按相同 recipe 精确复用/));
    fireEvent.click(tools.getByRole("button", { name: "返回" }));
    fireEvent.click(files.getByRole("button", { name: "关闭" }));
    maintenance = openMaintenance();
    expect(maintenance.getByText("Lifecycle r4")).toBeVisible();
    expect(screen.getAllByText("1", { selector: ".asset-lifecycle__metrics strong" })).toHaveLength(2);
    fireEvent.click(maintenance.getByRole("button", { name: "关闭" }));

    const duplicateFile = new File([png], "Broadcast CG Copy.png", {
      type: "image/png"
    });
    fireEvent.change(picker, { target: { files: [duplicateFile] } });
    expect(screen.getByLabelText("资源 Asset ID")).toHaveValue("broadcast_cg_copy");
    fireEvent.click(screen.getByRole("button", { name: "导入到资源保险库" }));
    await waitFor(() => expect(screen.getByText(/媒体检查通过并复用相同 SHA-256 Blob.*Index r2/)).toBeVisible());
    files = openFiles();
    const fileList = within(screen.getByLabelText("已导入资源"));
    const searchFiles = files.getByRole("searchbox", { name: "搜索素材文件" });
    expect(fileList.getAllByRole("article")).toHaveLength(2);
    fireEvent.change(searchFiles, { target: { value: "BROADCAST_CG_COPY" } });
    expect(fileList.getAllByRole("article")).toHaveLength(1);
    expect(fileList.getByText("Broadcast CG Copy")).toBeVisible();
    fireEvent.click(files.getByRole("button", { name: "更多文件工具：Broadcast CG Copy" }));
    const copyTools = within(screen.getByRole("dialog", { name: "文件工具" }));
    expect(copyTools.queryByText(/Sidecar 已/)).toBeNull();
    fireEvent.click(copyTools.getByRole("button", { name: "返回" }));
    expect(searchFiles).toHaveValue("BROADCAST_CG_COPY");
    fireEvent.change(searchFiles, { target: { value: "" } });
    fireEvent.click(files.getByRole("button", { name: "关闭" }));
    maintenance = openMaintenance();
    fireEvent.click(maintenance.getByRole("button", { name: "图集优化" }));
    const dicingButton = screen.getByRole("button", { name: "分析候选 · 2" });
    expect(dicingButton).toBeEnabled();
    const atlasRgba = new Uint8Array(8 * 8 * 4).fill(255);
    const atlasArtifact = buildLosslessDicingAtlas([
      { assetId: "broadcast_cg", width: 8, height: 8, rgba: atlasRgba },
      { assetId: "broadcast_cg_copy", width: 8, height: 8, rgba: atlasRgba.slice() }
    ], { cellSize: 64, padding: 2, maxAtlasSize: 2048 });
    const encodedAtlasPages = atlasArtifact.pages.map((page) => {
      const encoded = new Uint8Array(33).fill(9);
      encoded.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
      const view = new DataView(encoded.buffer);
      view.setUint32(16, page.width);
      view.setUint32(20, page.height);
      encoded.set([8, 6, 0, 0, 0], 24);
      return { ...page, encoded };
    });
    const deliveryManifest = createLosslessDicingPngDeliveryManifest(atlasArtifact.manifest, encodedAtlasPages.map((page) => ({
      pageId: page.pageId, width: page.width, height: page.height, rgbaDigest: page.rgbaDigest,
      encodedDigest: createBlobDigest(page.encoded), encodedByteLength: page.encoded.byteLength, mimeType: "image/png" as const
    })));
    class DicingWorker {
      private readonly listeners = new Map<string, (event: MessageEvent) => void>();
      addEventListener(type: string, listener: (event: MessageEvent) => void): void { this.listeners.set(type, listener); }
      postMessage(request: { readonly id: number; readonly operation?: string; readonly assetId?: string }): void {
        if (request.operation === "build-atlas") {
          this.listeners.get("message")?.({ data: { id: request.id, ok: true, artifact: {
            deliveryManifestJson: serializeLosslessDicingPngDeliveryManifest(deliveryManifest),
            pages: encodedAtlasPages.map((page) => ({ ...page, rgba: page.rgba.buffer.slice(0), encoded: page.encoded.buffer.slice(0) }))
          } } } as MessageEvent);
          return;
        }
        if (request.assetId !== undefined) {
          this.listeners.get("message")?.({ data: { id: request.id, ok: true, strategy: "atlas", width: 8, height: 8,
            rgba: atlasRgba.buffer.slice(0), manifestDigest: atlasArtifact.manifest.manifestDigest } } as MessageEvent);
          return;
        }
        this.listeners.get("message")?.({ data: {
          id: request.id,
          ok: true,
          report: {
            schemaVersion: 1,
            algorithm: "lossless-rgba-dicing-discovery/v1",
            evaluatedImageCount: 2,
            minSharedTileRatio: 0.35,
            candidateGroups: [{
              groupId: "dicing-broadcast",
              assetIds: ["broadcast_cg", "broadcast_cg_copy"],
              minimumPairSimilarity: 1,
              report: {
                schemaVersion: 1,
                algorithm: "lossless-rgba-dicing/v1",
                cellSize: 64,
                imageCount: 2,
                duplicateDecodedImageCount: 1,
                placementCount: 510,
                uniqueTileCount: 200,
                repeatedPlacementCount: 310,
                zeroTileCount: 0,
                originalRgbaBytes: 33_177_600,
                uniqueTileBytes: 13_107_200,
                estimatedManifestBytes: 24_576,
                estimatedDicedBytes: 13_131_776,
                netSavingsBytes: 20_045_824,
                netSavingsRatio: 0.6042,
                decision: "adopt",
                reason: "net-savings",
                reconstructionVerified: true,
                sourceDigests: [`sha256:${"b".repeat(64)}`, `sha256:${"b".repeat(64)}`],
                planDigest: atlasArtifact.manifest.sourcePlanDigest
              }
            }],
            unassignedAssetIds: [],
            discoveryDigest: `sha256:${"d".repeat(64)}`
          }
        } } as MessageEvent);
      }
      terminate(): void { /* completed */ }
    }
    vi.stubGlobal("Worker", DicingWorker);
    fireEvent.click(dicingButton);
    await waitFor(() => expect(screen.getByText("发现 1 个严格相似组")).toBeVisible());
    fireEvent.click(maintenance.getByRole("button", { name: "查看候选详情" }));
    const candidateDetails = within(screen.getByRole("dialog", { name: "图集候选详情" }));
    expect(screen.getByText(/逐字节重建 PASS/)).toBeVisible();
    expect(screen.getByText(/1 重复源/)).toBeVisible();
    expect(screen.getByText(/RGBA 代理节省 60.4%/)).toBeVisible();
    const publishButton = screen.getByRole("button", { name: "编码并复决策发布" });
    expect(publishButton).toBeEnabled();
    fireEvent.click(publishButton);
    await waitFor(() => expect(screen.getByText(/已原子发布 Manifest 与 1 个无损 PNG Atlas Page/)).toBeVisible(), { timeout: 5_000 });
    expect(screen.getByText(/Original 保持受保护/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "验证 Runtime Loader" }));
    await waitFor(() => expect(screen.getByText(/Runtime Loader PASS/)).toBeVisible(), { timeout: 5_000 });
    expect(screen.getByText(/当前 Original 身份匹配/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "验证内存调度" }));
    await waitFor(() => expect(screen.getByText(/MEMORY SCHEDULER PASS/)).toBeVisible(), { timeout: 5_000 });
    expect(screen.getByText(/压力清理后驻留 0 B、任务 0/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "验证剧情预测" }));
    await waitFor(() => expect(screen.getByText(/STORY PREDICTION PASS/)).toBeVisible(), { timeout: 5_000 });
    expect(screen.getByText(/分支公共预取 1.*回滚引用 1.*画廊临时引用 1/)).toBeVisible();
    expect(screen.getByText(/低内存后保留当前 1、回滚 0，最终驻留 0 B、任务 0/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "验证资源编译" }));
    await waitFor(() => expect(screen.getByText(/RESOURCE COMPILER PASS/)).toBeVisible(), { timeout: 5_000 });
    expect(screen.getByText(/3 场景 · 10 语句窗口 · 3 条类型化演出 · 2 个已验证 Asset/)).toBeVisible();
    expect(screen.getByText(/转场依赖 2 · 分支公共预取 1 · 未从描述文字猜测资源/)).toBeVisible();
    vi.stubGlobal("Worker", undefined);
    fireEvent.click(candidateDetails.getByRole("button", { name: "返回" }));
    fireEvent.click(maintenance.getByRole("button", { name: "关闭" }));
    fireEvent.click(screen.getByRole("button", { name: "关闭资源保险库" }));
    fireEvent.click(screen.getByRole("button", { name: "清单" }));
    expect(screen.getByRole("table", { name: "素材清单" })).toBeVisible();
    expect(screen.getByRole("button", { name: "管理素材：Broadcast CG" })).toBeVisible();
    expect(screen.getByRole("button", { name: "管理素材：Broadcast CG Copy" })).toBeVisible();
    expect(screen.getAllByText("已通过")).toHaveLength(2);
  }, 20_000);

  it("rejects MIME-confused bytes before creating a Blob or Index revision", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    render(<App />);
    const vaultButton = await screen.findByRole("button", { name: "打开资源保险库" });
    await waitFor(() => expect(within(vaultButton).getByText(/Index r0/)).toBeVisible());
    fireEvent.click(vaultButton);
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 16, 0, 0, 0, 16, 8, 6, 0, 0, 0, 0, 0, 0, 0]);
    fireEvent.change(screen.getByLabelText("选择资源文件"), {
      target: { files: [new File([png], "confused.jpg", { type: "image/jpeg" })] }
    });
    fireEvent.click(screen.getByRole("button", { name: "导入到资源保险库" }));
    await waitFor(() => expect(screen.getByText("文件声明与真实内容不一致")).toBeVisible());
    expect(screen.getByText("文件信息与维护 · 0 项素材")).toBeVisible();
    expect(screen.getAllByText(/Index r0/)).not.toHaveLength(0);
    openFiles();
    expect(within(screen.getByLabelText("已导入资源")).queryAllByRole("article")).toHaveLength(0);
  }, 10_000);
});
