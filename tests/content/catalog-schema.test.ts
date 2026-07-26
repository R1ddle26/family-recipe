import { describe, expect, it } from "vitest";

import { catalogRecipeSchema } from "../../src/content/catalogTypes";

const validRecipe = {
  id: "test-recipe",
  name: "测试菜谱",
  primaryCategory: "素菜",
  secondaryCategory: "全部素菜",
  meatType: null,
  defaultServings: 2,
  summary: "测试摘要",
  coverAsset: "assets/test.webp",
  ingredients: [{ name: "食材", canonicalName: "食材", amount: 1, unit: "份", group: "其他" }],
  steps: [{ order: 1, text: "测试步骤", imageAsset: null }],
  tips: [],
  source: { author: "测试", title: "测试", url: "https://example.com" },
};

describe("catalogRecipeSchema", () => {
  it("accepts a valid catalog recipe", () => {
    expect(catalogRecipeSchema.parse(validRecipe).id).toBe("test-recipe");
  });

  it("rejects traversal paths and mismatched meat scopes", () => {
    expect(() => catalogRecipeSchema.parse({ ...validRecipe, coverAsset: "assets/../private.jpg" })).toThrow();
    expect(() => catalogRecipeSchema.parse({ ...validRecipe, primaryCategory: "荤菜" })).toThrow();
  });
});
