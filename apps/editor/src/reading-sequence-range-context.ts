import { createContext } from "react";
export type ReadingSequencePhase = "入场" | "退出";
export type ReadingSequencePickPurpose = "range" | "weights" | "inspect";
export interface ReadingSequenceRangeSelection { readonly from: number; readonly to: number; readonly indices?: readonly number[] | undefined; readonly focus?: number | undefined; }
export interface ReadingSequenceRangeBridge {
  readonly pickingPhase?: ReadingSequencePhase | undefined;
  readonly pickingPurpose?: ReadingSequencePickPurpose | undefined;
  readonly request?: { readonly phase: ReadingSequencePhase; readonly index: number; readonly extend: boolean; readonly serial: number; readonly purpose?: ReadingSequencePickPurpose | undefined } | undefined;
  readonly startPicking: (phase: ReadingSequencePhase, range: ReadingSequenceRangeSelection, purpose?: ReadingSequencePickPurpose, eligible?: readonly number[]) => void;
  readonly updateRange: (phase: ReadingSequencePhase, range: ReadingSequenceRangeSelection, purpose?: ReadingSequencePickPurpose) => void;
  readonly stopPicking: () => void;
}
export const ReadingSequenceRangeContext = createContext<ReadingSequenceRangeBridge | undefined>(undefined);
