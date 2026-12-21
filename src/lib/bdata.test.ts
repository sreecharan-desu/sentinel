import assert from "node:assert/strict";
import { test } from "node:test";
import { asRows, extractCollectorId, extractJsonPayload } from "./bdata";

test("extractCollectorId finds the first c_* token", () => {
  assert.equal(extractCollectorId("created collector c_mt2j5vpf2fdmbvf2n4 ok"), "c_mt2j5vpf2fdmbvf2n4");
  assert.equal(extractCollectorId("no id here"), undefined);
});

test("extractJsonPayload reads the last JSON value after CLI progress text", () => {
  const text = [
    "starting run {\"step\":1}",
    "progress...",
    '[{"name":"Earbuds","price":10}]',
  ].join("\n");
  assert.deepEqual(extractJsonPayload(text), [{ name: "Earbuds", price: 10 }]);
});

test("extractJsonPayload ignores braces inside strings", () => {
  const text = 'note: {"msg":"keep {this} and [that]"}\n{"ok":true}';
  assert.deepEqual(extractJsonPayload(text), { ok: true });
});

test("extractJsonPayload throws when the stream has no JSON", () => {
  assert.throws(() => extractJsonPayload("collector finished with no payload"), /Could not parse JSON/);
});

test("asRows unwraps Bright Data envelope shapes", () => {
  assert.deepEqual(asRows([{ name: "A" }]), [{ name: "A" }]);
  assert.deepEqual(asRows({ data: [{ name: "B" }] }), [{ name: "B" }]);
  assert.deepEqual(asRows({ results: [{ name: "C" }] }), [{ name: "C" }]);
  assert.deepEqual(asRows({ preview_result: [{ name: "D" }] }), [{ name: "D" }]);
  assert.deepEqual(asRows({ name: "solo" }), [{ name: "solo" }]);
  assert.deepEqual(asRows("nope"), []);
  assert.deepEqual(asRows([{ name: "A" }, null, "skip"]), [{ name: "A" }]);
});
