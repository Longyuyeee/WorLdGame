import { assertLocalizationMatrix, LOCALIZATION_FILE_MAX_BYTES } from "./localization-file-limits";

let serial = 0;
export function importLocalizationFile(file: File, { signal, timeoutMs = 20_000 }: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<string[][]> {
  if (signal?.aborted) return Promise.reject(new DOMException("已取消翻译导入，工程未更改。", "AbortError"));
  if (!/\.(csv|xlsx)$/iu.test(file.name)) return Promise.reject(Error("仅支持 .csv 或 .xlsx 文件"));
  if (file.size > LOCALIZATION_FILE_MAX_BYTES) return Promise.reject(Error("翻译文件最大 16 MB，请分批导入。"));
  let worker: Worker;
  try { worker = new Worker(new URL("./localization-file.worker.ts", import.meta.url), { type: "module", name: "world-studio-translation-import" }); }
  catch { return Promise.reject(Error("无法启动后台导入，请刷新或更换支持 Web Worker 的浏览器后重试。")); }
  const id = ++serial;
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (action: () => void) => { if (settled) return; settled = true; clearTimeout(timer); signal?.removeEventListener("abort", cancel); worker.terminate(); action(); };
    const cancel = () => finish(() => reject(new DOMException("已取消翻译导入，工程未更改。", "AbortError")));
    const timer = setTimeout(() => finish(() => reject(Error("翻译文件处理超时，已停止导入。请缩小文件后重试。"))), timeoutMs);
    signal?.addEventListener("abort", cancel, { once: true });
    worker.addEventListener("error", event => { event.preventDefault(); finish(() => reject(Error("翻译文件处理失败，工程未更改。请检查文件后重试。"))); });
    worker.addEventListener("messageerror", () => finish(() => reject(Error("翻译文件结果无法读取，请重试。"))));
    worker.addEventListener("message", (event: MessageEvent) => {
      if (settled || event.data?.id !== id) return;
      if (event.data.ok !== true) { finish(() => reject(Error(typeof event.data.error === "string" ? event.data.error : "翻译文件处理失败，请重试。"))); return; }
      try { assertLocalizationMatrix(event.data.matrix); finish(() => resolve(event.data.matrix)); }
      catch (error) { finish(() => reject(error)); }
    });
    if (signal?.aborted) { cancel(); return; }
    try { worker.postMessage({ id, file }); }
    catch { finish(() => reject(Error("无法读取所选文件，请重新选择。"))); }
  });
}
