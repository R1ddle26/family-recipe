import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { buildSecureArchive } from "../../tools/security/encrypt-content";

describe("buildSecureArchive", () => {
  it("publishes ciphertext without plaintext recipe names", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "family-recipe-secure-"));
    const assets = path.join(root, "assets");
    const output = path.join(root, "secure");
    await mkdir(assets);
    await writeFile(path.join(assets, "cover.webp"), new Uint8Array([1, 2, 3]));
    const recipes = [{ id: "test", name: "秘密菜名", coverAsset: "assets/cover.webp", steps: [] }];

    await buildSecureArchive({ recipes, assetsRoot: assets, outputRoot: output, password: "a secure local family password", iterations: 1_000 });

    const manifest = JSON.parse(await readFile(path.join(output, "manifest.json"), "utf8"));
    expect(manifest.recipeCount).toBe(1);
    expect(Object.keys(manifest.assets)).toHaveLength(1);
    expect(Object.keys(manifest.assets)[0]).not.toContain("cover.webp");
    const files = await readdir(output);
    const combined = (await Promise.all(files.map((file) => readFile(path.join(output, file), "utf8")))).join("\n");
    expect(combined).not.toContain("秘密菜名");
  });
});
