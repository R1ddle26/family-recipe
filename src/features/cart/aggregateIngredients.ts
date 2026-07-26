export interface CartEntry {
  recipeId: string;
  servings: number;
}

export interface AggregationIngredient {
  name: string;
  canonicalName: string;
  amount: number | null;
  unit: string;
  group: string;
}

export interface AggregationRecipe {
  id: string;
  name: string;
  defaultServings: number;
  ingredients: AggregationIngredient[];
}

export interface ShoppingRow {
  canonicalName: string;
  displayName: string;
  amount: number | null;
  unit: string;
  group: string;
  recipeNames: string[];
}

const conversion: Record<string, { base: string; factor: number }> = {
  kg: { base: "g", factor: 1000 },
  g: { base: "g", factor: 1 },
  L: { base: "ml", factor: 1000 },
  l: { base: "ml", factor: 1000 },
  ml: { base: "ml", factor: 1 },
};

export function aggregateIngredients(
  cart: CartEntry[],
  recipes: AggregationRecipe[],
): ShoppingRow[] {
  const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const rows = new Map<string, ShoppingRow>();

  for (const entry of cart) {
    const recipe = recipeById.get(entry.recipeId);
    if (!recipe) continue;
    const scale = entry.servings / recipe.defaultServings;

    for (const ingredient of recipe.ingredients) {
      const metric = ingredient.amount === null ? undefined : conversion[ingredient.unit];
      const unit = metric?.base ?? ingredient.unit;
      const amount =
        ingredient.amount === null ? null : ingredient.amount * scale * (metric?.factor ?? 1);
      const key = `${ingredient.canonicalName}\u0000${unit}`;
      const existing = rows.get(key);

      if (existing && existing.amount !== null && amount !== null) {
        existing.amount += amount;
        if (!existing.recipeNames.includes(recipe.name)) existing.recipeNames.push(recipe.name);
      } else if (existing && existing.amount === null && amount === null) {
        if (!existing.recipeNames.includes(recipe.name)) existing.recipeNames.push(recipe.name);
      } else {
        rows.set(key, {
          canonicalName: ingredient.canonicalName,
          displayName: ingredient.name,
          amount,
          unit,
          group: ingredient.group,
          recipeNames: [recipe.name],
        });
      }
    }
  }

  return [...rows.values()].sort((a, b) =>
    `${a.group}${a.canonicalName}`.localeCompare(`${b.group}${b.canonicalName}`, "zh-CN"),
  );
}
