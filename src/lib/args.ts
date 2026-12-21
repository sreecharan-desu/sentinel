const COLLECTOR_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function positionalKey(argv: string[], fallback?: string): string | undefined {
  const arg = argv[2];
  if (!arg || arg.startsWith("--")) return fallback;
  return arg;
}

export function flagValue(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  if (i === -1) return undefined;
  const value = argv[i + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${name} requires a value`);
  }
  return value;
}

export function assertCollectorKey(key: string): string {
  if (!COLLECTOR_KEY.test(key)) {
    throw new Error(
      `Invalid collector key "${key}". Use lowercase letters, numbers, and hyphens.`,
    );
  }
  return key;
}

export function assertHttpUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid URL: ${value}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`URL must be http or https: ${value}`);
  }
  return value;
}

export function promptFlag(argv: string[]): string | undefined {
  const inline = argv.find((arg) => arg.startsWith("--prompt="));
  if (inline) {
    const prompt = inline.slice("--prompt=".length).trim();
    if (!prompt) throw new Error("--prompt requires a value");
    return prompt;
  }
  return flagValue(argv, "--prompt");
}
