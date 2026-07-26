import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const publicRoot = path.join(root, "public");
const hashFile = path.join(root, "tools", "security", "privacy-name-hashes.json");
const allowedPublicFiles = new Set(["robots.txt", "secure/manifest.json"]);

interface NameHash {
  hash: string;
  length: number;
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function hasImageMagic(bytes: Uint8Array): boolean {
  const ascii = Buffer.from(bytes.subarray(0, 12)).toString("ascii");
  return (
    (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
    (bytes[0] === 0x89 && ascii.slice(1, 4) === "PNG") ||
    ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a") ||
    (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP")
  );
}

export function findPrivacyMarkers(text: string, nameHashes: NameHash[]): string[] {
  const issues: string[] = [];
  if (/xsec_token=[A-Za-z0-9_%=-]{12,}/i.test(text)) issues.push("source access token");
  if (/web_session["']?\s*[:=]\s*["'][A-Za-z0-9_-]{12,}/i.test(text)) issues.push("session cookie");

  const hashesByLength = new Map<number, Set<string>>();
  for (const entry of nameHashes) {
    const bucket = hashesByLength.get(entry.length) ?? new Set<string>();
    bucket.add(entry.hash);
    hashesByLength.set(entry.length, bucket);
  }
  if (hashesByLength.size === 0) return issues;

  for (const line of text.split(/\r?\n/)) {
    const characters = [...line];
    if (characters.length > 300 || !/[\u3400-\u9fff]/u.test(line)) continue;
    for (const [length, hashes] of hashesByLength) {
      for (let index = 0; index + length <= characters.length; index += 1) {
        if (hashes.has(sha256(characters.slice(index, index + length).join("")))) {
          issues.push("recipe name");
          return issues;
        }
      }
    }
  }
  return issues;
}

async function walk(directory: string): Promise<string[]> {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    const nested = await Promise.all(entries.map((entry) => {
      const absolute = path.join(directory, entry.name);
      return entry.isDirectory() ? walk(absolute) : Promise.resolve([absolute]);
    }));
    return nested.flat();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function generateNameHashes(): Promise<void> {
  const raw = await readFile(path.join(root, "content", "curated", "recipes.json"), "utf8");
  const recipes = JSON.parse(raw) as Array<{ name: string }>;
  const hashes = recipes.map(({ name }) => ({ hash: sha256(name), length: [...name].length }));
  await writeFile(hashFile, `${JSON.stringify(hashes, null, 2)}\n`, "utf8");
  console.log(`Generated ${hashes.length} private-name hashes.`);
}

async function scan(): Promise<void> {
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
    .split("\0").filter(Boolean).map((file) => path.join(root, file));
  const generated = await walk(path.join(root, "dist"));
  const files = [...new Set([...tracked, ...generated])];
  const nameHashes = JSON.parse(await readFile(hashFile, "utf8")) as NameHash[];
  const failures: string[] = [];

  for (const file of files) {
    const relative = path.relative(root, file).replaceAll("\\", "/");
    const publicRelative = path.relative(publicRoot, file).replaceAll("\\", "/");
    const bytes = new Uint8Array(await readFile(file));

    if (relative.startsWith("public/") && !allowedPublicFiles.has(publicRelative) && !file.endsWith(".enc")) {
      failures.push(`${relative}: public content must be encrypted .enc data`);
    }
    if (!relative.startsWith("public/secure/") && hasImageMagic(bytes)) {
      failures.push(`${relative}: plaintext image data is not allowed in tracked or built files`);
    }
    if (!file.endsWith(".enc") && !bytes.includes(0)) {
      for (const marker of findPrivacyMarkers(Buffer.from(bytes).toString("utf8"), nameHashes)) {
        failures.push(`${relative}: contains forbidden ${marker}`);
      }
    }
  }

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`Security scan passed: ${files.length} tracked/built files checked.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--generate-name-hashes")) await generateNameHashes();
  else await scan();
}
