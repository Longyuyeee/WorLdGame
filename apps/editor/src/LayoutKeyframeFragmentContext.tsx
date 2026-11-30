import { createContext } from "react";
import type { WebLayoutKeyframeFragment } from "@world-studio/project-domain";
export const LayoutKeyframeFragmentContext=createContext<{library:readonly WebLayoutKeyframeFragment[];onChange:(library:readonly WebLayoutKeyframeFragment[])=>void}|null>(null);
