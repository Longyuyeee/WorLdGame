import type { BranchInvestigation, BranchInvestigationCommand, InvestigationCondition } from "./branch-investigation";
import type { JsonObject, JsonValue } from "./types";

// Targets, not button text or array indices, identify existing actions. First layer is on top.
export type FieldTarget = `point:${string}` | BranchInvestigationCommand;
export interface FieldLayer extends JsonObject {
  readonly target: FieldTarget;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly face: "pin" | "tag" | "panel" | "line";
  readonly color: string;
  readonly caption?: string;
  readonly visibility: "always" | "available" | "list" | "if" | "unless";
  readonly when?: InvestigationCondition;
}

export interface FieldLayout extends JsonObject {
  readonly mode: "scene" | "list";
  readonly layers: readonly FieldLayer[];
}

export function fitFieldLayer(row: FieldLayer): FieldLayer {
  const clamp = (n:number,min:number,max:number) => Math.max(min, Math.min(max, Math.round(n * 10) / 10));
  const width = clamp(row.width, 5, 100);
  const height = clamp(row.height, 6, 90);
  // The lowest tenth belongs to the always available system controls.
  return { ...row, width, height, x:clamp(row.x,width/2,100-width/2), y:clamp(row.y,height/2,90-height/2) };
}

export function defaultFieldLayers(source: BranchInvestigation): FieldLayer[] {
  const layers = Object.entries(source.points).map(([id,p]) => fitFieldLayer({
    target:`point:${id}`, x:p.x, y:p.y, width:p.area?.width ?? 14, height:p.area?.height ?? 10,
    face:"tag", color:"#ffd589", visibility:"always",
  }));
  const commands: BranchInvestigationCommand[] = ["inspect"];
  if (source.routes?.length) commands.push("move");
  if (Object.keys(source.topics ?? {}).length) commands.push("talk");
  if (source.presentOption) commands.push("present");
  if (source.evidenceOption) commands.push("evidence");
  const step = Math.min(16, 60/commands.length);
  commands.forEach((target,i) => layers.push(fitFieldLayer({
    target, x:97-step*(commands.length-i-.5), y:82, width:step-1.5, height:9,
    face:"panel", color:"#ffd589", visibility:"always",
  })));
  return layers;
}

// Adding/removing an option in the branch inspector should not discard unrelated edits.
export function syncFieldLayout(source:BranchInvestigation, layout:FieldLayout): FieldLayout {
  const missing = new Map(defaultFieldLayers(source).map(layer => [layer.target,layer]));
  const retained = layout.layers.filter(layer => missing.delete(layer.target));
  return { mode:layout.mode, layers:[...retained,...missing.values()] };
}

export function visibleFieldLayer(row:FieldLayer, mode:FieldLayout["mode"], available:boolean,
  matches:(condition:InvestigationCondition)=>boolean):boolean {
  if (row.target === "inspect") return true;
  if (mode === "list" && row.target.startsWith("point:")) return false;
  switch (row.visibility) {
    case "list": return false;
    case "available": return available;
    case "if": case "unless": return !!row.when && matches(row.when) === (row.visibility === "if");
    default: return true;
  }
}

export function readFieldLayout(raw:JsonValue | undefined, source:BranchInvestigation,
  flags:ReadonlySet<string>, items:ReadonlySet<string>, strict = false):FieldLayout | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const {mode,layers} = raw as JsonObject;
  if ((mode !== "scene" && mode !== "list") || !Array.isArray(layers)) return;
  const targets = new Set(defaultFieldLayers(source).map(row=>row.target));
  const result: FieldLayer[] = [];
  for (const value of layers) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    const row = value as FieldLayer;
    if (!targets.delete(row.target)) {
      if (strict) return;
      continue;
    }
    if (![row.x,row.y,row.width,row.height].every(Number.isFinite) ||
        !["pin","tag","panel","line"].includes(row.face) ||
        typeof row.color !== "string" || !/^#[0-9a-f]{6}$/i.test(row.color) ||
        row.caption !== undefined && (typeof row.caption !== "string" || row.caption.length>24 || /[\r\n]/.test(row.caption)) ||
        !["always","available","list","if","unless"].includes(row.visibility) ||
        row.target==="inspect" && row.visibility!=="always") return;
    const fit = fitFieldLayer(row);
    if (strict && (fit.width!==row.width || fit.height!==row.height || fit.x!==row.x || fit.y!==row.y)) return;
    if (row.visibility==="if" || row.visibility==="unless") {
      const c = row.when;
      if (!c || typeof c!=="object" || Object.keys(c).length!==1 ||
          !("variableId" in c ? flags.has(c.variableId) : items.has(c.itemId))) {
        if (strict) return;
        const {when:_missing,...rest}=fit;
        result.push({...rest,visibility:"list"});
        continue;
      }
    } else if (row.when !== undefined) return;
    result.push(fit);
  }
  if (strict && targets.size) return;
  return syncFieldLayout(source,{mode,layers:result});
}
