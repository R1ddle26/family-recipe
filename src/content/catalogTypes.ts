import { z } from "zod";

export const primaryCategories = ["素菜", "荤菜", "甜品", "面食", "汤"] as const;
export const primaryCategorySchema = z.enum(primaryCategories);

const assetPathSchema = z.string().regex(/^assets\/[a-zA-Z0-9._/-]+$/).refine(
  (value) => !value.includes(".."),
  "Asset paths cannot traverse directories",
);

export const catalogIngredientSchema = z.object({
  name: z.string().trim().min(1),
  canonicalName: z.string().trim().min(1),
  amount: z.number().positive().nullable(),
  unit: z.string().trim().min(1),
  group: z.string().trim().min(1),
});

export const catalogStepSchema = z.object({
  order: z.number().int().positive(),
  text: z.string().trim().min(1),
  imageAsset: assetPathSchema.nullable(),
});

export const catalogRecipeSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1),
  primaryCategory: primaryCategorySchema,
  secondaryCategory: z.string().trim().min(1),
  meatType: z.string().trim().min(1).nullable(),
  defaultServings: z.number().int().positive().max(100),
  summary: z.string().trim().min(1),
  coverAsset: assetPathSchema,
  ingredients: z.array(catalogIngredientSchema).min(1),
  steps: z.array(catalogStepSchema).min(1),
  tips: z.array(z.string().trim().min(1)),
  source: z.object({
    author: z.string().trim().min(1),
    title: z.string().trim().min(1),
    url: z.url(),
    accessedAt: z.iso.date().optional(),
  }),
}).superRefine((recipe, context) => {
  if ((recipe.primaryCategory === "荤菜") !== (recipe.meatType !== null)) {
    context.addIssue({ code: "custom", path: ["meatType"], message: "Meat scope must match category" });
  }
});

export const catalogSchema = z.array(catalogRecipeSchema).min(1).max(120);

export type PrimaryCategory = z.infer<typeof primaryCategorySchema>;
export type CatalogIngredient = z.infer<typeof catalogIngredientSchema>;
export type CatalogStep = z.infer<typeof catalogStepSchema>;
export type CatalogRecipe = z.infer<typeof catalogRecipeSchema>;
