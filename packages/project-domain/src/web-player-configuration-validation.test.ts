import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin, defaultWebPlayerScreens, defaultWebPlayerLayout, defaultWebPlayerSkinImages, defaultWebPlayerSkinTemplate, isWebPlayerSkin } from "./index";

it("rejects JSON coercion values throughout page, image, identity and component enums without throwing", () => {
  const layout = defaultWebPlayerLayout();
  const skin = { ...defaultWebPlayerSkin(), screens: defaultWebPlayerScreens(), layout: { ...layout, title: { ...layout.title, components: [{ id: "layout_probe", kind: "button", text: "开始", assetId: "", action: "start", fit: "contain", visibility: "all", desktop: layout.title.desktop.primary, mobile: null }] } }, images: defaultWebPlayerSkinImages(), template: defaultWebPlayerSkinTemplate() };
  const paths = ["screens.saveColumns", "screens.panels.menu.placement", "screens.panels.menu.motion", "layout.title.components.0.kind", "layout.title.components.0.fit", "layout.title.components.0.visibility", "images.backgrounds.title.fit", "template.name.mode", "template.name.align", "template.portrait.side", "template.portrait.fit"];
  for (const path of paths) {
    for (const invalid of [null, {}, { toString: 0 }, ["center"], ["fade"], ["button"], ["cover"], ["desktop"], ["inline"], ["left"], [3]]) {
      const changed = structuredClone(skin) as unknown as Record<string, unknown>;
      const parts = path.split("."); let owner = changed;
      for (const part of parts.slice(0, -1)) owner = owner[part] as Record<string, unknown>;
      owner[parts.at(-1)!] = invalid;
      expect(isWebPlayerSkin(changed), `${path}: ${JSON.stringify(invalid)}`).toBe(false);
    }
  }
  expect(isWebPlayerSkin(skin)).toBe(true);
});

it("rejects coerced theme and accent before applying any project changes", () => {
  const project = createProjectTemplate("Validation", "018f08d8-71a1-7bc2-a627-2f4a843ee420");
  for (const value of [{ theme: ["paper"] }, { accent: ["teal"] }, { theme: { toString: 0 } }]) expect(() => applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, ...value } as never)).toThrow("主题");
  expect(project.ui.preservedFields).toBeUndefined();
});
