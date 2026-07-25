import { describe, expect, it } from "vitest";

import { recipeSchema } from "../../src/content/schema";

describe("recipeSchema", () => {
  it("accepts a complete attributed recipe", () => {
    const result = recipeSchema.safeParse({
      id: "mapo-tofu",
      name: "麻婆豆腐",
      primaryCategory: "荤菜",
      secondaryCategory: "猪",
      meatType: "猪",
      defaultServings: 2,
      summary: "麻辣鲜香的家常川菜",
      coverAsset: "recipes/mapo-tofu/cover.webp",
      ingredients: [
        {
          name: "豆腐",
          canonicalName: "豆腐",
          amount: 400,
          unit: "g",
          group: "豆制品",
        },
        {
          name: "肉末",
          canonicalName: "猪肉末",
          amount: null,
          unit: "适量",
          group: "肉类",
        },
      ],
      steps: [
        {
          order: 1,
          text: "豆腐切块，焯水后沥干。",
          imageAsset: null,
        },
      ],
      tips: [],
      source: {
        platform: "xiaohongshu",
        author: "示例作者",
        title: "示例收藏",
        url: "https://www.xiaohongshu.com/explore/000000000000000000000000",
        accessedAt: "2026-07-26",
      },
    });

    expect(result.success).toBe(true);
  });

  it("rejects unattributed or step-less records", () => {
    expect(recipeSchema.safeParse({ id: "broken", name: "缺失菜谱" }).success).toBe(false);
  });
});
