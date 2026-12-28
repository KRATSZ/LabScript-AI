import assert from "node:assert/strict";
import { it } from "node:test";
import { streamChat, type StreamHandlers } from "../web/src/api.ts";

const noop = () => {};
const handlers: StreamHandlers = {
  onThinking: noop, onText: noop, onTool: noop, onSnapshot: noop,
  onChecks: noop, onError: noop, onDone: noop,
};

for (const [name, chunks] of [
  ["CRLF split across chunks, multiline data and explicit done", [
    'event: text\r', '\ndata: {"token":\r\ndata: "你好"}\r\n\r', '\nevent: done\r\ndata: {}\r\n\r\n',
  ]],
  ["LF with a final frame at EOF and no done event", ['event: text\ndata: {"token":"你好"}']],
] as const) {
  it(name, async (t) => {
    const stream = new ReadableStream({
      start(controller) {
        for (const part of chunks) controller.enqueue(new TextEncoder().encode(part));
        controller.close();
      },
    });
    t.mock.method(globalThis, "fetch", async () => new Response(stream));
    const events: string[] = [];
    await streamChat("id", "", {
      ...handlers, onText: (text) => events.push(text), onDone: () => events.push("done"),
    });
    assert.deepEqual(events, ["你好", "done"]);
  });
}

it("propagates a UI error without retrying the callback as plain text", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response('event: text\ndata: {"token":"go"}\n\n'));
  const onText = t.mock.fn(() => { throw new Error("UI error"); });
  await assert.rejects(streamChat("id", "", { ...handlers, onText }), /UI error/);
  assert.equal(onText.mock.callCount(), 1);
});
