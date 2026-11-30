import { expect, it } from "vitest";
import { portraitVoiceMouthAt } from "./portrait-voice-envelope";

it("samples the current audio segment, ignores silence, and applies sensitivity", () => {
  const envelope = { frames: new Float32Array([0, 0.12, 0.6, 0.004]), peak: 0.6 };
  expect(portraitVoiceMouthAt(envelope, 0, 100)).toBe(false);
  expect(portraitVoiceMouthAt(envelope, 50, 1)).toBe(false);
  expect(portraitVoiceMouthAt(envelope, 50, 95)).toBe(true);
  expect(portraitVoiceMouthAt(envelope, 125, 55)).toBe(true);
  expect(portraitVoiceMouthAt(envelope, 160, 100)).toBe(false);
  expect(portraitVoiceMouthAt(envelope, 200, 100)).toBe(false);
});
