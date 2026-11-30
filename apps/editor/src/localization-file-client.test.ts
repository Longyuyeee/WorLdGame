import { afterEach, expect, it, vi } from "vitest";
import { importLocalizationFile } from "./localization-file-client";
import { LOCALIZATION_FILE_MAX_BYTES } from "./localization-file-limits";

class TestWorker extends EventTarget {
  static instances: TestWorker[] = [];
  request!: { id: number; file: File };
  terminate = vi.fn();
  constructor() { super(); TestWorker.instances.push(this); }
  postMessage(request: TestWorker["request"]) { this.request = request; }
  reply(data: unknown) { this.dispatchEvent(new MessageEvent("message", { data })); }
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); TestWorker.instances = []; });
const start = (signal?: AbortSignal, timeoutMs?: number) => {
  vi.stubGlobal("Worker", TestWorker);
  const promise = importLocalizationFile(new File(["content"], "words.xlsx"), { ...(signal ? { signal } : {}), ...(timeoutMs === undefined ? {} : { timeoutMs }) });
  return { promise, worker: TestWorker.instances.at(-1)! };
};
it("rejects oversized input before creating a worker and reports unavailable background support", async () => {
  const create = vi.fn(); vi.stubGlobal("Worker", create);
  const file = new File([], "large.xlsx"); Object.defineProperty(file, "size", { value: LOCALIZATION_FILE_MAX_BYTES + 1 });
  await expect(importLocalizationFile(file)).rejects.toThrow("16 MB"); expect(create).not.toHaveBeenCalled();
  vi.stubGlobal("Worker", undefined);
  await expect(importLocalizationFile(new File(["data"], "small.xlsx"))).rejects.toThrow("后台");
});
it("accepts only the matching bounded result and releases the worker", async () => {
  const { promise, worker } = start();
  worker.reply({ id: worker.request.id - 1, ok: true, matrix: [["wrong"]] });
  worker.reply({ id: worker.request.id, ok: true, matrix: [["雨", "hello"]] });
  await expect(promise).resolves.toEqual([["雨", "hello"]]); expect(worker.terminate).toHaveBeenCalledTimes(1);
});
it("cancels and ignores a late result without preventing a new attempt", async () => {
  const controller = new AbortController(), { promise, worker } = start(controller.signal);
  controller.abort(); await expect(promise).rejects.toMatchObject({ name: "AbortError" });
  worker.reply({ id: worker.request.id, ok: true, matrix: [["late"]] });
  const retry = start(); retry.worker.reply({ id: retry.worker.request.id, ok: true, matrix: [["fresh"]] });
  await expect(retry.promise).resolves.toEqual([["fresh"]]); expect(worker.terminate).toHaveBeenCalledTimes(1);
});
it("terminates stalled parsing and rejects malformed results", async () => {
  vi.useFakeTimers(); const first = start(undefined, 100);
  const rejected = expect(first.promise).rejects.toThrow("超时"); await vi.advanceTimersByTimeAsync(100); await rejected;
  expect(first.worker.terminate).toHaveBeenCalledOnce();
  const second = start(); second.worker.reply({ id: second.worker.request.id, ok: true, matrix: [[123]] });
  await expect(second.promise).rejects.toThrow("格式"); expect(second.worker.terminate).toHaveBeenCalledOnce();
});
