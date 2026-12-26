import { z } from "zod";
import type { CollectorDef, HealEvent, Snapshot } from "./types";

export const collectorStatusSchema = z.enum([
  "healthy",
  "degraded",
  "healing",
  "broken",
  "pending",
  "unknown",
]);

export const collectorSchema: z.ZodType<CollectorDef> = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  url: z.string().url(),
  description: z.string(),
  fields: z.array(z.string().min(1)),
  rowsFrom: z.string().min(1).optional(),
  collectorId: z
    .string()
    .regex(/^c_[a-z0-9]+$/i, "Collector ID must look like c_*")
    .optional(),
  createdAt: z.string().optional(),
  lastRunAt: z.string().optional(),
  lastHealAt: z.string().optional(),
  status: collectorStatusSchema,
  notes: z.string().optional(),
});

export const collectorsSchema = z.array(collectorSchema);

const rowSchema = z.record(z.string(), z.unknown());

export const snapshotSchema: z.ZodType<Snapshot> = z.object({
  id: z.string().min(1),
  collectorKey: z.string().min(1),
  collectorId: z.string().min(1),
  url: z.string().min(1),
  fetchedAt: z.string().min(1),
  rowCount: z.number().int().nonnegative(),
  rows: z.array(rowSchema),
  ok: z.boolean(),
  issues: z.array(z.string()),
  warnings: z.array(z.string()).optional(),
});

export const healEventSchema: z.ZodType<HealEvent> = z.object({
  id: z.string().min(1),
  collectorKey: z.string().min(1),
  collectorId: z.string().min(1),
  promptedAt: z.string().min(1),
  prompt: z.string(),
  trigger: z.enum(["detected", "manual"]).optional(),
  status: z.enum(["started", "awaiting_approval", "done", "failed"]),
  previewRows: z.array(rowSchema).optional(),
  note: z.string().optional(),
});

export const healsSchema = z.array(healEventSchema);

export function formatZodError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "invalid shape";
  const path = issue.path.length ? `${issue.path.join(".")}: ` : "";
  return `${path}${issue.message}`;
}
