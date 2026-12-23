import { afterEach, describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { startBridge } from "../host/bridge.mjs";
import { encodeNativeMessage, NativeFrameDecoder } from "../host/protocol.mjs";
import { resolveTargetTabId } from "../src/core/actions.js";

const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function bridgeWithTabs(tabs: Array<{ id: number; active: boolean; openedByAgent: boolean }>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zen-target-test-"));
  const socketPath = path.join(dir, "bridge.sock");
  const input = new PassThrough();
  const output = new PassThrough();
  const decoder = new NativeFrameDecoder((msg: { id: number }) => {
    input.write(encodeNativeMessage({ id: msg.id, result: { tabs } }));
  });
  output.on("data", (chunk) => decoder.push(chunk));
  const bridge = startBridge({ socketPath, input, output });
  cleanups.push(() => {
    bridge.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await new Promise((r) => setTimeout(r, 40));
  return { socketPath };
}

const user = { id: 1, active: true, openedByAgent: false };
const otherUser = { id: 2, active: false, openedByAgent: false };
const agent = { id: 3, active: false, openedByAgent: true };

describe("default target tab", () => {
  test("prefers the agent's own tab over the one the user is viewing", async () => {
    expect(await resolveTargetTabId(undefined, await bridgeWithTabs([user, otherUser, agent]))).toBe(3);
  });

  test("falls back to the active tab when the agent opened none", async () => {
    expect(await resolveTargetTabId(undefined, await bridgeWithTabs([user, otherUser]))).toBe(1);
  });

  test("asks for a tabId instead of picking the user's tab among several agent tabs", async () => {
    const ctx = await bridgeWithTabs([user, agent, { ...agent, id: 4 }]);
    expect(resolveTargetTabId(undefined, ctx)).rejects.toThrow("Pass tabId explicitly");
  });
});
