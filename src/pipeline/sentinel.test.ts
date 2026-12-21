import assert from "node:assert/strict";
import { test } from "node:test";
import { expandRows, normalizeRows } from "./sentinel";

test("normalizeRows maps Scraper Studio aliases onto expected fields", () => {
  const [row] = normalizeRows([
    {
      product_name: "Mute Pro Earbuds",
      product_page_url: "https://shopalto.xyz/product/mute-pro-earbuds",
      image: "https://example.com/earbuds.png",
      price: { value: 176.06, currency: "USD", symbol: "$" },
    },
  ]);
  assert.equal(row?.name, "Mute Pro Earbuds");
  assert.equal(row?.url, "https://shopalto.xyz/product/mute-pro-earbuds");
  assert.equal(row?.image_url, "https://example.com/earbuds.png");
  assert.equal(row?.price_display, "$176.06 USD");
});

test("normalizeRows uses the first section link when url is missing", () => {
  const [row] = normalizeRows([
    {
      section_title: "Install",
      section_description: "Getting started",
      section_links: [{ link_url: "https://docs.example.com/install" }],
    },
  ]);
  assert.equal(row?.title, "Install");
  assert.equal(row?.description, "Getting started");
  assert.equal(row?.url, "https://docs.example.com/install");
});

test("expandRows skips non-object nested items", () => {
  const rows = expandRows(
    [{ url: "https://example.com", releases: ["skip", { version: "3.1" }, null] }],
    "releases",
  );
  assert.deepEqual(rows, [{ url: "https://example.com", version: "3.1" }]);
});

test("expandRows leaves an empty nested list as the original row", () => {
  const rows = [{ releases: [] as unknown[] }];
  assert.deepEqual(expandRows(rows, "releases"), rows);
});
