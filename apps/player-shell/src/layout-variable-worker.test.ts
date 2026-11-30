import { afterEach, expect, it, vi } from "vitest";
import { createProjectTemplate } from "@world-studio/project-domain";
import { createPlayerCore, startPlayerCore } from "@world-studio/player-core";
import { executeForegroundSessionWorkerTask, foregroundSessionWorkerTask, type ForegroundSessionTask } from "./foreground-session-task";
import { runForegroundSessionTask, ForegroundSessionError } from "./foreground-session-client";
import { encodeForegroundSessionInput, decodeForegroundSessionInput } from "./session-input-transport";
import { encodeHistoryResult, decodeHistoryResult } from "./history-result-transport";
vi.mock("virtual:world-recovery-worker", () => ({ default: "self.onmessage=()=>{}" }));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function task(): Extract<ForegroundSessionTask, { kind: "layout-variables" }> {
  const base = createProjectTemplate("动作后台", "layout-variable-worker"), id = base.manifest.entrySceneId, variables = [{ id: "score", name: "好感度", type: "number", scope: "story", defaultValue: 0 }];
  const project = { ...base, variables: { schemaVersion: 1 as const, variables }, scripts: { [id]: { ...base.scripts[id]!, statements: [{ id: "line", kind: "narration", textId: "line_text", text: "停留" }, { id: "end", kind: "end", endingName: "完成" }] } } };
  return { kind: "layout-variables", state: startPlayerCore(createPlayerCore(project), project), variables, interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 1 }] } };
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
