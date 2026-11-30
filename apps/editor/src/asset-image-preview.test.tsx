import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createBlobDigest, type AssetIndexEntry } from "@world-studio/project-persistence";
import { AssetLibraryPreview } from "./asset-library-card";
const bytes = new Uint8Array([1, 2, 3]);
const entry: AssetIndexEntry = { assetId: "image", displayName: "立绘", kind: "character", tags: [], source: { digest: createBlobDigest(bytes), byteLength: 3, mimeType: "image/png" }, preservedFields: { inspection: { status: "pass" } } };
afterEach(() => vi.unstubAllGlobals());
it.each(['font', 'video', 'other'] as const)('shows a typed %s file card without an image error or unnecessary byte reads', kind => {
  const read = vi.fn(); render(<AssetLibraryPreview entry={{ ...entry, kind, source: { ...entry.source, mimeType: kind === 'font' ? 'font/woff2' : kind === 'video' ? 'video/webm' : 'application/octet-stream' } }} reader={{ read }} />);
  expect(screen.queryByText(/图片预览暂不可用/)).toBeNull(); expect(screen.queryByRole('button', { name: '重新准备图片预览' })).toBeNull(); expect(read).not.toHaveBeenCalled();
  expect(screen.getByText(/已通过媒体检查/)).toBeInTheDocument();
});
it("releases a verified image preview on close", async () => {
  const create = vi.fn(() => "blob:image"), revoke = vi.fn();
  vi.stubGlobal("URL", class extends URL { static override createObjectURL = create; static override revokeObjectURL = revoke; });
  const view = render(<AssetLibraryPreview entry={entry} reader={{ read: async () => bytes }} />);
  await waitFor(() => expect(screen.getByRole("img", { name: "立绘" })).toHaveAttribute("src", "blob:image"));
  view.unmount(); expect(revoke).toHaveBeenCalledWith("blob:image");
});
it("previews a checked SVG through an image element and releases its URL",async()=>{
  const create=vi.fn(()=>"blob:svg"),revoke=vi.fn();vi.stubGlobal("URL",class extends URL {static override createObjectURL=create;static override revokeObjectURL=revoke;});
  const view=render(<AssetLibraryPreview entry={{...entry,source:{...entry.source,mimeType:"image/svg+xml"}}} reader={{read:async()=>bytes}}/>);
  await screen.findByRole("img",{name:"立绘"});expect(create.mock.calls).toHaveLength(1);view.unmount();expect(revoke).toHaveBeenCalledWith("blob:svg");
});
it.each([new Uint8Array([1]), new Uint8Array([3, 2, 1])])("does not show a wrong-length or wrong-digest thumbnail", async bad => {
  const create = vi.fn();
  vi.stubGlobal("URL", class extends URL { static override createObjectURL = create; static override revokeObjectURL = vi.fn(); });
  render(<AssetLibraryPreview entry={entry} reader={{ read: async () => bad }} />);
  await act(async () => {}); expect(create).not.toHaveBeenCalled(); expect(screen.queryByRole("img")).toBeNull();
});
it('explains a failed image read and retries without changing the asset', async () => {
  const create = vi.fn(() => 'blob:retry'), revoke = vi.fn(); vi.stubGlobal('URL', class extends URL { static override createObjectURL = create; static override revokeObjectURL = revoke; });
  const read = vi.fn().mockResolvedValueOnce(null).mockResolvedValue(bytes), view = render(<AssetLibraryPreview entry={entry} reader={{ read }} />);
  await screen.findByText(/图片读取失败/); fireEvent.click(screen.getByRole('button', { name: '重新准备图片预览' }));
  await waitFor(() => expect(screen.getByRole('img', { name: '立绘' })).toHaveAttribute('src', 'blob:retry'));
  fireEvent.error(screen.getByRole('img')); expect(screen.getByText(/图片无法显示/)).toBeInTheDocument(); view.unmount(); expect(revoke).toHaveBeenCalledWith('blob:retry');
});
