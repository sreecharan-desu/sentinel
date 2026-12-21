import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import type { CollectorDef, HealEvent, Snapshot } from "./types";

const originalDataDir = process.env.SENTINEL_DATA_DIR;
const originalRegistry = process.env.SENTINEL_REGISTRY;
const tempDirs: string[] = [];

function useTempDataDir() {
  const dir = mkdtempSync(join(tmpdir(), "sentinel-store-"));
  tempDirs.push(dir);
  process.env.SENTINEL_DATA_DIR = dir;
  delete process.env.SENTINEL_REGISTRY;
  return dir;
}

afterEach(() => {
  if (originalDataDir === undefined) delete process.env.SENTINEL_DATA_DIR;
  else process.env.SENTINEL_DATA_DIR = originalDataDir;
  if (originalRegistry === undefined) delete process.env.SENTINEL_REGISTRY;
  else process.env.SENTINEL_REGISTRY = originalRegistry;
  while (tempDirs.length) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

const collector: CollectorDef = {
  id: "demo",
  name: "Demo",
  url: "https://example.com/product",
  description: "demo",
  fields: ["name", "price"],
  status: "unknown",
};

test("loadCollectors returns an empty list when the registry is missing", async () => {
  useTempDataDir();
  const { loadCollectors } = await import("./store");
  assert.deepEqual(loadCollectors(), []);
});

test("saveCollectors and getCollector round-trip a valid registry", async () => {
  useTempDataDir();
  const { getCollector, saveCollectors, upsertCollector } = await import("./store");
  saveCollectors([collector]);
  assert.equal(getCollector("demo")?.name, "Demo");
  upsertCollector({ ...collector, status: "healthy", collectorId: "c_demo123" });
  assert.equal(getCollector("demo")?.status, "healthy");
});

test("loadCollectors throws a clear error for invalid JSON", async () => {
  const dir = useTempDataDir();
  writeFileSync(join(dir, "collectors.json"), "{not json");
  const { loadCollectors } = await import("./store");
  assert.throws(() => loadCollectors(), /invalid JSON/);
});

test("loadCollectors throws when the registry fails schema checks", async () => {
  const dir = useTempDataDir();
  writeFileSync(join(dir, "collectors.json"), JSON.stringify([{ id: "demo" }]));
  const { loadCollectors } = await import("./store");
  assert.throws(() => loadCollectors(), /failed validation/);
});

test("snapshots persist and list newest first", async () => {
  useTempDataDir();
  const { listSnapshots, saveSnapshot } = await import("./store");
  const older: Snapshot = {
    id: "snap_demo_old",
    collectorKey: "demo",
    collectorId: "c_demo123",
    url: collector.url,
    fetchedAt: "2026-01-01T00:00:00.000Z",
    rowCount: 1,
    rows: [{ name: "A" }],
    ok: true,
    issues: [],
  };
  const newer: Snapshot = { ...older, id: "snap_demo_new", fetchedAt: "2026-01-02T00:00:00.000Z" };
  saveSnapshot(older);
  saveSnapshot(newer);
  assert.deepEqual(
    listSnapshots("demo").map((s) => s.id),
    ["snap_demo_new", "snap_demo_old"],
  );
});

test("saveSnapshot rejects path-like ids", async () => {
  useTempDataDir();
  const { saveSnapshot } = await import("./store");
  assert.throws(
    () =>
      saveSnapshot({
        id: "../escape",
        collectorKey: "demo",
        collectorId: "c_demo123",
        url: collector.url,
        fetchedAt: "2026-01-01T00:00:00.000Z",
        rowCount: 0,
        rows: [],
        ok: false,
        issues: ["empty_result"],
      }),
    /unsafe id/,
  );
});

test("appendHeal stores newest events first", async () => {
  useTempDataDir();
  const { appendHeal, loadHeals } = await import("./store");
  const first: HealEvent = {
    id: "heal_demo_1",
    collectorKey: "demo",
    collectorId: "c_demo123",
    promptedAt: "2026-01-01T00:00:00.000Z",
    prompt: "fix name",
    status: "done",
  };
  const second: HealEvent = { ...first, id: "heal_demo_2", promptedAt: "2026-01-02T00:00:00.000Z" };
  appendHeal(first);
  appendHeal(second);
  assert.deepEqual(
    loadHeals().map((h) => h.id),
    ["heal_demo_2", "heal_demo_1"],
  );
});

test("SENTINEL_REGISTRY overrides the default collectors path", async () => {
  const dir = useTempDataDir();
  const registry = join(dir, "custom-collectors.json");
  writeFileSync(registry, JSON.stringify([collector], null, 2));
  process.env.SENTINEL_REGISTRY = registry;
  const { loadCollectors } = await import("./store");
  assert.equal(loadCollectors()[0]?.id, "demo");
});
