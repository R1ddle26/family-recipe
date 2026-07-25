import { z } from "zod";

export const primaryCategorySchema = z.enum(["素菜", "荤菜", "甜品", "面食", "汤"]);

export const meatTypeSchema = z.enum([
  "鸡",
  "鸭",
  "鹅",
  "猪",
  "牛",
  "羊",
  "兔",
  "鱼",
  "虾",
  "花甲",
  "蟹",
  "其他海鲜",
]);

export const ingredientGroupSchema = z.enum([
  "肉类",
  "蔬菜",
  "豆制品",
  "主食",
  "调料",
  "其他",
]);

export const ingredientSchema = z.object({
  name: z.string().trim().min(1),
  canonicalName: z.string().trim().min(1),
  amount: z.number().positive().nullable(),
  unit: z.string().trim().min(1),
  group: ingredientGroupSchema,
  note: z.string().trim().min(1).optional(),
});

export const recipeStepSchema = z.object({
  order: z.number().int().positive(),
  text: z.string().trim().min(1),
  imageAsset: z.string().trim().min(1).nullable(),
  duration: z.string().trim().min(1).optional(),
  heat: z.string().trim().min(1).optional(),
});

export const recipeSourceSchema = z.object({
  platform: z.string().trim().min(1),
  author: z.string().trim().min(1),
  title: z.string().trim().min(1),
  url: z.string().url(),
  accessedAt: z.iso.date(),
  alternates: z
    .array(
      z.object({
        platform: z.string().trim().min(1),
        author: z.string().trim().min(1),
        title: z.string().trim().min(1),
        url: z.string().url(),
      }),
    )
    .optional(),
});

export const recipeSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    name: z.string().trim().min(1),
    primaryCategory: primaryCategorySchema,
    secondaryCategory: z.string().trim().min(1),
    meatType: meatTypeSchema.nullable(),
    defaultServings: z.number().int().positive(),
    summary: z.string().trim().min(1),
    coverAsset: z.string().trim().min(1),
    ingredients: z.array(ingredientSchema).min(1),
    steps: z.array(recipeStepSchema).min(1),
    tips: z.array(z.string().trim().min(1)),
    source: recipeSourceSchema,
  })
  .superRefine((recipe, context) => {
    const orders = recipe.steps.map((step) => step.order);
    if (new Set(orders).size !== orders.length) {
      context.addIssue({
        code: "custom",
        path: ["steps"],
        message: "步骤序号不能重复",
      });
    }

    if (recipe.primaryCategory === "荤菜" && recipe.meatType === null) {
      context.addIssue({
        code: "custom",
        path: ["meatType"],
        message: "荤菜必须指定肉类范围",
      });
    }

    if (recipe.primaryCategory !== "荤菜" && recipe.meatType !== null) {
      context.addIssue({
        code: "custom",
        path: ["meatType"],
        message: "非荤菜不应设置肉类范围",
      });
    }
  });

export const favoriteReviewStatusSchema = z.enum([
  "pending",
  "recipe",
  "collection",
  "non-recipe",
  "unavailable",
]);

export const favoriteReviewSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  author: z.string(),
  url: z.string().url(),
  status: favoriteReviewStatusSchema,
  reason: z.string().trim().min(1).optional(),
  reviewedAt: z.iso.datetime().optional(),
});

export type PrimaryCategory = z.infer<typeof primaryCategorySchema>;
export type MeatType = z.infer<typeof meatTypeSchema>;
export type IngredientGroup = z.infer<typeof ingredientGroupSchema>;
export type Ingredient = z.infer<typeof ingredientSchema>;
export type RecipeStep = z.infer<typeof recipeStepSchema>;
export type RecipeSource = z.infer<typeof recipeSourceSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
export type FavoriteReviewStatus = z.infer<typeof favoriteReviewStatusSchema>;
export type FavoriteReview = z.infer<typeof favoriteReviewSchema>;
