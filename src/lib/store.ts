import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import type { ZodType } from "zod";
import {
  collectorSchema,
  collectorsSchema,
  formatZodError,
  healEventSchema,
  healsSchema,
  snapshotSchema,
} from "./schema";
import type { CollectorDef, HealEvent, Snapshot } from "./types";

function dataDir(): string {
  const override = process.env.SENTINEL_DATA_DIR;
  return override ? resolve(override) : join(process.cwd(), "data");
}

function registryPath(): string {
  const override = process.env.SENTINEL_REGISTRY;
  if (!override) return join(dataDir(), "collectors.json");
  return isAbsolute(override) ? override : resolve(override);
}

function snapshotsDir(): string {
  return join(dataDir(), "snapshots");
}

function runsDir(): string {
  return join(dataDir(), "runs");
}

function healsPath(): string {
  return join(dataDir(), "heals.json");
}

function ensureDirs() {
  for (const dir of [dataDir(), snapshotsDir(), runsDir()]) {
    mkdirSync(dir, { recursive: true });
  }
  const snapshotKeep = join(snapshotsDir(), ".gitkeep");
  const runKeep = join(runsDir(), ".gitkeep");
  if (!existsSync(snapshotKeep)) writeFileSync(snapshotKeep, "");
  if (!existsSync(runKeep)) writeFileSync(runKeep, "");
}

function readJsonFile<T>(path: string, schema: ZodType<T>, label: string): T {
  const raw = readFileSync(path, "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(
      `${label} is invalid JSON. Fix trailing commas or restore from git. ${err instanceof Error ? err.message : err}`,
    );
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`${label} failed validation: ${formatZodError(result.error)}`);
  }
  return result.data;
}

function assertSafeId(id: string, label: string) {
  if (!id || id.includes("/") || id.includes("\\") || id.includes("..")) {
    throw new Error(`Refusing to write ${label} with unsafe id: ${id}`);
  }
}

export function loadCollectors(): CollectorDef[] {
  ensureDirs();
  const path = registryPath();
  if (!existsSync(path)) {
    return [];
  }
  return readJsonFile(path, collectorsSchema, path);
}

export function saveCollectors(collectors: CollectorDef[]) {
  ensureDirs();
  const parsed = collectorsSchema.parse(collectors);
  writeFileSync(registryPath(), JSON.stringify(parsed, null, 2) + "\n");
}

export function upsertCollector(next: CollectorDef) {
  const parsed = collectorSchemaParse(next);
  const all = loadCollectors();
  const idx = all.findIndex((c) => c.id === parsed.id);
  if (idx >= 0) all[idx] = parsed;
  else all.push(parsed);
  saveCollectors(all);
  return parsed;
}

function collectorSchemaParse(next: CollectorDef): CollectorDef {
  const result = collectorSchema.safeParse(next);
  if (!result.success) {
    throw new Error(`Collector ${next.id} failed validation: ${formatZodError(result.error)}`);
  }
  return result.data;
}

export function getCollector(id: string) {
  return loadCollectors().find((c) => c.id === id);
}

export function saveSnapshot(snapshot: Snapshot) {
  ensureDirs();
  assertSafeId(snapshot.id, "snapshot");
  const parsed = snapshotSchema.parse(snapshot);
  const path = join(snapshotsDir(), `${parsed.id}.json`);
  writeFileSync(path, JSON.stringify(parsed, null, 2) + "\n");
  return path;
}

export function listSnapshots(collectorKey?: string): Snapshot[] {
  ensureDirs();
  const files = readdirSync(snapshotsDir()).filter((f) => f.endsWith(".json"));
  const snaps = files
    .map((f) => readJsonFile(join(snapshotsDir(), f), snapshotSchema, `snapshots/${f}`))
    .sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt));
  return collectorKey ? snaps.filter((s) => s.collectorKey === collectorKey) : snaps;
}

export function loadHeals(): HealEvent[] {
  ensureDirs();
  const path = healsPath();
  if (!existsSync(path)) return [];
  return readJsonFile(path, healsSchema, path);
}

export function appendHeal(event: HealEvent) {
  const parsed = healEventSchemaParse(event);
  const all = loadHeals();
  all.unshift(parsed);
  writeFileSync(healsPath(), JSON.stringify(all, null, 2) + "\n");
  return parsed;
}

function healEventSchemaParse(event: HealEvent): HealEvent {
  const result = healEventSchema.safeParse(event);
  if (!result.success) {
    throw new Error(`Heal event ${event.id} failed validation: ${formatZodError(result.error)}`);
  }
  return result.data;
}

export function saveRunLog(name: string, payload: unknown) {
  ensureDirs();
  assertSafeId(name, "run log");
  const path = join(runsDir(), `${name}.json`);
  writeFileSync(path, JSON.stringify(payload, null, 2) + "\n");
  return path;
}
