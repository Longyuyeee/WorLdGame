import type { EntityId } from "@world-studio/story-core";
import { storyMotionError, backgroundEffectError, stageEffectError } from "@world-studio/story-core";
import {
  CAMERA_GEOMETRY_PARAMETERS,
  DIRECTIVE_PARAMETERS,
  MAX_CAMERA_OFFSET,
  MAX_CAMERA_ROTATION,
  MAX_CAMERA_ZOOM,
  MIN_CAMERA_OFFSET,
  MIN_CAMERA_ROTATION,
  MIN_CAMERA_ZOOM,
  STAGE_MOVE_GEOMETRY_PARAMETERS,
  validateStageBezierMotionParameters,
  directiveActionParameters,
  MAX_STAGE_Z,
  MIN_STAGE_Z,
  SAFE_STAGE_SLOT,
  isStageEasing,
  isStageTransition,
  isDialogueTemplate,
  directiveActionRequiresAsset,
  resolveDirectiveAction
} from "./directive-schema";
import { semanticSnapshot } from "./formatter";
import type { DialogueNode, DirectiveNode, StoryDocument, StorySyntaxNode } from "./model";
import { parseStory } from "./parser";

export type StructuralPatchErrorCode =
  | "STRUCTURAL_SOURCE_ERROR"
  | "STRUCTURAL_SOURCE_MISMATCH"
  | "STRUCTURAL_ANCHOR_NOT_FOUND"
  | "STRUCTURAL_TARGET_NOT_FOUND"
  | "STRUCTURAL_TARGET_NOT_DIALOGUE"
  | "STRUCTURAL_TARGET_NOT_DIRECTIVE"
  | "STRUCTURAL_DUPLICATE_ID"
  | "STRUCTURAL_INVALID_IDENTIFIER"
  | "STRUCTURAL_TEXT_UNREPRESENTABLE"
  | "STRUCTURAL_INVALID_DIRECTIVE"
  | "STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED"
  | "STRUCTURAL_SELF_MOVE";

export interface StructuralPatchError {
  readonly code: StructuralPatchErrorCode;
  readonly message: string;
}

export interface InsertDialogueRequest {
  readonly afterId: EntityId;
  readonly statementId: EntityId;
  readonly textId: EntityId;
  readonly speakerId: EntityId;
  readonly text: string;
}

export interface InsertDirectiveRequest {
  readonly afterId: EntityId;
  readonly statementId: EntityId;
  readonly command: DirectiveNode["command"];
  readonly parameters: Readonly<Record<string, string>>;
}

export interface DuplicateDirectiveRequest {
  readonly statementId: EntityId;
  readonly newStatementId: EntityId;
}

export interface DialogueTombstone {
  readonly kind: "dialogue";
  readonly statementId: EntityId;
  readonly textId: EntityId;
  readonly speakerId: EntityId;
  readonly text: string;
  readonly rawLine: string;
  readonly formerLine: number;
}

export interface DirectiveTombstone {
  readonly kind: "directive";
  readonly statementId: EntityId;
  readonly command: DirectiveNode["command"];
  readonly argumentsRaw: string;
  readonly rawLine: string;
  readonly formerLine: number;
}

export type StructuralTombstone = DialogueTombstone | DirectiveTombstone;

export type StructuralPatchResult =
  | {
      readonly ok: true;
      readonly changed: boolean;
      readonly source: string;
      readonly storyDocument: StoryDocument;
      readonly affectedStatementIds: readonly EntityId[];
      readonly tombstones: readonly StructuralTombstone[];
    }
  | { readonly ok: false; readonly error: StructuralPatchError };

interface SplitSource {
  readonly contents: string[];
  readonly separators: string[];
}

const identifier = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

function fail(code: StructuralPatchErrorCode, message: string): StructuralPatchResult {
  return { ok: false, error: { code, message } };
}

function splitSource(source: string): SplitSource {
  const parts = source.split(/(\r\n|\r|\n)/);
  const contents: string[] = [];
  const separators: string[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const value = parts[index] ?? "";
    if (index % 2 === 0) {
      contents.push(value);
    } else {
      separators.push(value);
    }
  }
  return { contents, separators };
}

function joinSource(lines: SplitSource): string {
  let result = "";
  for (let index = 0; index < lines.contents.length; index += 1) {
    result += lines.contents[index] ?? "";
    result += lines.separators[index] ?? "";
  }
  return result;
}

function stableId(node: StorySyntaxNode): EntityId | undefined {
  switch (node.kind) {
    case "scene":
    case "directive":
    case "choice":
    case "choice-option":
    case "checkpoint":
    case "end":
    case "label":
    case "set":
    case "jump":
    case "call":
    case "return":
    case "condition":
    case "wait":
      return node.id;
    case "dialogue":
    case "narration":
      return node.statementId;
    case "blank":
    case "comment":
    case "opaque":
      return undefined;
  }
}

function prepare(
  source: string,
  storyDocument: StoryDocument
): { readonly lines: SplitSource; readonly parsedDocument: StoryDocument } | StructuralPatchResult {
  if (storyDocument.diagnostics.some((item) => item.severity === "error")) {
    return fail("STRUCTURAL_SOURCE_ERROR", "Cannot patch a document with parser errors");
  }
  const currentDocument = parseStory(source);
  if (currentDocument.diagnostics.some((item) => item.severity === "error")) {
    return fail("STRUCTURAL_SOURCE_ERROR", "Current source contains parser errors");
  }
  if (
    JSON.stringify(semanticSnapshot(currentDocument)) !==
    JSON.stringify(semanticSnapshot(storyDocument))
  ) {
    return fail(
      "STRUCTURAL_SOURCE_MISMATCH",
      "Source changed after the supplied document was parsed"
    );
  }
  return { lines: splitSource(source), parsedDocument: currentDocument };
}

function lineIndex(node: StorySyntaxNode, lines: SplitSource): number | undefined {
  const index = node.range.start.line - 1;
  return index >= 0 && index < lines.contents.length ? index : undefined;
}

function isComment(line: string | undefined): boolean {
  const trimmed = line?.trim() ?? "";
  return trimmed.startsWith("#") || trimmed.startsWith("//");
}

function hasAdjacentComment(lines: SplitSource, index: number): boolean {
  return isComment(lines.contents[index - 1]) || isComment(lines.contents[index + 1]);
}

function preferredSeparator(lines: SplitSource, afterIndex: number): string {
  return lines.separators[afterIndex] ?? lines.separators[afterIndex - 1] ?? "\n";
}

function verify(
  source: string,
  affectedStatementIds: readonly EntityId[],
  tombstones: readonly StructuralTombstone[]
): StructuralPatchResult {
  const storyDocument = parseStory(source);
  if (storyDocument.diagnostics.some((item) => item.severity === "error")) {
    return fail("STRUCTURAL_SOURCE_ERROR", "Structural patch produced an invalid document");
  }
  return {
    ok: true,
    changed: true,
    source,
    storyDocument,
    affectedStatementIds,
    tombstones
  };
}

function validateText(text: string): boolean {
  return (
    text === text.trim() &&
    !text.includes("\n") &&
    !text.includes("\r") &&
    !/(?:^|\s)@[A-Za-z_][A-Za-z0-9_.-]*\s*\(/.test(text)
  );
}

const audioBuses = new Set(["voice", "bgm", "sfx", "ambient"]);
const directiveValue = /^[^\s@()=]+$/;

function validateDirectiveRequest(request: InsertDirectiveRequest): string | undefined {
  const allowed = new Set(DIRECTIVE_PARAMETERS[request.command]);
  for (const [key, value] of Object.entries(request.parameters)) {
    if (!allowed.has(key) || !directiveValue.test(value)) return `Invalid @${request.command} parameter: ${key}`;
  }
  const action = resolveDirectiveAction(request.command, request.parameters.action);
  if (action === undefined) return `Invalid @${request.command} action`;
  if(request.command==="camera"&&action==="effect"){const error=stageEffectError(request.parameters);if(error)return error;}
  const motionError = storyMotionError(request.command, action, request.parameters);
  if (motionError) return motionError;
  if (request.command === "background") { const error = backgroundEffectError(request.parameters); if (error) return error; }
  if (request.command !== "background" && request.parameters.transition !== undefined && !isStageTransition(request.parameters.transition)) {
    return "transition must be fade, dissolve, or slide";
  }
  const requiresAsset = directiveActionRequiresAsset(request.command, action);
  if (requiresAsset && request.parameters.asset === undefined) {
    return `@${request.command} action=${action} requires asset`;
  }
  const actionKeys = new Set(directiveActionParameters(request.command, action));
  if (Object.keys(request.parameters).some((key) => !actionKeys.has(key))) {
    return `@${request.command} action=${action} contains parameters that are not valid for this action`;
  }
  if (request.command === "textbox" && action === "set" && !isDialogueTemplate(request.parameters.template)) {
    return "@textbox action=set requires template=adv|nvl|bubble";
  }
  if (request.command === "show" && action === "move" &&
      !STAGE_MOVE_GEOMETRY_PARAMETERS.some((key) => request.parameters[key] !== undefined)) {
    return "@show action=move requires at least one Stage geometry parameter";
  }
  if (request.command === "show") {
    const slot = request.parameters.slot ?? "primary";
    if (!SAFE_STAGE_SLOT.test(slot)) return "@show requires a stable slot";
    const z = request.parameters.z;
    if (z !== undefined && (!/^-?\d+$/.test(z) || Number(z) < MIN_STAGE_Z || Number(z) > MAX_STAGE_Z)) {
      return `@show z must be an integer from ${MIN_STAGE_Z} to ${MAX_STAGE_Z}`;
    }
    if (action === "move" && request.parameters.easing !== undefined && !isStageEasing(request.parameters.easing)) {
      return "@show action=move requires a frozen Stage easing";
    }
    if (action === "move") {
      const bezierError = validateStageBezierMotionParameters(request.parameters);
      if (bezierError !== undefined) return `@show action=move ${bezierError}`;
    }
  }
  if (request.command === "camera" && action === "move") {
    if (!CAMERA_GEOMETRY_PARAMETERS.some((key) => request.parameters[key] !== undefined)) {
      return "@camera action=move requires at least one camera geometry parameter";
    }
    const cameraBounds = {
      x: [MIN_CAMERA_OFFSET, MAX_CAMERA_OFFSET], y: [MIN_CAMERA_OFFSET, MAX_CAMERA_OFFSET],
      zoom: [MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM], rotation: [MIN_CAMERA_ROTATION, MAX_CAMERA_ROTATION]
    } as const;
    for (const [key, [minimum, maximum]] of Object.entries(cameraBounds)) {
      const value = request.parameters[key];
      if (value !== undefined && (!/^-?\d+(?:\.\d+)?$/.test(value) || Number(value) < minimum || Number(value) > maximum)) {
        return `@camera ${key} must be a number from ${minimum} to ${maximum}`;
      }
    }
    if (request.parameters.easing !== undefined && !isStageEasing(request.parameters.easing)) {
      return "@camera action=move requires a frozen Stage easing";
    }
  }
  if (request.command === "audio" && !audioBuses.has(request.parameters.bus ?? "")) {
    return "@audio requires a valid bus";
  }
  if (request.parameters.loop !== undefined && request.parameters.loop !== "true" && request.parameters.loop !== "false") {
    return "loop must be true or false";
  }
  const duration = request.parameters.duration ?? request.parameters.fade;
  if (duration !== undefined && !/^\d+(?:\.\d+)?(?:ms|s)$/.test(duration)) return "duration/fade requires ms or s";
  const volume = request.parameters.volume;
  if (volume !== undefined && (!/^\d+(?:\.\d+)?$/.test(volume) || Number(volume) < 0 || Number(volume) > 1)) {
    return "volume must be between 0 and 1";
  }
  return undefined;
}

export function insertDirectiveAfter(
  source: string,
  storyDocument: StoryDocument,
  request: InsertDirectiveRequest
): StructuralPatchResult {
  const prepared = prepare(source, storyDocument);
  if ("ok" in prepared) return prepared;
  if (!identifier.test(request.statementId)) {
    return fail("STRUCTURAL_INVALID_IDENTIFIER", "Inserted directive requires a valid statement ID");
  }
  const requestError = validateDirectiveRequest(request);
  if (requestError !== undefined) return fail("STRUCTURAL_INVALID_DIRECTIVE", requestError);
  const allIds = new Set<EntityId>();
  for (const node of prepared.parsedDocument.nodes) {
    const id = stableId(node);
    if (id !== undefined) allIds.add(id);
    if ((node.kind === "dialogue" || node.kind === "narration") && node.textId !== undefined) allIds.add(node.textId);
  }
  if (allIds.has(request.statementId)) return fail("STRUCTURAL_DUPLICATE_ID", "Inserted directive ID must be globally unique");
  const anchorNodeIndex = prepared.parsedDocument.nodes.findIndex((node) => stableId(node) === request.afterId);
  if (anchorNodeIndex < 0) return fail("STRUCTURAL_ANCHOR_NOT_FOUND", `Insertion anchor was not found: ${request.afterId}`);
  const anchor = prepared.parsedDocument.nodes[anchorNodeIndex]!;
  if (anchor.kind === "choice-option") {
    return fail("STRUCTURAL_ANCHOR_NOT_FOUND", "Directive insertion anchor must reference a scene or projected statement");
  }
  let sourceAnchor: StorySyntaxNode = anchor;
  if (anchor.kind === "choice") {
    for (const candidate of prepared.parsedDocument.nodes.slice(anchorNodeIndex + 1)) {
      if (candidate.kind === "blank") continue;
      if (candidate.kind !== "choice-option") break;
      sourceAnchor = candidate;
    }
  }
  const anchorLine = lineIndex(sourceAnchor, prepared.lines);
  if (anchorLine === undefined) return fail("STRUCTURAL_SOURCE_MISMATCH", "Insertion anchor has no source line");
  const insertIndex = anchor.kind === "end" ? anchorLine : anchorLine + 1;
  const adjacentCommentIndex = anchor.kind === "end" ? insertIndex - 1 : insertIndex;
  if (isComment(prepared.lines.contents[adjacentCommentIndex])) {
    return fail("STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED", "Cannot insert across an adjacent comment until ownership rules are frozen");
  }
  const parameters = DIRECTIVE_PARAMETERS[request.command]
    .flatMap((key) => request.parameters[key] === undefined ? [] : [`${key}=${request.parameters[key]}`]);
  const line = `@${request.command}${parameters.length === 0 ? "" : ` ${parameters.join(" ")}`} @id(${request.statementId})`;
  const contents = [...prepared.lines.contents];
  const separators = [...prepared.lines.separators];
  contents.splice(insertIndex, 0, line);
  const separatorIndex = Math.max(0, insertIndex - 1);
  separators.splice(separatorIndex, 0, preferredSeparator(prepared.lines, separatorIndex));
  return verify(joinSource({ contents, separators }), [request.statementId], []);
}

export function duplicateDirective(
  source: string,
  storyDocument: StoryDocument,
  request: DuplicateDirectiveRequest
): StructuralPatchResult {
  const prepared = prepare(source, storyDocument);
  if ("ok" in prepared) return prepared;
  if (!identifier.test(request.newStatementId)) {
    return fail("STRUCTURAL_INVALID_IDENTIFIER", "Duplicated directive requires a valid new statement ID");
  }
  const target = prepared.parsedDocument.nodes.find(
    (node): node is DirectiveNode => node.kind === "directive" && node.id === request.statementId
  );
  if (target === undefined) {
    const exists = prepared.parsedDocument.nodes.some((node) => stableId(node) === request.statementId);
    return fail(exists ? "STRUCTURAL_TARGET_NOT_DIRECTIVE" : "STRUCTURAL_TARGET_NOT_FOUND", `Duplicate target is not an editable directive: ${request.statementId}`);
  }
  const allIds = new Set<EntityId>();
  for (const node of prepared.parsedDocument.nodes) {
    const id = stableId(node);
    if (id !== undefined) allIds.add(id);
    if ((node.kind === "dialogue" || node.kind === "narration") && node.textId !== undefined) allIds.add(node.textId);
  }
  if (allIds.has(request.newStatementId)) {
    return fail("STRUCTURAL_DUPLICATE_ID", "Duplicated directive ID must be globally unique");
  }
  const targetIndex = lineIndex(target, prepared.lines);
  if (targetIndex === undefined) return fail("STRUCTURAL_SOURCE_MISMATCH", "Duplicate target has no source line");
  if (hasAdjacentComment(prepared.lines, targetIndex)) {
    return fail("STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED", "Cannot duplicate a directive with an adjacent comment");
  }
  const rawLine = prepared.lines.contents[targetIndex] ?? "";
  const idToken = `@id(${request.statementId})`;
  if (rawLine.split(idToken).length !== 2) {
    return fail("STRUCTURAL_SOURCE_MISMATCH", "Directive stable metadata is missing or ambiguous");
  }
  const duplicateLine = rawLine.replace(idToken, `@id(${request.newStatementId})`);
  const contents = [...prepared.lines.contents];
  const separators = [...prepared.lines.separators];
  contents.splice(targetIndex + 1, 0, duplicateLine);
  separators.splice(targetIndex, 0, preferredSeparator(prepared.lines, targetIndex));
  return verify(joinSource({ contents, separators }), [request.newStatementId], []);
}

function findDirective(storyDocument: StoryDocument, statementId: EntityId): DirectiveNode | undefined {
  return storyDocument.nodes.find((node): node is DirectiveNode => node.kind === "directive" && node.id === statementId);
}

export function deleteDirective(source: string, storyDocument: StoryDocument, statementId: EntityId): StructuralPatchResult {
  const prepared = prepare(source, storyDocument);
  if ("ok" in prepared) return prepared;
  const target = findDirective(prepared.parsedDocument, statementId);
  if (target === undefined) {
    const exists = prepared.parsedDocument.nodes.some((node) => stableId(node) === statementId);
    return fail(exists ? "STRUCTURAL_TARGET_NOT_DIRECTIVE" : "STRUCTURAL_TARGET_NOT_FOUND", `Delete target is not an editable directive: ${statementId}`);
  }
  const targetIndex = lineIndex(target, prepared.lines);
  if (targetIndex === undefined) return fail("STRUCTURAL_SOURCE_MISMATCH", "Delete target has no source line");
  if (hasAdjacentComment(prepared.lines, targetIndex)) return fail("STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED", "Cannot delete a directive with an adjacent comment");
  const tombstone: DirectiveTombstone = {
    kind: "directive",
    statementId,
    command: target.command,
    argumentsRaw: target.argumentsRaw,
    rawLine: prepared.lines.contents[targetIndex] ?? "",
    formerLine: target.range.start.line
  };
  const contents = [...prepared.lines.contents];
  const separators = [...prepared.lines.separators];
  contents.splice(targetIndex, 1);
  if (targetIndex < separators.length) separators.splice(targetIndex, 1);
  else if (targetIndex > 0) separators.splice(targetIndex - 1, 1);
  return verify(joinSource({ contents, separators }), [statementId], [tombstone]);
}

function directiveMoveInsertionLine(
  storyDocument: StoryDocument,
  lines: SplitSource,
  afterId: EntityId
): { readonly index: number } | StructuralPatchResult {
  const anchorNodeIndex = storyDocument.nodes.findIndex((node) => stableId(node) === afterId);
  if (anchorNodeIndex < 0) return fail("STRUCTURAL_ANCHOR_NOT_FOUND", `Move anchor was not found: ${afterId}`);
  const anchor = storyDocument.nodes[anchorNodeIndex]!;
  if (anchor.kind === "choice-option") return fail("STRUCTURAL_ANCHOR_NOT_FOUND", "Move anchor must reference a scene or projected statement");
  let sourceAnchor: StorySyntaxNode = anchor;
  if (anchor.kind === "choice") {
    for (const candidate of storyDocument.nodes.slice(anchorNodeIndex + 1)) {
      if (candidate.kind === "blank") continue;
      if (candidate.kind !== "choice-option") break;
      sourceAnchor = candidate;
    }
  }
  const anchorLine = lineIndex(sourceAnchor, lines);
  if (anchorLine === undefined) return fail("STRUCTURAL_SOURCE_MISMATCH", "Move anchor has no source line");
  const index = anchor.kind === "end" ? anchorLine : anchorLine + 1;
  const commentIndex = anchor.kind === "end" ? index - 1 : index;
  if (isComment(lines.contents[commentIndex])) return fail("STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED", "Cannot move across unresolved adjacent comment ownership");
  return { index };
}

export function moveDirectiveAfter(
  source: string,
  storyDocument: StoryDocument,
  statementId: EntityId,
  afterId: EntityId
): StructuralPatchResult {
  const prepared = prepare(source, storyDocument);
  if ("ok" in prepared) return prepared;
  if (statementId === afterId) return fail("STRUCTURAL_SELF_MOVE", "A directive cannot move after itself");
  const target = findDirective(prepared.parsedDocument, statementId);
  if (target === undefined) {
    const exists = prepared.parsedDocument.nodes.some((node) => stableId(node) === statementId);
    return fail(exists ? "STRUCTURAL_TARGET_NOT_DIRECTIVE" : "STRUCTURAL_TARGET_NOT_FOUND", `Move target is not an editable directive: ${statementId}`);
  }
  const targetIndex = lineIndex(target, prepared.lines);
  if (targetIndex === undefined) return fail("STRUCTURAL_SOURCE_MISMATCH", "Move target has no source line");
  if (hasAdjacentComment(prepared.lines, targetIndex)) return fail("STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED", "Cannot move a directive with an adjacent comment");
  const insertion = directiveMoveInsertionLine(prepared.parsedDocument, prepared.lines, afterId);
  if ("ok" in insertion) return insertion;
  let insertIndex = insertion.index;
  if (targetIndex < insertIndex) insertIndex -= 1;
  if (insertIndex === targetIndex) return { ok: true, changed: false, source, storyDocument: prepared.parsedDocument, affectedStatementIds: [], tombstones: [] };
  const contents = [...prepared.lines.contents];
  const moved = contents.splice(targetIndex, 1)[0];
  if (moved === undefined) return fail("STRUCTURAL_SOURCE_MISMATCH", "Move target line disappeared");
  contents.splice(insertIndex, 0, moved);
  return verify(joinSource({ contents, separators: [...prepared.lines.separators] }), [statementId], []);
}

export function insertDialogueAfter(
  source: string,
  storyDocument: StoryDocument,
  request: InsertDialogueRequest
): StructuralPatchResult {
  const prepared = prepare(source, storyDocument);
  if ("ok" in prepared) {
    return prepared;
  }
  if (
    !identifier.test(request.statementId) ||
    !identifier.test(request.textId) ||
    !identifier.test(request.speakerId)
  ) {
    return fail(
      "STRUCTURAL_INVALID_IDENTIFIER",
      "Inserted dialogue requires valid speaker, statement and text IDs"
    );
  }
  if (!validateText(request.text)) {
    return fail(
      "STRUCTURAL_TEXT_UNREPRESENTABLE",
      "Inserted dialogue text is not losslessly representable by the line grammar"
    );
  }
  const allIds = new Set<EntityId>();
  for (const node of prepared.parsedDocument.nodes) {
    const id = stableId(node);
    if (id !== undefined) {
      allIds.add(id);
    }
    if ((node.kind === "dialogue" || node.kind === "narration") && node.textId !== undefined) {
      allIds.add(node.textId);
    }
  }
  if (allIds.has(request.statementId) || allIds.has(request.textId)) {
    return fail("STRUCTURAL_DUPLICATE_ID", "Inserted dialogue IDs must be globally unique");
  }
  const anchor = prepared.parsedDocument.nodes.find((node) => stableId(node) === request.afterId);
  if (anchor === undefined) {
    return fail(
      "STRUCTURAL_ANCHOR_NOT_FOUND",
      `Insertion anchor was not found: ${request.afterId}`
    );
  }
  const anchorIndex = lineIndex(anchor, prepared.lines);
  if (anchorIndex === undefined) {
    return fail("STRUCTURAL_SOURCE_MISMATCH", "Insertion anchor has no source line");
  }
  if (isComment(prepared.lines.contents[anchorIndex + 1])) {
    return fail(
      "STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED",
      "Cannot insert across an adjacent comment until ownership rules are frozen"
    );
  }
  const line = `${request.speakerId}: ${request.text} @sid(${request.statementId}) @id(${request.textId})`;
  const contents = [...prepared.lines.contents];
  const separators = [...prepared.lines.separators];
  contents.splice(anchorIndex + 1, 0, line);
  separators.splice(anchorIndex, 0, preferredSeparator(prepared.lines, anchorIndex));
  return verify(joinSource({ contents, separators }), [request.statementId], []);
}

function findDialogue(
  storyDocument: StoryDocument,
  statementId: EntityId
): DialogueNode | undefined {
  return storyDocument.nodes.find(
    (node): node is DialogueNode =>
      node.kind === "dialogue" && node.statementId === statementId
  );
}

export function deleteDialogue(
  source: string,
  storyDocument: StoryDocument,
  statementId: EntityId
): StructuralPatchResult {
  const prepared = prepare(source, storyDocument);
  if ("ok" in prepared) {
    return prepared;
  }
  const target = findDialogue(prepared.parsedDocument, statementId);
  if (target === undefined) {
    const exists = prepared.parsedDocument.nodes.some((node) => stableId(node) === statementId);
    return fail(
      exists ? "STRUCTURAL_TARGET_NOT_DIALOGUE" : "STRUCTURAL_TARGET_NOT_FOUND",
      `Delete target is not an editable dialogue: ${statementId}`
    );
  }
  const targetIndex = lineIndex(target, prepared.lines);
  if (targetIndex === undefined) {
    return fail("STRUCTURAL_SOURCE_MISMATCH", "Delete target has no source line");
  }
  if (hasAdjacentComment(prepared.lines, targetIndex)) {
    return fail(
      "STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED",
      "Cannot delete a dialogue with an adjacent comment"
    );
  }
  if (target.textId === undefined) {
    return fail("STRUCTURAL_SOURCE_ERROR", "Deleted dialogue requires a textId tombstone");
  }
  const tombstone: DialogueTombstone = {
    kind: "dialogue",
    statementId,
    textId: target.textId,
    speakerId: target.speakerId,
    text: target.textRaw,
    rawLine: prepared.lines.contents[targetIndex] ?? "",
    formerLine: target.range.start.line
  };
  const contents = [...prepared.lines.contents];
  const separators = [...prepared.lines.separators];
  contents.splice(targetIndex, 1);
  if (targetIndex < separators.length) {
    separators.splice(targetIndex, 1);
  } else if (targetIndex > 0) {
    separators.splice(targetIndex - 1, 1);
  }
  return verify(joinSource({ contents, separators }), [statementId], [tombstone]);
}

export function moveDialogueAfter(
  source: string,
  storyDocument: StoryDocument,
  statementId: EntityId,
  afterId: EntityId
): StructuralPatchResult {
  const prepared = prepare(source, storyDocument);
  if ("ok" in prepared) {
    return prepared;
  }
  if (statementId === afterId) {
    return fail("STRUCTURAL_SELF_MOVE", "A dialogue cannot move after itself");
  }
  const target = findDialogue(prepared.parsedDocument, statementId);
  if (target === undefined) {
    const exists = prepared.parsedDocument.nodes.some((node) => stableId(node) === statementId);
    return fail(
      exists ? "STRUCTURAL_TARGET_NOT_DIALOGUE" : "STRUCTURAL_TARGET_NOT_FOUND",
      `Move target is not an editable dialogue: ${statementId}`
    );
  }
  const anchor = prepared.parsedDocument.nodes.find((node) => stableId(node) === afterId);
  if (anchor === undefined) {
    return fail("STRUCTURAL_ANCHOR_NOT_FOUND", `Move anchor was not found: ${afterId}`);
  }
  const targetIndex = lineIndex(target, prepared.lines);
  const anchorIndex = lineIndex(anchor, prepared.lines);
  if (targetIndex === undefined || anchorIndex === undefined) {
    return fail("STRUCTURAL_SOURCE_MISMATCH", "Move target or anchor has no source line");
  }
  if (
    hasAdjacentComment(prepared.lines, targetIndex) ||
    isComment(prepared.lines.contents[anchorIndex + 1])
  ) {
    return fail(
      "STRUCTURAL_COMMENT_OWNERSHIP_UNRESOLVED",
      "Cannot move across unresolved adjacent comment ownership"
    );
  }
  const targetNodeIndex = prepared.parsedDocument.nodes.indexOf(target);
  const anchorNodeIndex = prepared.parsedDocument.nodes.indexOf(anchor);
  const alreadyFollows =
    targetNodeIndex > anchorNodeIndex &&
    prepared.parsedDocument.nodes
      .slice(anchorNodeIndex + 1, targetNodeIndex)
      .every((node) => node.kind === "blank");
  if (alreadyFollows) {
    return {
      ok: true,
      changed: false,
      source,
      storyDocument: prepared.parsedDocument,
      affectedStatementIds: [],
      tombstones: []
    };
  }
  const contents = [...prepared.lines.contents];
  const moved = contents.splice(targetIndex, 1)[0];
  if (moved === undefined) {
    return fail("STRUCTURAL_SOURCE_MISMATCH", "Move target line disappeared");
  }
  const adjustedAnchor = targetIndex < anchorIndex ? anchorIndex - 1 : anchorIndex;
  contents.splice(adjustedAnchor + 1, 0, moved);
  return verify(joinSource({ contents, separators: [...prepared.lines.separators] }), [statementId], []);
}
