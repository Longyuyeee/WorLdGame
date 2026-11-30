import { defaultWebChoiceButtonStateMotion, applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_NUMBER, defaultWebPlayerSkin, readWebPlayerAppearance, type CanonicalProject, type WebLayoutComponentMotion, type WebReadingObject, type WebReadingObjectTarget } from "@world-studio/project-domain";

/** A real native object in a temporary skin; no free layout component is inserted. */
export function readingObjectMotionPreviewProject(project: CanonicalProject, target: WebReadingObjectTarget, object: WebReadingObject, motion: WebLayoutComponentMotion, scope?:import("@world-studio/project-domain").WebChoiceOptionScope): CanonicalProject {
  const appearance = readWebPlayerAppearance(project) ?? DEFAULT_WEB_PLAYER_APPEARANCE;
  const { libraryOnly: _libraryOnly, ...skin } = appearance.skin ?? defaultWebPlayerSkin(appearance.theme, appearance.accent);
  const visible = target === "choicePrompt" ? { prompt: { visible: true } } : target === "choiceNumber" ? { number: { ...(object.number ?? DEFAULT_WEB_READING_NUMBER), display: "show" as const } } : {};
  const {choiceBranchMotions:_branchMotions,choiceOptionMotions:_localMotions,choiceOptionButtonStates:_localStates,...base}=object;
  const value=target === "choice"?{...base,entrance:"none" as const,choiceButtonStateMotion:{...defaultWebChoiceButtonStateMotion(),enabled:!!motion.emphasis,states:motion.emphasis?{idle:{enabled:true,cue:motion.emphasis,replay:"each" as const,retrigger:"restart" as const}}:{}},feedback:Object.fromEntries(Object.entries(motion).filter(([phase])=>!["entrance","emphasis"].includes(phase))),...(scope && motion.entrance?{choiceOptionMotions:[{...scope,phases:{entrance:motion.entrance}}]}:{})}:{...base,...visible,motion};
  return applyWebPlayerAppearance(project, { ...appearance, skin: { ...skin, readingObjects: { ...skin.readingObjects, [target]: value } } });
}
