import { assertCollectorKey, assertHttpUrl, flagValue, positionalKey } from "../lib/args";
import { loadCollectors } from "../lib/store";
import { watchOnce } from "../pipeline/sentinel";

async function main() {
  const rawKey = positionalKey(process.argv);
  const key = rawKey ? assertCollectorKey(rawKey) : undefined;
  const autoHeal = !process.argv.includes("--no-heal");
  const urlFlag = flagValue(process.argv, "--url");
  const url = urlFlag ? assertHttpUrl(urlFlag) : undefined;
  const targets = key ? [key] : loadCollectors().filter((c) => c.collectorId).map((c) => c.id);

  if (!targets.length) {
    console.error("No collectors with a Scraper Studio ID. Run sentinel:create first.");
    process.exit(1);
  }

  for (const id of targets) {
    console.log(`\n── Watching ${id} ──`);
    if (url) console.log(`Target override: ${url}`);
    const result = await watchOnce(id, autoHeal, url);
    console.log({
      ok: result.snapshot.ok,
      rows: result.snapshot.rowCount,
      issues: result.snapshot.issues,
      warnings: result.snapshot.warnings,
      healed: result.healed,
      collectorId: result.snapshot.collectorId,
      diffFields: result.diff?.map((d) => d.field) ?? [],
    });
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
