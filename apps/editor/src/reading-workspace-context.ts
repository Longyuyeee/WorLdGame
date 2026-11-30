import { createContext } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { AssetLibraryReader } from "./asset-library-card";
export const ReadingWorkspaceContext = createContext<{ project: CanonicalProject | null; reader: AssetLibraryReader | null }>({ project: null, reader: null });
