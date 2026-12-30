import type { CanonicalProject, GameplayButtonId, GameplayDevice, GameplaySurface, WebAdditionalLayoutSurface, WebLayoutSurface, WebPlayerScreenId, WebLayoutVisualState, WebReadingLineScope } from '@world-studio/project-domain';
import type { SkinTask } from './PlayerSkinWorkspace';

export interface AppearanceLocation {
  readonly page: 'title' | 'reading' | 'fonts' | 'skin' | 'pages' | 'custom';
  readonly customPageId?: string;
  readonly listCompositionId?:string;
  readonly listId?: string;
  readonly listItemId?: string;
  readonly screen?: WebPlayerScreenId;
  readonly surface?: WebLayoutSurface;
  readonly additionalSurface?: WebAdditionalLayoutSurface;
  readonly task?: SkinTask;
  readonly componentId?: string;
  readonly componentTemplateId?: string;
  readonly componentStyleState?: WebLayoutVisualState;
  readonly focusLabel?: string;
  readonly gameplayButton?: {
    readonly surface: GameplaySurface;
    readonly action: GameplayButtonId;
    readonly device: GameplayDevice;
    readonly state?: WebLayoutVisualState;
  };
}

export type StoryAppearanceSource =
  | { readonly kind: "line"; readonly scope: WebReadingLineScope }
  | { readonly kind: "choice"; readonly sceneId: string; readonly choiceId: string; readonly optionId?: string | undefined };

export function resolveStoryAppearanceSource(project: CanonicalProject, source: StoryAppearanceSource) {
  const sceneId = source.kind === "line" ? source.scope.sceneId : source.sceneId;
  const rows = project.scripts[sceneId]?.statements;
  const statement = source.kind === "line"
    ? rows?.find(row => (row.kind === "dialogue" || row.kind === "narration") && row.textId === source.scope.textId)
    : rows?.find(row => row.kind === "choice" && row.id === source.choiceId);
  if (typeof statement?.id !== "string") return undefined;
  if (source.kind === "choice" && source.optionId !== undefined) {
    const optionId = source.optionId;
    if (!Array.isArray(statement.options) || !statement.options.some(option =>
      option && typeof option === "object" && !Array.isArray(option) && option.id === optionId)) return undefined;
  }
  return { sceneId, statementId: statement.id };
}
