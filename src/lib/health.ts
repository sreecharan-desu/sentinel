import type { CollectorDef, DiffEntry, Snapshot } from "./types";

function fieldValue(row: Record<string, unknown>, field: string): unknown {
  if (row[field] != null && row[field] !== "") return row[field];
  if (field === "name" && row.product_name != null) return row.product_name;
  if (field === "title" && row.section_title != null) return row.section_title;
  if (field === "description" && row.section_description != null) return row.section_description;
  if (field === "url") {
    if (row.product_page_url != null) return row.product_page_url;
    const links = row.section_links;
    if (Array.isArray(links) && links[0] && typeof links[0] === "object") {
      return (links[0] as Record<string, unknown>).link_url;
    }
  }
  if (field === "image_url" && row.image != null) return row.image;
  return row[field];
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === "" || value === "undefined";
}

export function detectIssues(rows: Record<string, unknown>[], expectedFields: string[]): string[] {
  const issues: string[] = [];
  if (rows.length === 0) {
    issues.push("empty_result");
    return issues;
  }

  for (const field of expectedFields) {
    const missing = rows.every((row) => isEmpty(fieldValue(row, field)));
    if (missing) issues.push(`field_null:${field}`);
  }

  return issues;
}

/**
 * Fields empty on some rows but not all. These are reported but do not trigger a
 * heal: a rating or image can be legitimately absent for individual items.
 */
export function detectWarnings(
  rows: Record<string, unknown>[],
  expectedFields: string[],
): string[] {
  const warnings: string[] = [];
  for (const field of expectedFields) {
    const missing = rows.filter((row) => isEmpty(fieldValue(row, field))).length;
    if (missing > 0 && missing < rows.length) {
      warnings.push(`field_partial:${field}:${missing}/${rows.length}`);
    }
  }
  return warnings;
}

export function healthFromIssues(issues: string[]): CollectorDef["status"] {
  if (issues.includes("empty_result")) return "broken";
  if (issues.some((i) => i.startsWith("field_"))) return "degraded";
  return "healthy";
}

const IDENTITY_FIELDS = ["url", "name", "title", "version", "product_name"];

/** A field that is filled in and unique on every row of both snapshots. */
function identityField(a: Record<string, unknown>[], b: Record<string, unknown>[]) {
  return IDENTITY_FIELDS.find((field) =>
    [a, b].every((rows) => {
      const values = rows.map((row) => row[field]);
      return !values.some(isEmpty) && new Set(values.map((v) => JSON.stringify(v))).size === rows.length;
    }),
  );
}

/**
 * Compares every row. Rows are matched by an identity field when one exists, so
 * reordering is not a change, and by position otherwise. With more than one row
 * the reported field is prefixed with the row it belongs to.
 */
export function diffSnapshots(before?: Snapshot, after?: Snapshot): DiffEntry[] {
  if (!before || !after) return [];
  const single = before.rows.length <= 1 && after.rows.length <= 1;
  const key = single ? undefined : identityField(before.rows, after.rows);
  const index = (rows: Record<string, unknown>[]) =>
    new Map(rows.map((row, i) => [key ? String(row[key]) : String(i), row]));
  const left = index(before.rows);
  const right = index(after.rows);
  const diffs: DiffEntry[] = [];

  for (const id of new Set([...left.keys(), ...right.keys()])) {
    const a = left.get(id);
    const b = right.get(id);
    if (!single && (!a || !b)) {
      diffs.push({ field: `[${id}]`, before: a ?? null, after: b ?? null });
      continue;
    }
    for (const field of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) {
      if (JSON.stringify(a?.[field]) !== JSON.stringify(b?.[field])) {
        diffs.push({
          field: single ? field : `[${id}].${field}`,
          before: a?.[field] ?? null,
          after: b?.[field] ?? null,
        });
      }
    }
  }
  return diffs;
}

export function healPromptFor(collector: CollectorDef, issues: string[]): string {
  const nullFields = issues
    .filter((i) => i.startsWith("field_null:") || i.startsWith("field_missing:"))
    .map((i) => i.split(":")[1])
    .filter(Boolean);

  if (issues.includes("empty_result")) {
    return `The scraper returned no rows for ${collector.url}. Re-establish navigation and extraction for: ${collector.fields.join(", ")}. Keep the same output field names.`;
  }

  if (nullFields.length) {
    return `These fields return null/empty after a page change: ${nullFields.join(", ")}. Re-capture them from the current markup while keeping existing fields (${collector.fields.join(", ")}) and the same Collector ID.`;
  }

  return `Extraction quality degraded on ${collector.url}. Restore reliable values for: ${collector.fields.join(", ")}.`;
}
