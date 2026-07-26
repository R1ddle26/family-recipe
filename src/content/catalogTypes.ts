export type PrimaryCategory = "素菜" | "荤菜" | "甜品" | "面食" | "汤";

export interface CatalogIngredient {
  name: string;
  canonicalName: string;
  amount: number | null;
  unit: string;
  group: string;
}

export interface CatalogStep {
  order: number;
  text: string;
  imageAsset: string | null;
}

export interface CatalogRecipe {
  id: string;
  name: string;
  primaryCategory: PrimaryCategory;
  secondaryCategory: string;
  meatType: string | null;
  defaultServings: number;
  summary: string;
  coverAsset: string;
  ingredients: CatalogIngredient[];
  steps: CatalogStep[];
  tips: string[];
  source: { author: string; title: string; url: string };
}
