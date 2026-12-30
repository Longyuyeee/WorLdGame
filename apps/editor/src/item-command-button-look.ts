import {
  isWebLayoutComponent,
  nextWebLayoutComponentId,
  remapWebLayoutComponentResources,
  webLayoutComponentFontReferences,
  webLayoutComponentImageReferences,
  type JsonObject,
  type WebLayoutBox,
  type WebLayoutComponent,
  type WebPageLayout,
} from "@world-studio/project-domain";
import {
  layoutVariableReferences,
  remapLayoutInteraction,
  withoutLayoutInteraction,
  type LayoutVariableReference,
} from "./layout-interaction-reuse";

export interface RuleButtonLook {
  component: WebLayoutComponent;
  variables: LayoutVariableReference[];
}
export const placePackagedButton = ":place";
export const buttonPositions = {
  original: "沿用原位置",
  "top-right": "右上角",
  "top-left": "左上角",
  "middle-right": "右侧居中",
  "middle-left": "左侧居中",
} as const;
export interface RuleButtonPlacement {
  text: string;
  position: keyof typeof buttonPositions;
  device: "original" | "all" | "desktop" | "mobile";
  keepConditions: boolean;
  variables: Record<string, string>;
}
export function defaultRuleButtonPlacement(look: RuleButtonLook): RuleButtonPlacement {
  return {
    text: look.component.text,
    position: "original",
    device: "original",
    keepConditions: false,
    variables: {},
  };
}
export function buttonLookForPackage(
  component: WebLayoutComponent,
  variables: readonly JsonObject[],
): RuleButtonLook {
  const {
    navigation: _navigation,
    interaction: _interaction,
    itemCommandIds: _commands,
    itemCommandOnly: _only,
    ...look
  } = component;
  const snapshot: WebLayoutComponent = { ...look, action: "menu", hidden: false, locked: false };
  return { component: snapshot, variables: layoutVariableReferences(snapshot, variables) };
}
const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
export function isRuleButtonLook(value: unknown): value is RuleButtonLook {
  if (
    !isObject(value) ||
    !isWebLayoutComponent(value.component, "reading") ||
    value.component.kind !== "button" ||
    value.component.navigation ||
    value.component.interaction ||
    value.component.itemCommandIds ||
    value.component.itemCommandOnly ||
    !Array.isArray(value.variables)
  )
    return false;
  try {
    const expected = layoutVariableReferences(value.component);
    const stored = value.variables;
    return (
      stored.length === expected.length &&
      expected.every((row) =>
        stored.some(
          (candidate) =>
            isObject(candidate) &&
            candidate.id === row.id &&
            candidate.type === row.type &&
            typeof candidate.name === "string" &&
            !!candidate.name.trim() &&
            candidate.name.length <= 200,
        ),
      )
    );
  } catch {
    return false;
  }
}
export function ruleButtonLookAssets(component: WebLayoutComponent) {
  return [
    ...webLayoutComponentImageReferences(component).map((id) => ({ id, kind: "cg" as const })),
    ...webLayoutComponentFontReferences(component).map((id) => ({ id, kind: "font" as const })),
  ];
}
export function prepareRuleButtonPlacement(
  page: WebPageLayout,
  look: RuleButtonLook,
  choice: RuleButtonPlacement,
  commandId: string,
  variables: readonly JsonObject[],
  resolveAsset: (id: string) => string,
) {
  const id = nextWebLayoutComponentId(page.components);
  if (!id) throw Error("阅读页已满。可以绑定现有按钮，或保留剧情入口。");
  const from = choice.keepConditions
    ? remapLayoutInteraction(look.component, look.variables, variables, choice.variables)
    : withoutLayoutInteraction(look.component);
  const resources = remapWebLayoutComponentResources(from, resolveAsset);
  const text = choice.text.trim();
  if (!text || text.length > 48) throw Error("新按钮文字请输入 1～48 字。");
  const anchored = (box: WebLayoutBox, anchor: WebLayoutBox["anchor"]): WebLayoutBox => ({
    ...box,
    anchor,
    x: 0,
    y: 0,
  });
  const { viewportRules, ...base } = resources;
  // Changing position is an explicit override of the source's device and viewport positions.
  const component: WebLayoutComponent = {
    ...base,
    id,
    text,
    name: text,
    action: "menu",
    itemCommandIds: [commandId],
    itemCommandOnly: true,
    ...(choice.device === "original" ? {} : { visibility: choice.device }),
    ...(choice.position === "original"
      ? viewportRules
        ? { viewportRules }
        : {}
      : {
          desktop: anchored(from.desktop, choice.position),
          mobile: anchored(from.mobile ?? from.desktop, choice.position),
        }),
  };
  if (!isWebLayoutComponent(component, "reading")) throw Error("请检查新按钮的外观和位置。");
  return component;
}
