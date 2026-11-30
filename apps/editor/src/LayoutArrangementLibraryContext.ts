import {createContext} from 'react';
import type {WebLayoutArrangementPreset} from '@world-studio/project-domain';
export const LayoutArrangementLibraryContext=createContext<{library:readonly WebLayoutArrangementPreset[];onChange:(rows:readonly WebLayoutArrangementPreset[])=>void}|null>(null);
