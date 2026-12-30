import { afterEach, expect, it, vi } from "vitest";
import { createProjectTemplate, createVariableEntity, readItemArchiveHistory, type CanonicalProject } from "@world-studio/project-domain";
import { createPlayerCore, startPlayerCore } from "@world-studio/player-core";
import { executeForegroundSessionWorkerTask, foregroundSessionWorkerTask, type ForegroundSessionTask } from "./foreground-session-task";
import { runForegroundSessionTask, ForegroundSessionError } from "./foreground-session-client";
import { encodeForegroundSessionInput, decodeForegroundSessionInput } from "./session-input-transport";
import { encodeHistoryResult, decodeHistoryResult } from "./history-result-transport";
vi.mock("virtual:world-recovery-worker", () => ({ default: "self.onmessage=()=>{}" }));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function task(configure?: (project: CanonicalProject) => CanonicalProject): Extract<ForegroundSessionTask, { kind: "layout-variables" }> {
  const base = createProjectTemplate("动作后台", "layout-variable-worker"), id = base.manifest.entrySceneId, variables = [{ id: "score", name: "好感度", type: "number", scope: "story", defaultValue: 0 }];
  const project = { ...base, variables: { schemaVersion: 1 as const, variables }, scripts: { [id]: { ...base.scripts[id]!, statements: [{ id: "line", kind: "narration", textId: "line_text", text: "停留" }, { id: "end", kind: "end", endingName: "完成" }] } } };
  const configured = configure?.(project) ?? project;
  return { kind: "layout-variables", state: startPlayerCore(createPlayerCore(configured), configured), variables: configured.variables.variables, interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 1 }] } };
}
function worker() {
  const fake = { onmessage: null as ((event: MessageEvent) => void) | null, onerror: null, onmessageerror: null, postMessage: vi.fn(), terminate: vi.fn() };
  vi.stubGlobal("Worker", function () { return fake; }); vi.stubGlobal("URL", { createObjectURL: () => "blob:layout-worker", revokeObjectURL: vi.fn() });
  return { fake, reply: (result: unknown) => fake.onmessage?.({ data: { id: fake.postMessage.mock.calls[0]![0].id, result } } as MessageEvent) };
}
it("executes the public Core boundary in the worker and retains request and result transport", async () => {
  const request = task(), test = worker(), pending = runForegroundSessionTask(request, new AbortController().signal), sent = test.fake.postMessage.mock.calls[0]![0].task;
  const reply = executeForegroundSessionWorkerTask(decodeForegroundSessionInput(sent)); test.reply(encodeHistoryResult(reply)); const received = await pending; expect(received.kind).toBe("layout-variables"); if (received.kind !== "layout-variables" || !received.result.ok) throw Error("reply"); expect(received.result.patch.runtimeState!.variables.score).toBe(1); expect(received.result.patch.currentEvent).toEqual(request.state.currentEvent); expect(decodeForegroundSessionInput(encodeForegroundSessionInput(foregroundSessionWorkerTask(request)))).toEqual(foregroundSessionWorkerTask(request));
});
it("rejects a mismatched worker result and cancels pending work without a successful update", async () => {
  const request = task(), test = worker(), pending = runForegroundSessionTask(request, new AbortController().signal), reply = executeForegroundSessionWorkerTask(foregroundSessionWorkerTask(request)); if (reply.kind !== "layout-variables" || !reply.result.ok) throw Error("fixture"); test.reply({ ...reply, result: { ...reply.result, sourceHash: "0".repeat(64) } }); await expect(pending).rejects.toBeInstanceOf(ForegroundSessionError);
  const again = worker(), controller = new AbortController(), cancelled = runForegroundSessionTask(request, controller.signal); controller.abort(); await expect(cancelled).rejects.toMatchObject({ name: "AbortError" }); expect(again.fake.terminate).toHaveBeenCalledOnce(); expect(request.state.runtimeState!.variables.score).toBe(0);
});
it("accepts an inventory update with the matching item journal produced by the runtime", async () => {
  const request = task(project => ({ ...project, variables: {
    ...project.variables,
    variables: [
      createVariableEntity("score", "校准片库存", "number", 1, "story"),
      createVariableEntity("item_journal_chip", "道具档案", "string", "", "story"),
      createVariableEntity("inspection_complete", "已完成检查", "boolean", false, "story"),
    ],
    preservedFields: {
      sharedInventory: { version: 1, menu: true, sources: [], book: { archiveMode: "released", archiveHistory: "changes" },
        items: [{ id: "chip", stock: "score", name: "校准片", detail: "", image: "", limit: 1, archiveHistoryId: "item_journal_chip" }] },
    },
  } }));
  const update = { ...request, interaction: { then: "none" as const, operations: [
    { variableId: "inspection_complete", operation: "set" as const, value: true },
    { variableId: "score", operation: "set" as const, value: 0 },
  ] } };
  const test = worker();
  const pending = runForegroundSessionTask(update, new AbortController().signal);
  test.reply(encodeHistoryResult(executeForegroundSessionWorkerTask(foregroundSessionWorkerTask(update))));
  const response = await pending;
  if (response.kind !== "layout-variables" || !response.result.ok) throw Error("update rejected");
  const values = response.result.patch.runtimeState!.variables;
  expect(values).toMatchObject({ score: 0, inspection_complete: true });
  expect(readItemArchiveHistory(values.item_journal_chip)).toMatchObject([{ kind: "removed", quantity: 1 }]);
});
it("retains variable actions and summary through both compact history transports", () => {
  const request = task(), input = foregroundSessionWorkerTask(request), reply = executeForegroundSessionWorkerTask(input);
  if (input.kind !== "layout-variables") throw Error("input");
  if (reply.kind !== "layout-variables" || !reply.result.ok) throw Error("fixture");
  // Codec shape only. Public Core history validation is covered by the real worker test above.
  const history = input.state.historySession!, longInput = { ...input, state: { ...input.state, historySession: { ...history, entries: Array(480).fill(history.entries[0]) } } };
  const sent = encodeForegroundSessionInput(longInput); if (sent.kind !== "layout-variables") throw Error("sent"); expect("encoding" in sent.state).toBe(true); expect(decodeForegroundSessionInput(structuredClone(sent))).toEqual(longInput);
  const result = reply.result, patch = result.patch, historySession = patch.historySession!, longReply = { ...reply, result: { ...result, patch: { ...patch, historySession: { ...historySession, entries: Array(480).fill(historySession.entries[0]) } } } };
  const received = encodeHistoryResult(longReply); expect("encoding" in received).toBe(true); expect(decodeHistoryResult(structuredClone(received))).toEqual(longReply);
});
