import { describe, expect, it } from "vitest";

import { selectRandomRecipes } from "../../src/features/random/selectRandomRecipes";

const recipes = [
  { id: "pork-1", primaryCategory: "荤菜", meatType: "猪" },
  { id: "beef-1", primaryCategory: "荤菜", meatType: "牛" },
  { id: "chicken-1", primaryCategory: "荤菜", meatType: "鸡" },
  { id: "veg-1", primaryCategory: "素菜", meatType: null },
  { id: "soup-1", primaryCategory: "汤", meatType: null },
];

describe("selectRandomRecipes", () => {
  it("honors meat total, checked ranges, and cart exclusions", () => {
    const result = selectRandomRecipes(
      {
        recipes,
        counts: { meat: 2, vegetable: 1, soup: 1, dessert: 0, noodle: 0 },
        meatTypes: new Set(["猪", "牛"]),
        excludedIds: new Set(["pork-1"]),
      },
      () => 0.5,
    );

    expect(result.items.map((item) => item.id)).toEqual(["beef-1", "veg-1", "soup-1"]);
    expect(result.shortages).toEqual([{ category: "荤菜", requested: 2, available: 1 }]);
  });

  it("never selects duplicates", () => {
    const result = selectRandomRecipes(
      {
        recipes,
        counts: { meat: 2, vegetable: 1, soup: 0, dessert: 0, noodle: 0 },
        meatTypes: new Set(["猪", "牛", "鸡"]),
        excludedIds: new Set(),
      },
      () => 0.25,
    );
    expect(new Set(result.items.map((item) => item.id)).size).toBe(result.items.length);
  });
});
