import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export function resolveOpenCliEntry(appData = process.env.APPDATA): string {
  if (!appData) throw new Error("APPDATA is required to locate the local OpenCLI installation");
  return path.join(appData, "npm", "node_modules", "@jackwener", "opencli", "dist", "src", "main.js");
}

const FORBIDDEN_ARGUMENT = /^(publish|delete-note|draft-delete|draft-clear|follow|unfollow)$/i;

export async function runOpenCli(args: readonly string[]): Promise<unknown> {
  if (args.some((argument) => FORBIDDEN_ARGUMENT.test(argument))) {
    throw new Error("Write-capable OpenCLI commands are forbidden in the content pipeline");
  }

  const { stdout, stderr } = await execFileAsync(process.execPath, [resolveOpenCliEntry(), ...args], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
  });

  if (stderr.trim()) {
    const sanitized = stderr.replace(/xsec_token=[^&\s]+/g, "xsec_token=[redacted]");
    throw new Error(`OpenCLI failed: ${sanitized.trim()}`);
  }

  try {
    return JSON.parse(stdout);
  } catch (error) {
    throw new Error(`OpenCLI returned invalid JSON: ${(error as Error).message}`);
  }
}
