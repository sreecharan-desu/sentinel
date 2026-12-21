import { assertCollectorKey, assertHttpUrl, flagValue, positionalKey, promptFlag } from "../lib/args";
import { getCollector } from "../lib/store";
import { healCollector } from "../pipeline/sentinel";

async function main() {
  const key = assertCollectorKey(positionalKey(process.argv, "shopalto-pdp") ?? "shopalto-pdp");
  const auto = process.argv.includes("--auto");
  const def = getCollector(key);
  if (!def?.collectorId) {
    console.error(`No collectorId for ${key}. Create first.`);
    process.exit(1);
  }

  const url = assertHttpUrl(flagValue(process.argv, "--url") ?? def.url);
  const prompt =
    promptFlag(process.argv) ??
    "Also capture description, image url and rating alongside the existing name and price. Keep the same Collector ID.";

  console.log(`Healing ${def.collectorId} against ${url}`);
  console.log(`Prompt: ${prompt}\n`);

  const event = await healCollector(def, prompt, { autoApprove: auto }, url);
  console.log(JSON.stringify(event, null, 2));
  console.log("\nCollector ID unchanged after heal.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
