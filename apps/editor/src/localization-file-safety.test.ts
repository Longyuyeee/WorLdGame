import { expect, it } from "vitest";
import { utils, write } from "xlsx";
import { zipSync } from "fflate";
import { parseLocalizationCsv } from "./localization-exchange";
import { parseLocalizationXlsx } from "./localization-xlsx";
import { LOCALIZATION_CELL_MAX_CHARS, LOCALIZATION_MAX_ROWS } from "./localization-file-limits";

it("accepts a compressed real workbook with Unicode, empty cells and multiline text", () => {
  const workbook = utils.book_new(), matrix = [["key", "translation"], ["雨", "第一行\n第二行"], ["空", ""]];
  utils.book_append_sheet(workbook, utils.aoa_to_sheet(matrix), "Translation");
  expect(parseLocalizationXlsx(write(workbook, { type: "array", bookType: "xlsx", compression: true }))).toEqual(matrix);
});
it("rejects renamed text, truncated XLSX and a sparse worksheet declaring excessive dimensions", () => {
  expect(() => parseLocalizationXlsx(new TextEncoder().encode("<html>not an xlsx</html>").buffer)).toThrow(".xlsx");
  const workbook = utils.book_new(), sheet = utils.aoa_to_sheet([["key"]]);
  sheet["!ref"] = "A1:A50002";
  utils.book_append_sheet(workbook, sheet, "Oversized");
  expect(() => parseLocalizationXlsx(write(workbook, { type: "array", bookType: "xlsx" }))).toThrow("范围");
  expect(() => parseLocalizationXlsx(new Uint8Array([80, 75, 3, 4]).buffer)).toThrow();
});
it("bounds real decompression even when the ZIP falsely declares a zero uncompressed size", () => {
  const bomb = zipSync({ "xl/large.xml": new Uint8Array(33 * 1024 * 1024) }, { level: 6 });
  const view = new DataView(bomb.buffer);
  view.setUint32(22, 0, true);
  for (let i = bomb.length - 22; i >= 0; i--) if (view.getUint32(i, true) === 0x02014b50) { view.setUint32(i + 24, 0, true); break; }
  expect(() => parseLocalizationXlsx(bomb.buffer as ArrayBuffer)).toThrow("展开");
});
it("stops CSV growth at cell and row boundaries while retaining valid quoted CSV", () => {
  expect(parseLocalizationCsv('key,translation\r\n"a","雨，\n好"')).toEqual([["key", "translation"], ["a", "雨，\n好"]]);
  expect(() => parseLocalizationCsv('"' + "a".repeat(LOCALIZATION_CELL_MAX_CHARS + 1) + '"')).toThrow("过长");
  expect(() => parseLocalizationCsv("a\n".repeat(LOCALIZATION_MAX_ROWS + 1))).toThrow("50,000");
  expect(() => parseLocalizationCsv("a,".repeat(65))).toThrow("列数");
});
