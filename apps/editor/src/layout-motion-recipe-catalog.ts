import { WEB_LAYOUT_MOTION_PHASE_RECIPES,WEB_LAYOUT_MOTION_RECIPES,type WebLayoutMotionRecipeId,type WebLayoutMotionPhase } from "@world-studio/project-domain";
export const MOTION_RECIPE_PHASE_LABELS={entrance:"进入",emphasis:"停留强调",hover:"悬停聚焦",click:"点击反馈",exit:"退出"} as const;
export function layoutMotionRecipePhase(id:WebLayoutMotionRecipeId):WebLayoutMotionPhase{return Object.hasOwn(WEB_LAYOUT_MOTION_PHASE_RECIPES,id)?WEB_LAYOUT_MOTION_PHASE_RECIPES[id as keyof typeof WEB_LAYOUT_MOTION_PHASE_RECIPES].phase:"emphasis";}
export function layoutMotionRecipeWave(id:WebLayoutMotionRecipeId){const d=WEB_LAYOUT_MOTION_RECIPES[id];return [[0,"from" in d?d.from:0],...d.wave,[100,"to" in d?d.to:0]];}
