import { createContext } from "react";
import type { WebReadingEffectPreset } from "@world-studio/project-domain";
export const ReadingCurveLibraryContext = createContext<{ readonly library: readonly WebReadingEffectPreset[]; readonly onChange?: ((library: readonly WebReadingEffectPreset[]) => void) | undefined } | undefined>(undefined);
