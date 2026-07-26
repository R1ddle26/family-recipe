export interface SearchableRecipe {
  id: string;
  name: string;
  primaryCategory: string;
  secondaryCategory: string;
  meatType: string | null;
  ingredientNames: string[];
}

function normalize(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("zh-CN").replace(/\s+/g, "");
}

export function searchRecipes<T extends SearchableRecipe>(recipes: T[], query: string): T[] {
  const needle = normalize(query);
  if (!needle) return recipes;

  return recipes.filter((recipe) =>
    normalize(
      [
        recipe.name,
        recipe.primaryCategory,
        recipe.secondaryCategory,
        recipe.meatType ?? "",
        ...recipe.ingredientNames,
      ].join(" "),
    ).includes(needle),
  );
}
