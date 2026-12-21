import { spawn } from "node:child_process";

export type BdataResult = {
  code: number;
  stdout: string;
  stderr: string;
};

/**
 * Run Bright Data CLI via npx so nothing is installed globally.
 * Prefers BRIGHTDATA_API_KEY when set (CI / headless).
 */
export function runBdata(args: string[], opts: { timeoutMs?: number } = {}): Promise<BdataResult> {
  const timeoutMs = opts.timeoutMs ?? 25 * 60 * 1000;
  const env = { ...process.env };

  return new Promise((resolve) => {
    const child = spawn("npx", ["-p", "@brightdata/cli", "bdata", ...args], {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const finish = (result: BdataResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      finish({ code: 124, stdout, stderr: stderr + "\n[sentinel] timed out" });
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stdout += text;
      process.stdout.write(text);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stderr += text;
      process.stderr.write(text);
    });
    child.on("error", (err) => {
      finish({
        code: 1,
        stdout,
        stderr: `${stderr}\n[sentinel] failed to start Bright Data CLI: ${err.message}`,
      });
    });
    child.on("close", (code) => {
      finish({ code: code ?? 1, stdout, stderr });
    });
  });
}

export function extractCollectorId(text: string): string | undefined {
  const match = text.match(/\b(c_[a-z0-9]+)\b/i);
  return match?.[1];
}

function findJsonEnd(text: string, start: number): number {
  const open = text[start];
  if (open !== "{" && open !== "[") return -1;

  const stack = [open];
  let inString = false;
  let escape = false;

  for (let i = start + 1; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{" || ch === "[") {
      stack.push(ch);
      continue;
    }
    if (ch === "}" || ch === "]") {
      const last = stack.pop();
      if ((ch === "}" && last !== "{") || (ch === "]" && last !== "[")) return -1;
      if (stack.length === 0) return i + 1;
    }
  }
  return -1;
}

export function extractJsonPayload(text: string): unknown {
  // Prefer the last JSON array/object in the stream (CLI prints progress, then payload)
  let last: unknown;
  let found = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch !== "{" && ch !== "[") continue;
    const end = findJsonEnd(text, i);
    if (end < 0) continue;
    try {
      last = JSON.parse(text.slice(i, end));
      found = true;
      i = end - 1;
    } catch {
      // keep scanning
    }
  }

  if (!found) {
    throw new Error("Could not parse JSON from Bright Data CLI output");
  }
  return last;
}

export function asRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter((row) => row && typeof row === "object") as Record<string, unknown>[];
  }
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return asRows(obj.data);
    if (Array.isArray(obj.results)) return asRows(obj.results);
    if (Array.isArray(obj.preview_result)) return asRows(obj.preview_result);
    return [obj];
  }
  return [];
}
