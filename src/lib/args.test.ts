import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertCollectorKey,
  assertHttpUrl,
  flagValue,
  positionalKey,
  promptFlag,
} from "./args";

test("positionalKey uses the first non-flag argument", () => {
  assert.equal(positionalKey(["node", "run.ts", "shopalto-drift"]), "shopalto-drift");
  assert.equal(positionalKey(["node", "run.ts", "--url", "https://example.com"], "shopalto-pdp"), "shopalto-pdp");
  assert.equal(positionalKey(["node", "watch.ts"]), undefined);
});

test("flagValue reads --url and rejects a missing value", () => {
  assert.equal(flagValue(["node", "run.ts", "--url", "https://example.com"], "--url"), "https://example.com");
  assert.equal(flagValue(["node", "run.ts"], "--url"), undefined);
  assert.throws(() => flagValue(["node", "run.ts", "--url"], "--url"), /requires a value/);
  assert.throws(() => flagValue(["node", "run.ts", "--url", "--auto"], "--url"), /requires a value/);
});

test("assertCollectorKey accepts registry-style ids", () => {
  assert.equal(assertCollectorKey("shopalto-pdp"), "shopalto-pdp");
  assert.throws(() => assertCollectorKey("ShopAlto"), /Invalid collector key/);
  assert.throws(() => assertCollectorKey("../etc"), /Invalid collector key/);
});

test("assertHttpUrl accepts http(s) and rejects other schemes", () => {
  assert.equal(assertHttpUrl("https://shopalto.xyz/product/x"), "https://shopalto.xyz/product/x");
  assert.throws(() => assertHttpUrl("not-a-url"), /Invalid URL/);
  assert.throws(() => assertHttpUrl("file:///tmp/page.html"), /http or https/);
});

test("promptFlag reads --prompt= and --prompt value", () => {
  assert.equal(promptFlag(["node", "heal.ts", "--prompt=Keep the same ID"]), "Keep the same ID");
  assert.equal(promptFlag(["node", "heal.ts", "--prompt", "Add rating"]), "Add rating");
  assert.equal(promptFlag(["node", "heal.ts"]), undefined);
  assert.throws(() => promptFlag(["node", "heal.ts", "--prompt="]), /requires a value/);
});
