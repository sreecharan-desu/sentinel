import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { collectorsSchema, healEventSchema, snapshotSchema } from "./schema";

test("committed collector registry matches the schema", () => {
  const raw = JSON.parse(readFileSync(join(process.cwd(), "data/collectors.json"), "utf8"));
  const parsed = collectorsSchema.parse(raw);
  assert.equal(parsed.length, 4);
  assert.ok(parsed.every((c) => c.collectorId?.startsWith("c_")));
});

test("committed heals match the schema", () => {
  const raw = JSON.parse(readFileSync(join(process.cwd(), "data/heals.json"), "utf8"));
  assert.ok(Array.isArray(raw));
  for (const event of raw) {
    healEventSchema.parse(event);
  }
});

test("a snapshot missing required fields fails validation", () => {
  const result = snapshotSchema.safeParse({ id: "snap_x" });
  assert.equal(result.success, false);
});

test("collector schema rejects a malformed collector id", () => {
  const result = collectorsSchema.safeParse([
    {
      id: "demo",
      name: "Demo",
      url: "https://example.com",
      description: "demo",
      fields: ["name"],
      status: "unknown",
      collectorId: "not-a-collector",
    },
  ]);
  assert.equal(result.success, false);
});
