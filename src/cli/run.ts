import { assertCollectorKey, assertHttpUrl, flagValue, positionalKey } from "../lib/args";
import { getCollector } from "../lib/store";
import { runCollector } from "../pipeline/sentinel";

async function main() {
  const key = assertCollectorKey(positionalKey(process.argv, "shopalto-pdp") ?? "shopalto-pdp");
  const def = getCollector(key);
  if (!def?.collectorId) {
    console.error(`No collectorId for ${key}. Run: npm run sentinel:create -- ${key}`);
    process.exit(1);
  }

  const url = assertHttpUrl(flagValue(process.argv, "--url") ?? def.url);
  console.log(`Running ${def.collectorId} on ${url}`);
  const snap = await runCollector(def, url);
  console.log(`\nRows: ${snap.rowCount}`);
  console.log(`OK: ${snap.ok}`);
  console.log(`Issues: ${snap.issues.join(", ") || "none"}`);
  console.log(`Warnings: ${snap.warnings?.join(", ") || "none"}`);
  console.log(JSON.stringify(snap.rows.slice(0, 3), null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
