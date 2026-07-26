import { describe, expect, it } from "vitest";

import { aggregateIngredients } from "../../src/features/cart/aggregateIngredients";

const recipes = [
  {
    id: "a",
    name: "土豆烧排骨",
    defaultServings: 2,
    ingredients: [
      { name: "土豆", canonicalName: "土豆", amount: 250, unit: "g", group: "蔬菜" },
      { name: "葱", canonicalName: "葱", amount: null, unit: "适量", group: "调料" },
    ],
  },
  {
    id: "b",
    name: "干锅土豆",
    defaultServings: 2,
    ingredients: [
      { name: "土豆", canonicalName: "土豆", amount: 0.5, unit: "kg", group: "蔬菜" },
      { name: "葱花", canonicalName: "葱", amount: null, unit: "少许", group: "调料" },
    ],
  },
];

describe("aggregateIngredients", () => {
  it("scales servings and combines compatible metric units", () => {
    const rows = aggregateIngredients(
      [
        { recipeId: "a", servings: 4 },
        { recipeId: "b", servings: 2 },
      ],
      recipes,
    );
    expect(rows).toContainEqual(
      expect.objectContaining({ canonicalName: "土豆", amount: 1000, unit: "g" }),
    );
  });

  it("keeps descriptive amounts separate", () => {
    const rows = aggregateIngredients(
      [
        { recipeId: "a", servings: 2 },
        { recipeId: "b", servings: 2 },
      ],
      recipes,
    );
    expect(rows.filter((row) => row.canonicalName === "葱")).toHaveLength(2);
  });

  it("combines the same descriptive amount and keeps all recipe sources", () => {
    const sameAmountRecipes = [
      recipes[0],
      {
        ...recipes[1],
        ingredients: [
          { name: "葱花", canonicalName: "葱", amount: null, unit: "适量", group: "调料" },
        ],
      },
    ];

    const rows = aggregateIngredients(
      [
        { recipeId: "a", servings: 2 },
        { recipeId: "b", servings: 2 },
      ],
      sameAmountRecipes,
    );
    const onion = rows.find((row) => row.canonicalName === "葱");

    expect(onion).toEqual(
      expect.objectContaining({ amount: null, unit: "适量", recipeNames: ["土豆烧排骨", "干锅土豆"] }),
    );
  });
});
