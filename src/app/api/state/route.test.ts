import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import { GET } from "./route";

const originalDataDir = process.env.SENTINEL_DATA_DIR;
const originalRegistry = process.env.SENTINEL_REGISTRY;
let tempDir: string | undefined;

afterEach(() => {
  if (originalDataDir === undefined) delete process.env.SENTINEL_DATA_DIR;
  else process.env.SENTINEL_DATA_DIR = originalDataDir;
  if (originalRegistry === undefined) delete process.env.SENTINEL_REGISTRY;
  else process.env.SENTINEL_REGISTRY = originalRegistry;
  if (tempDir) {
    rmSync(tempDir, { recursive: true, force: true });
    tempDir = undefined;
  }
});

test("GET /api/state returns collectors, snapshots, and heals", async () => {
  const res = await GET();
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    collectors: unknown[];
    snapshots: unknown[];
    heals: unknown[];
    generatedAt: string;
  };
  assert.ok(Array.isArray(body.collectors));
  assert.ok(body.collectors.length >= 1);
  assert.ok(Array.isArray(body.snapshots));
  assert.ok(Array.isArray(body.heals));
  assert.equal(typeof body.generatedAt, "string");
});

test("GET /api/state returns 500 when the registry is invalid", async () => {
  tempDir = mkdtempSync(join(tmpdir(), "sentinel-api-"));
  writeFileSync(join(tempDir, "collectors.json"), "{bad");
  process.env.SENTINEL_DATA_DIR = tempDir;
  delete process.env.SENTINEL_REGISTRY;

  const res = await GET();
  assert.equal(res.status, 500);
  const body = (await res.json()) as { error: string };
  assert.match(body.error, /invalid JSON/);
});
