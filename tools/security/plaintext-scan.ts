import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const publicRoot = path.join(root, "public");
const scanRoots = [publicRoot, path.join(root, "dist")];
const allowedPublicFiles = new Set(["robots.txt", "secure/manifest.json"]);
const forbiddenText = ["xsec_token=", "web_session", "content/private", "content/curated"];

async function walk(directory: string): Promise<string[]> {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    const nested = await Promise.all(
      entries.map((entry) => {
        const absolute = path.join(directory, entry.name);
        return entry.isDirectory() ? walk(absolute) : Promise.resolve([absolute]);
      }),
    );
    return nested.flat();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function loadRecipeNames(): Promise<string[]> {
  try {
    const raw = await readFile(path.join(root, "content", "curated", "recipes.json"), "utf8");
    const parsed = JSON.parse(raw) as { recipes?: Array<{ name?: string }> } | Array<{ name?: string }>;
    const recipes = Array.isArray(parsed) ? parsed : (parsed.recipes ?? []);
    return recipes.map((recipe) => recipe.name?.trim()).filter((name): name is string => Boolean(name));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

const files = (await Promise.all(scanRoots.map(walk))).flat();
const recipeNames = await loadRecipeNames();
const failures: string[] = [];

for (const file of files) {
  const relative = path.relative(root, file).replaceAll("\\", "/");
  const publicRelative = path.relative(publicRoot, file).replaceAll("\\", "/");

  if (relative.startsWith("public/") && !allowedPublicFiles.has(publicRelative) && !file.endsWith(".enc")) {
    failures.push(`${relative}: public content must be encrypted .enc data`);
  }

  const bytes = await readFile(file);
  const text = bytes.toString("utf8");
  for (const marker of [...forbiddenText, ...recipeNames]) {
    if (marker && text.includes(marker)) failures.push(`${relative}: contains forbidden plaintext marker`);
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Security scan passed: ${files.length} files checked; no recipe plaintext or source tokens found.`);
}
