import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectIssues,
  detectWarnings,
  diffSnapshots,
  healPromptFor,
  healthFromIssues,
} from "./health";
import { expandRows } from "../pipeline/sentinel";
import type { CollectorDef, Snapshot } from "./types";

const def: CollectorDef = {
  id: "demo",
  name: "Demo",
  url: "https://example.com/product",
  description: "demo",
  fields: ["name", "price", "rating"],
  status: "unknown",
};

function snapshot(rows: Record<string, unknown>[]): Snapshot {
  return {
    id: "s",
    collectorKey: "demo",
    collectorId: "c_demo",
    url: def.url,
    fetchedAt: "2026-01-01T00:00:00.000Z",
    rowCount: rows.length,
    rows,
    ok: true,
    issues: [],
  };
}

test("thin-run detector: populated rows report no issues", () => {
  const issues = detectIssues([{ name: "Earbuds", price: 10, rating: 4.5 }], def.fields);
  assert.deepEqual(issues, []);
});

test("thin-run detector: empty-string and null fields trip field_null", () => {
  const issues = detectIssues([{ name: "", price: null, rating: 4.5 }], def.fields);
  assert.deepEqual(issues, ["field_null:name", "field_null:price"]);
});

test("thin-run detector: literal undefined string counts as empty", () => {
  const issues = detectIssues(
    [{ name: "undefined", price: "undefined", rating: 4.5 }],
    def.fields,
  );
  assert.deepEqual(issues, ["field_null:name", "field_null:price"]);
});

test("thin-run detector: a field empty on every row is flagged", () => {
  const rows = [
    { name: "A", price: null, rating: 1 },
    { name: "B", price: "", rating: 2 },
    { name: "C", price: undefined, rating: 3 },
  ];
  assert.deepEqual(detectIssues(rows, def.fields), ["field_null:price"]);
});

test("thin-run detector: zero rows is broken, not degraded", () => {
  const issues = detectIssues([], def.fields);
  assert.deepEqual(issues, ["empty_result"]);
  assert.equal(healthFromIssues(issues), "broken");
});

test("thin-run detector: null fields degrade instead of break", () => {
  assert.equal(healthFromIssues(["field_null:price"]), "degraded");
  assert.equal(healthFromIssues([]), "healthy");
});

test("thin-run detector: Scraper Studio field aliases count as present", () => {
  const rows = [{ product_name: "Earbuds", price: 10, rating: 4.5 }];
  assert.deepEqual(detectIssues(rows, ["name", "price", "rating"]), []);
});

test("thin-run detector: docs aliases count as present", () => {
  const rows = [
    {
      section_title: "Install",
      section_description: "Getting started",
      section_links: [{ link_url: "https://docs.example.com/install" }],
    },
  ];
  assert.deepEqual(detectIssues(rows, ["title", "description", "url"]), []);
});

test("thin-run detector: image alias counts as present", () => {
  const rows = [{ image: "https://example.com/a.png" }];
  assert.deepEqual(detectIssues(rows, ["image_url"]), []);
});

test("thin-run detector: one populated row keeps a field healthy", () => {
  const rows = [{ name: "", price: 10 }, { name: "Earbuds", price: 12 }];
  assert.deepEqual(detectIssues(rows, ["name", "price"]), []);
});

test("heal-prompt builder: failed fields in, narrow prompt out", () => {
  const prompt = healPromptFor(def, ["field_null:price", "field_null:rating"]);
  assert.equal(
    prompt,
    "These fields return null/empty after a page change: price, rating. Re-capture them from the current markup while keeping existing fields (name, price, rating) and the same Collector ID.",
  );
});

test("heal-prompt builder: field_missing issues are treated like field_null", () => {
  const prompt = healPromptFor(def, ["field_missing:name"]);
  assert.equal(
    prompt,
    "These fields return null/empty after a page change: name. Re-capture them from the current markup while keeping existing fields (name, price, rating) and the same Collector ID.",
  );
});

test("heal-prompt builder: empty result asks to re-establish navigation", () => {
  const prompt = healPromptFor(def, ["empty_result"]);
  assert.equal(
    prompt,
    "The scraper returned no rows for https://example.com/product. Re-establish navigation and extraction for: name, price, rating. Keep the same output field names.",
  );
});

test("heal-prompt builder: unknown issues fall back to a generic restore prompt", () => {
  const prompt = healPromptFor(def, ["timeout"]);
  assert.equal(
    prompt,
    "Extraction quality degraded on https://example.com/product. Restore reliable values for: name, price, rating.",
  );
});

test("the diff reports fields recovered by a heal", () => {
  const before = snapshot([{ name: "Earbuds", description: null }]);
  const after = snapshot([{ name: "Earbuds", description: "Noise cancelling" }]);
  assert.deepEqual(
    diffSnapshots(before, after).map((d) => d.field),
    ["description"],
  );
});

test("comparing against a missing snapshot yields no diff", () => {
  assert.deepEqual(diffSnapshots(undefined, snapshot([{ name: "x" }])), []);
});

test("diffSnapshots reports added and removed fields", () => {
  const before = snapshot([{ name: "Earbuds" }]);
  const after = snapshot([{ name: "Earbuds", rating: 4.5 }]);
  assert.deepEqual(diffSnapshots(before, after), [
    { field: "rating", before: null, after: 4.5 },
  ]);
});

test("a wrapped list becomes one row per item, keeping the wrapper's context", () => {
  const rows = [
    {
      url: "https://example.com/changes",
      releases: [
        { version: "3.1", release_date: "2026-01-01" },
        { version: "3.0", release_date: "2025-12-01" },
      ],
    },
  ];
  assert.deepEqual(expandRows(rows, "releases"), [
    { url: "https://example.com/changes", version: "3.1", release_date: "2026-01-01" },
    { url: "https://example.com/changes", version: "3.0", release_date: "2025-12-01" },
  ]);
});

test("expanding a row that has no such list leaves it alone", () => {
  const rows = [{ name: "Earbuds", price: 10 }];
  assert.deepEqual(expandRows(rows, "releases"), rows);
});

test("expansion turns an unusable payload into one the detector passes", () => {
  const wrapped = [{ releases: [{ version: "3.1", release_date: "2026-01-01" }] }];
  const fields = ["version", "release_date"];
  assert.deepEqual(detectIssues(wrapped, fields), [
    "field_null:version",
    "field_null:release_date",
  ]);
  assert.deepEqual(detectIssues(expandRows(wrapped, "releases"), fields), []);
});

test("a field missing from some rows is a warning, not a heal trigger", () => {
  const rows = [{ name: "A", price: null }, { name: "B", price: 2 }, { name: "C", price: "" }];
  assert.deepEqual(detectIssues(rows, ["name", "price"]), []);
  assert.deepEqual(detectWarnings(rows, ["name", "price"]), ["field_partial:price:2/3"]);
});

test("the diff sees changes beyond the first row and ignores reordering", () => {
  const before = snapshot([
    { name: "A", price: 1 },
    { name: "B", price: 2 },
  ]);
  const reordered = snapshot([
    { name: "B", price: 2 },
    { name: "A", price: 1 },
  ]);
  assert.deepEqual(diffSnapshots(before, reordered), []);
  const changed = snapshot([
    { name: "A", price: 1 },
    { name: "B", price: 3 },
  ]);
  assert.deepEqual(diffSnapshots(before, changed), [{ field: "[B].price", before: 2, after: 3 }]);
  assert.deepEqual(diffSnapshots(before, snapshot([{ name: "A", price: 1 }])), [
    { field: "[B]", before: { name: "B", price: 2 }, after: null },
  ]);
});
