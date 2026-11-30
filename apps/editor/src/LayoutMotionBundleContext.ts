import { createContext } from "react";
import type { WebLayoutMotionBundle, WebLayoutComponentTemplate } from "@world-studio/project-domain";
export const LayoutMotionBundleContext = createContext<{ readonly library: readonly WebLayoutMotionBundle[]; readonly templates?: readonly WebLayoutComponentTemplate[]; readonly onChange?: ((rows: readonly WebLayoutMotionBundle[]) => void) | undefined } | undefined>(undefined);
