import { describe, expect, it } from "vitest";

import { searchRecipes } from "../../src/features/catalog/search";

const recipes = [
  {
    id: "dry-pot-potato",
    name: "测试素菜一号",
    primaryCategory: "素菜",
    secondaryCategory: "全部素菜",
    meatType: null,
    ingredientNames: ["土豆", "干辣椒"],
  },
  {
    id: "pepper-beef",
    name: "测试荤菜二号",
    primaryCategory: "荤菜",
    secondaryCategory: "牛肉",
    meatType: "牛",
    ingredientNames: ["牛肉", "青椒", "红椒"],
  },
];

describe("searchRecipes", () => {
  it("matches recipe names, ingredients and categories", () => {
    expect(searchRecipes(recipes, "土豆").map((item) => item.id)).toEqual([
      "dry-pot-potato",
    ]);
    expect(searchRecipes(recipes, "牛肉").map((item) => item.id)).toEqual([
      "pepper-beef",
    ]);
  });

  it("ignores spaces and letter case", () => {
    expect(searchRecipes(recipes, " PEPPER ").map((item) => item.id)).toEqual([]);
    expect(searchRecipes(recipes, "  测试 荤菜  ").map((item) => item.id)).toEqual([
      "pepper-beef",
    ]);
  });
});
