import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildSommelierMessages,
  SOMMELIER_SYSTEM_PROMPT,
} from "../../lib/sommelier.js";

test("system prompt is always first", async () => {
  const messages = await buildSommelierMessages({
    messages: [{ role: "user", content: "配羊排喝什么？" }],
  });

  assert.equal(messages[0].role, "system");
  assert.ok(messages[0].content.startsWith(SOMMELIER_SYSTEM_PROMPT));
  assert.equal(messages[1].role, "user");
});

test("injects the in-site wine catalogue", async () => {
  const [system] = await buildSommelierMessages({ messages: [] });

  assert.match(system.content, /站内可检索的酒款/);
  assert.match(system.content, /id=/);
});

test("adds context for the wine currently being viewed", async () => {
  const [system] = await buildSommelierMessages({
    messages: [],
    wineId: "sassicaia-2019",
  });

  assert.match(system.content, /当前用户正在看的酒款/);
  assert.match(system.content, /Sassicaia/);
});

test("unknown wine ids are ignored instead of throwing", async () => {
  const [system] = await buildSommelierMessages({
    messages: [],
    wineId: "nope-not-a-wine",
  });

  assert.ok(!system.content.includes("当前用户正在看的酒款"));
});

test("history is capped at ten messages and roles are normalised", async () => {
  const history = Array.from({ length: 14 }, (_, index) => ({
    role: index % 2 ? "assistant" : "system",
    content: `m${index}`,
  }));

  const messages = await buildSommelierMessages({ messages: history });
  const turns = messages.slice(1);

  assert.equal(turns.length, 10);
  assert.equal(turns[0].content, "m4");
  assert.ok(turns.every((m) => m.role === "user" || m.role === "assistant"));
});

test("malformed entries are dropped and long content is truncated", async () => {
  const messages = await buildSommelierMessages({
    messages: [
      null,
      { role: "user" },
      { role: "user", content: "x".repeat(5000) },
    ],
  });

  const turns = messages.slice(1);
  assert.equal(turns.length, 1);
  assert.equal(turns[0].content.length, 2000);
});

test("non-array input does not throw", async () => {
  const messages = await buildSommelierMessages({ messages: "oops" });
  assert.equal(messages.length, 1);
  assert.equal(messages[0].role, "system");
});
