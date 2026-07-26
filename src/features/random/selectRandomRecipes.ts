export interface RandomRecipe {
  id: string;
  primaryCategory: string;
  meatType: string | null;
}

export interface RandomCounts {
  meat: number;
  vegetable: number;
  soup: number;
  dessert: number;
  noodle: number;
}

export interface RandomSelectionInput<T extends RandomRecipe> {
  recipes: T[];
  counts: RandomCounts;
  meatTypes: Set<string>;
  excludedIds: Set<string>;
}

export interface RandomShortage {
  category: string;
  requested: number;
  available: number;
}

function shuffled<T>(items: T[], rng: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function selectRandomRecipes<T extends RandomRecipe>(
  input: RandomSelectionInput<T>,
  rng: () => number = Math.random,
): { items: T[]; shortages: RandomShortage[] } {
  const available = input.recipes.filter((recipe) => !input.excludedIds.has(recipe.id));
  const requests = [
    {
      category: "荤菜",
      count: input.counts.meat,
      matches: (recipe: T) =>
        recipe.primaryCategory === "荤菜" &&
        recipe.meatType !== null &&
        input.meatTypes.has(recipe.meatType),
    },
    { category: "素菜", count: input.counts.vegetable, matches: (recipe: T) => recipe.primaryCategory === "素菜" },
    { category: "汤", count: input.counts.soup, matches: (recipe: T) => recipe.primaryCategory === "汤" },
    { category: "甜品", count: input.counts.dessert, matches: (recipe: T) => recipe.primaryCategory === "甜品" },
    { category: "面食", count: input.counts.noodle, matches: (recipe: T) => recipe.primaryCategory === "面食" },
  ];

  const items: T[] = [];
  const shortages: RandomShortage[] = [];
  for (const request of requests) {
    const pool = shuffled(available.filter(request.matches), rng);
    items.push(...pool.slice(0, request.count));
    if (pool.length < request.count) {
      shortages.push({ category: request.category, requested: request.count, available: pool.length });
    }
  }
  return { items, shortages };
}
