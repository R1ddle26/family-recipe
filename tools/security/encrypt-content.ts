import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  bytesToBase64Url,
  deriveContentKey,
  digestAssetKey,
  encryptPayload,
  type SecureManifest,
} from "../../src/security/cryptoFormat";
import { catalogSchema } from "../../src/content/catalogTypes";

interface ArchiveRecipe {
  id: string;
  name: string;
  coverAsset: string;
  steps: Array<{ imageAsset?: string | null }>;
  [key: string]: unknown;
}

export interface BuildSecureArchiveOptions {
  recipes: ArchiveRecipe[];
  assetsRoot: string;
  outputRoot: string;
  password: string;
  iterations?: number;
}

function safeMime(file: string): string {
  const extension = path.extname(file).toLowerCase();
  if (extension === ".webp") return "image/webp";
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".png") return "image/png";
  return "application/octet-stream";
}

async function digestName(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", copy.buffer));
  return `${bytesToBase64Url(digest).slice(0, 36)}.enc`;
}

export async function buildSecureArchive(options: BuildSecureArchiveOptions): Promise<SecureManifest> {
  if (options.password.length < 16) throw new Error("RECIPE_SITE_PASSWORD must contain at least 16 characters");
  const recipes = catalogSchema.parse(options.recipes);
  const outputRoot = path.resolve(options.outputRoot);
  const parent = path.dirname(outputRoot);
  if (path.basename(outputRoot) !== "secure" && !outputRoot.includes(`${path.sep}.tmp${path.sep}`)) {
    throw new Error("Encrypted output must be a secure or .tmp directory");
  }
  if (!outputRoot.startsWith(`${parent}${path.sep}`)) throw new Error("Unsafe encrypted output path");

  await rm(outputRoot, { recursive: true, force: true });
  await mkdir(outputRoot, { recursive: true });
  const iterations = options.iterations ?? 600_000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveContentKey(options.password, salt, iterations);
  const encoder = new TextEncoder();

  const verifierEnvelope = await encryptPayload(encoder.encode("family-recipe-verifier-v1"), key, "text/plain");
  const catalogEnvelope = await encryptPayload(encoder.encode(JSON.stringify(recipes)), key, "application/json");
  await writeFile(path.join(outputRoot, "verifier.enc"), JSON.stringify(verifierEnvelope), "utf8");
  await writeFile(path.join(outputRoot, "catalog.enc"), JSON.stringify(catalogEnvelope), "utf8");

  const referencedAssets = new Set<string>();
  for (const recipe of recipes) {
    referencedAssets.add(recipe.coverAsset);
    for (const step of recipe.steps) if (step.imageAsset) referencedAssets.add(step.imageAsset);
  }

  const assetMap: Record<string, string> = {};
  for (const logicalPath of [...referencedAssets].sort()) {
    const relative = logicalPath.replace(/^assets\//, "");
    const input = path.resolve(options.assetsRoot, relative);
    if (!input.startsWith(`${path.resolve(options.assetsRoot)}${path.sep}`)) throw new Error(`Unsafe asset path: ${logicalPath}`);
    const bytes = new Uint8Array(await readFile(input));
    const envelope = await encryptPayload(bytes, key, safeMime(input));
    const serialized = encoder.encode(JSON.stringify(envelope));
    const filename = await digestName(serialized);
    await writeFile(path.join(outputRoot, filename), serialized);
    assetMap[await digestAssetKey(logicalPath)] = filename;
  }

  const buildId = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(12)));
  const manifest: SecureManifest = {
    version: 1,
    buildId,
    kdf: { algorithm: "PBKDF2", hash: "SHA-256", iterations, salt: bytesToBase64Url(salt) },
    verifier: "verifier.enc",
    catalog: "catalog.enc",
    assets: assetMap,
    recipeCount: recipes.length,
  };
  await writeFile(path.join(outputRoot, "manifest.json"), `${JSON.stringify(manifest)}\n`, "utf8");
  return manifest;
}

async function main(): Promise<void> {
  const password = process.env.RECIPE_SITE_PASSWORD ?? "";
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const recipes = JSON.parse(await readFile(path.join(projectRoot, "content/curated/recipes.json"), "utf8")) as ArchiveRecipe[];
  const manifest = await buildSecureArchive({
    recipes,
    assetsRoot: path.join(projectRoot, "content/curated/assets"),
    outputRoot: path.join(projectRoot, "public/secure"),
    password,
  });
  const files = await readdir(path.join(projectRoot, "public/secure"));
  process.stdout.write(`Encrypted ${manifest.recipeCount} recipes and ${Object.keys(manifest.assets).length} assets into ${files.length} files\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
