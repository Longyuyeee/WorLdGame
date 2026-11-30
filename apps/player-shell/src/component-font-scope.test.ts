import { expect, it } from "vitest";
import { resolvePlayerTypographyV1 } from "./player-typography";
it("does not select imported component-only fonts as the automatic story font while allowing explicit selection", () => {
  const font = { assetId: "component_font", kind: "font", assetIndexMetadata: { fontScope: "component" } }, sources = [{ assetId: "component_font", displayName: "组件字体", url: "blob:font", mimeType: "font/woff2" }];
  expect(resolvePlayerTypographyV1("zh-CN", [font], sources).projectFont).toBeNull(); expect(resolvePlayerTypographyV1("zh-CN", [font], sources, "asset:component_font").projectFont?.assetId).toBe("component_font");
  const existing = { assetId: "existing_font", kind: "font" }; expect(resolvePlayerTypographyV1("zh-CN", [font, existing], [...sources, { ...sources[0]!, assetId: "existing_font" }]).projectFont?.assetId).toBe("existing_font");
});
