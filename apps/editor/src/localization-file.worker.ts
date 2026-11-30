import { parseLocalizationCsv } from "./localization-exchange";
import { assertLocalizationMatrix, LOCALIZATION_FILE_MAX_BYTES } from "./localization-file-limits";

self.addEventListener("message", async (event: MessageEvent<{ id: number; file: File }>) => {
  const { id, file } = event.data;
  try {
    if (file.size > LOCALIZATION_FILE_MAX_BYTES) throw Error("翻译文件最大 16 MB，请分批导入。");
    const matrix = /\.xlsx$/iu.test(file.name)
      ? (await import("./localization-xlsx")).parseLocalizationXlsx(await file.arrayBuffer())
      : /\.csv$/iu.test(file.name) ? parseLocalizationCsv(await file.text())
      : (() => { throw Error("仅支持 .csv 或 .xlsx 文件"); })();
    assertLocalizationMatrix(matrix);
    self.postMessage({ id, ok: true, matrix });
  } catch (error) {
    self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : "翻译文件无法读取。" });
  }
});
