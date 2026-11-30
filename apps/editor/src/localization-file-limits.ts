export const LOCALIZATION_FILE_MAX_BYTES = 16 * 1024 * 1024;
export const LOCALIZATION_ZIP_MAX_BYTES = 64 * 1024 * 1024;
export const LOCALIZATION_ZIP_ENTRY_MAX_BYTES = 32 * 1024 * 1024;
export const LOCALIZATION_MAX_ROWS = 50_001;
export const LOCALIZATION_MAX_COLUMNS = 64;
export const LOCALIZATION_MAX_CELLS = 500_000;
export const LOCALIZATION_CELL_MAX_CHARS = 65_536;
export const LOCALIZATION_TEXT_MAX_CHARS = 16 * 1024 * 1024;

export function assertLocalizationMatrix(value: unknown): asserts value is string[][] {
  if (!Array.isArray(value) || value.length > LOCALIZATION_MAX_ROWS) throw Error("翻译文件最多 50,000 条文本，请分批导入。");
  let cells = 0, characters = 0;
  for (const row of value) {
    if (!Array.isArray(row) || row.length > LOCALIZATION_MAX_COLUMNS) throw Error("翻译文件列数过多，请使用导出的模板。");
    cells += row.length;
    if (cells > LOCALIZATION_MAX_CELLS) throw Error("翻译文件单元格过多，请分批导入。");
    for (const cell of row) {
      if (typeof cell !== "string" || cell.length > LOCALIZATION_CELL_MAX_CHARS) throw Error("单条翻译过长或格式无效，请检查后重试。");
      characters += cell.length;
      if (characters > LOCALIZATION_TEXT_MAX_CHARS) throw Error("翻译文字总量过大，请分批导入。");
    }
  }
}
