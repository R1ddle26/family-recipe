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
    const recipes = [{
      id: "test",
      name: "测试菜名",
      primaryCategory: "素菜",
      secondaryCategory: "全部素菜",
      meatType: null,
      defaultServings: 2,
      summary: "仅用于加密测试",
      coverAsset: "assets/cover.webp",
      ingredients: [{ name: "测试食材", canonicalName: "测试食材", amount: 1, unit: "份", group: "其他" }],
      steps: [{ order: 1, text: "完成测试步骤", imageAsset: null }],
      tips: [],
      source: { author: "测试作者", title: "测试来源", url: "https://example.com", accessedAt: "2026-07-26" },
    }];

    await buildSecureArchive({ recipes, assetsRoot: assets, outputRoot: output, password: "a secure local family password", iterations: 1_000 });

    const manifest = JSON.parse(await readFile(path.join(output, "manifest.json"), "utf8"));
    expect(manifest.recipeCount).toBe(1);
    expect(Object.keys(manifest.assets)).toHaveLength(1);
    expect(Object.keys(manifest.assets)[0]).not.toContain("cover.webp");
    const files = await readdir(output);
    const combined = (await Promise.all(files.map((file) => readFile(path.join(output, file), "utf8")))).join("\n");
    expect(combined).not.toContain("测试菜名");
  });
});
