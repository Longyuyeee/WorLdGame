import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { IndexedDbProjectFileStore } from "./indexeddb-project-store";
import { StrictMode, useState } from "react";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("writer lease component lifecycle", () => {
  it("records the actually acquired owner after StrictMode repeats initialization", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    const acquired = vi.spyOn(IndexedDbProjectFileStore.prototype, "acquire");
    const view = render(<StrictMode><App /></StrictMode>); await screen.findByRole("button", { name: "保存到本机" });
    const owner = acquired.mock.calls.at(-1)![0];
    expect(sessionStorage.getItem("world-studio.writer-owner.v1")).toBe(owner);
    view.unmount(); expect(JSON.parse(sessionStorage.getItem("world-studio.writer-owner-handoff.v1")!).ownerId).toBe(owner);
  });
  it("keeps the acquired owner in sessionStorage through ordinary renders and reload handoff", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    const acquired = vi.spyOn(IndexedDbProjectFileStore.prototype, "acquire");
    const view = render(<App />); await screen.findByRole("button", { name: "保存到本机" });
    const owner = acquired.mock.calls[0]![0];
    expect(sessionStorage.getItem("world-studio.writer-owner.v1")).toBe(owner);
    fireEvent.click(within(screen.getByRole("navigation", { name: "主要功能" })).getByRole("button", { name: "检查" }));
    expect(sessionStorage.getItem("world-studio.writer-owner.v1")).toBe(owner);
    view.unmount(); expect(JSON.parse(sessionStorage.getItem("world-studio.writer-owner-handoff.v1")!).ownerId).toBe(owner);
    acquired.mockRestore();
  });
  it("releases the active lease when the content editor unmounts", async () => {
    const indexedDb = new IDBFactory();
    vi.stubGlobal("indexedDB", indexedDb);
    const view = render(<App />);
    await screen.findByRole("button", { name: "保存到本机" });

    view.unmount();
    const contender = new IndexedDbProjectFileStore(indexedDb, "prj_twilight_broadcast");
    await waitFor(async () => {
      await expect(contender.acquire("writer_after_unmount", Date.now(), 60_000))
        .resolves.toMatchObject({ status: "acquired" });
    });
  });

  it("automatically retries after a stale writer lease expires", async () => {
    const indexedDb = new IDBFactory();
    vi.stubGlobal("indexedDB", indexedDb);
    const staleWriter = new IndexedDbProjectFileStore(indexedDb, "prj_twilight_broadcast");
    await expect(staleWriter.acquire("writer_stale_window", Date.now(), 100))
      .resolves.toMatchObject({ status: "acquired" });

    render(<App />);
    expect(await screen.findByRole("heading", { name: "此项目已在另一个窗口编辑" }))
      .toBeVisible();
    expect(screen.getByText('查看技术详情')).toBeVisible();
    expect(screen.getByText(/届时将自动重试/)).not.toBeVisible();
    expect(await screen.findByRole("button", { name: "保存到本机" }, { timeout: 2_000 }))
      .toBeEnabled();
  });

  it('returns home during opening and releases a lease acquired after the editor unmounts', async () => {
    const indexedDb = new IDBFactory(); vi.stubGlobal('indexedDB', indexedDb);
    let resume: () => void = () => {};
    const pause = new Promise<void>(resolve => { resume = resolve; });
    const acquire = IndexedDbProjectFileStore.prototype.acquire;
    const released = vi.spyOn(IndexedDbProjectFileStore.prototype, 'release');
    vi.spyOn(IndexedDbProjectFileStore.prototype, 'acquire').mockImplementationOnce(async function (this: IndexedDbProjectFileStore, ...args) {
      await pause; return acquire.apply(this, args);
    });
    function Host() {
      const [open, setOpen] = useState(true);
      return open ? <App onReturnHome={() => setOpen(false)} /> : <h1>项目首页</h1>;
    }
    render(<Host />);
    expect(screen.getByRole('heading', { name: '正在打开工程…' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '返回项目首页' }));
    expect(screen.getByRole('heading', { name: '项目首页' })).toBeVisible(); resume();
    await waitFor(() => expect(released).toHaveBeenCalledOnce());
    const contender = new IndexedDbProjectFileStore(indexedDb, 'prj_twilight_broadcast');
    await waitFor(async () => expect(await contender.acquire('writer_after_cancelled_open', Date.now(), 60000)).toMatchObject({ status: 'acquired' }));
    expect(await contender.read('project.json')).toBeNull();
  });
});
