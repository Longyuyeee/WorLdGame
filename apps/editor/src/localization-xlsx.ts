import { read, utils, write } from "xlsx";
import { Unzip, UnzipInflate, zipSync } from "fflate";
import { assertLocalizationMatrix, LOCALIZATION_FILE_MAX_BYTES, LOCALIZATION_ZIP_MAX_BYTES, LOCALIZATION_ZIP_ENTRY_MAX_BYTES, LOCALIZATION_MAX_ROWS, LOCALIZATION_MAX_COLUMNS, LOCALIZATION_MAX_CELLS } from "./localization-file-limits";

export function encodeLocalizationXlsx(matrix: readonly (readonly string[])[]): ArrayBuffer {
  assertLocalizationMatrix(matrix);
  const sheet = utils.aoa_to_sheet(matrix.map((row) => [...row]));
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, sheet, "Localization");
  return write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
}

export function parseLocalizationXlsx(bytes: ArrayBuffer): string[][] {
  const workbook = read(boundedWorkbookZip(new Uint8Array(bytes)), { type: "array", sheets: 0, sheetRows: LOCALIZATION_MAX_ROWS + 1, dense: true, cellHTML: false, cellFormula: false, cellStyles: false, bookVBA: false });
  const sheetName = workbook.SheetNames[0];
  if (sheetName === undefined) throw new Error("XLSX 中没有工作表");
  const sheet = workbook.Sheets[sheetName]!;
  const range = utils.decode_range(sheet["!fullref"] ?? sheet["!ref"] ?? "A1");
  const rowsCount = range.e.r + 1, columnsCount = range.e.c + 1;
  if (rowsCount > LOCALIZATION_MAX_ROWS || columnsCount > LOCALIZATION_MAX_COLUMNS || rowsCount * columnsCount > LOCALIZATION_MAX_CELLS) throw Error("工作表范围过大，请移除多余行列或分批导入。");
  const rows = utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "" }).map(row => Array.from(row, value => String(value ?? "")));
  assertLocalizationMatrix(rows);
  return rows;
}

/** Inflate in small chunks before handing a bounded, stored ZIP to SheetJS. */
function boundedWorkbookZip(bytes: Uint8Array): Uint8Array {
  if (bytes.byteLength > LOCALIZATION_FILE_MAX_BYTES) throw Error("翻译文件最大 16 MB，请分批导入。");
  if (bytes.length < 22 || new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true) !== 0x04034b50) throw Error("请选择完整的 .xlsx 文件，旧版 XLS 或其他文件不能导入。");
  const directory = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset--) {
    if (directory.getUint32(offset, true) === 0x06054b50 && offset + 22 + directory.getUint16(offset + 20, true) === bytes.length) { end = offset; break; }
  }
  if (end < 0 || directory.getUint16(end + 4, true) !== 0 || directory.getUint16(end + 6, true) !== 0 || directory.getUint16(end + 8, true) !== directory.getUint16(end + 10, true) || directory.getUint32(end + 12, true) + directory.getUint32(end + 16, true) !== end) throw Error("XLSX 文件不完整或结构不受支持，请重新导出。");
  const expectedFiles = directory.getUint16(end + 10, true);
  if (expectedFiles > 512) throw Error("XLSX 文件数量过多，请重新导出。");
  const files: Record<string, Uint8Array> = Object.create(null);
  const names = new Set<string>();
  let total = 0, pending = 0, error: Error | undefined;
  const unzip = new Unzip(file => {
    if (error) return;
    if (names.size >= 512 || names.has(file.name) || file.name.length > 240 || file.name.startsWith("/") || file.name.includes("\\") || file.name.includes("\0") || file.name.split("/").some(part => part === "..")) { error = Error("XLSX 文件结构无效或文件数量过多，请重新导出。"); return; }
    names.add(file.name);
    if (file.originalSize !== undefined && file.originalSize > LOCALIZATION_ZIP_ENTRY_MAX_BYTES) { error = Error("XLSX 展开内容过大，请分批导入。"); return; }
    let size = 0;
    const chunks: Uint8Array[] = [];
    pending++;
    file.ondata = (failure, data, final) => {
      if (error) return;
      if (failure) { error = Error("XLSX 文件不完整或压缩格式不受支持，请重新导出。"); return; }
      size += data.length; total += data.length;
      if (size > LOCALIZATION_ZIP_ENTRY_MAX_BYTES || total > LOCALIZATION_ZIP_MAX_BYTES) { error = Error("XLSX 单个内容超过 32 MB 或展开总量超过 64 MB，请分批导入。"); file.terminate?.(); return; }
      chunks.push(data);
      if (final) {
        const content = new Uint8Array(size); let offset = 0;
        for (const chunk of chunks) { content.set(chunk, offset); offset += chunk.length; }
        files[file.name] = content; pending--;
      }
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  try {
    for (let offset = 0; offset < bytes.length && !error; offset += 1024) unzip.push(bytes.subarray(offset, offset + 1024), offset + 1024 >= bytes.length);
  } catch { throw error ?? Error("XLSX 文件损坏或压缩格式不受支持，请重新导出。"); }
  if (error) throw error;
  if (pending || names.size !== expectedFiles || !files["[Content_Types].xml"] || !files["xl/workbook.xml"]) throw Error("XLSX 文件不完整，请重新导出。");
  return zipSync(files, { level: 0 });
}
