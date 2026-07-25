import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  favoriteReviewSchema,
  favoriteReviewStatusSchema,
  type FavoriteReview,
  type FavoriteReviewStatus,
} from "../../src/content/schema";
import type { FavoriteExport, FavoriteIndexItem } from "./export-favorites";

export interface ReviewSummary {
  total: number;
  pending: number;
  recipe: number;
  collection: number;
  "non-recipe": number;
  unavailable: number;
}

export function buildReviewQueue(
  favorites: readonly FavoriteIndexItem[],
  existing: readonly FavoriteReview[],
): FavoriteReview[] {
  const existingById = new Map(existing.map((review) => [review.id, review]));

  return favorites.map((favorite) => {
    const previous = existingById.get(favorite.id);
    if (previous) {
      return favoriteReviewSchema.parse({
        ...previous,
        title: favorite.title,
        author: favorite.author,
        url: favorite.url,
      });
    }

    return favoriteReviewSchema.parse({
      id: favorite.id,
      title: favorite.title,
      author: favorite.author,
      url: favorite.url,
      status: "pending",
    });
  });
}

export function summarizeReviews(reviews: readonly FavoriteReview[]): ReviewSummary {
  const summary: ReviewSummary = {
    total: reviews.length,
    pending: 0,
    recipe: 0,
    collection: 0,
    "non-recipe": 0,
    unavailable: 0,
  };

  for (const review of reviews) summary[review.status] += 1;
  return summary;
}

export interface DecisionSets {
  recipe: string[];
  collection: string[];
}

export function applyDecisionSets(
  reviews: readonly FavoriteReview[],
  decisions: DecisionSets,
): FavoriteReview[] {
  const recipeIds = new Set(decisions.recipe);
  const collectionIds = new Set(decisions.collection);
  const overlap = decisions.recipe.filter((id) => collectionIds.has(id));
  if (overlap.length > 0) throw new Error(`Decision ids overlap: ${overlap.join(", ")}`);

  const knownIds = new Set(reviews.map((review) => review.id));
  const unknownIds = [...recipeIds, ...collectionIds].filter((id) => !knownIds.has(id));
  if (unknownIds.length > 0) throw new Error(`Unknown decision ids: ${unknownIds.join(", ")}`);

  const reviewedAt = new Date().toISOString();
  return reviews.map((review) => {
    const status = recipeIds.has(review.id)
      ? "recipe"
      : collectionIds.has(review.id)
        ? "collection"
        : "non-recipe";
    const reason =
      status === "recipe"
        ? "正文或媒体明确展示具体菜品及做法"
        : status === "collection"
          ? "收藏包含多道独立菜品，需要拆分"
          : "标题与正文属于非菜谱内容、测评或通用知识";
    return favoriteReviewSchema.parse({ ...review, status, reason, reviewedAt });
  });
}

export function markReview(
  reviews: readonly FavoriteReview[],
  id: string,
  status: FavoriteReviewStatus,
  reason: string,
): FavoriteReview[] {
  let found = false;
  const next = reviews.map((review) => {
    if (review.id !== id) return review;
    found = true;
    return favoriteReviewSchema.parse({
      ...review,
      status,
      reason,
      reviewedAt: new Date().toISOString(),
    });
  });

  if (!found) throw new Error(`Unknown favorite id: ${id}`);
  return next;
}

async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await readFile(filePath, "utf8")) as T;
}

async function readReviewsIfPresent(filePath: string): Promise<FavoriteReview[]> {
  try {
    const raw = await readJson<unknown[]>(filePath);
    return raw.map((review) => favoriteReviewSchema.parse(review));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeReviewsAtomically(filePath: string, reviews: readonly FavoriteReview[]): Promise<void> {
  const temporaryPath = `${filePath}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(reviews, null, 2)}\n`, "utf8");
  await rename(temporaryPath, filePath);
}

function printSummary(summary: ReviewSummary): void {
  process.stdout.write(
    `total=${summary.total} pending=${summary.pending} recipe=${summary.recipe} collection=${summary.collection} non-recipe=${summary["non-recipe"]} unavailable=${summary.unavailable}\n`,
  );
}

async function main(): Promise<void> {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const indexPath = path.join(projectRoot, "content/private/xhs/favorites-index.json");
  const reviewsPath = path.join(projectRoot, "content/private/xhs/reviews.json");
  const favoriteExport = await readJson<FavoriteExport>(indexPath);
  let reviews = buildReviewQueue(favoriteExport.items, await readReviewsIfPresent(reviewsPath));
  await writeReviewsAtomically(reviewsPath, reviews);

  const args = process.argv.slice(2);
  if (args.includes("--summary") || args.length === 0) {
    printSummary(summarizeReviews(reviews));
    return;
  }

  if (args.includes("--next")) {
    const next = reviews.find((review) => review.status === "pending");
    process.stdout.write(next ? `${JSON.stringify(next, null, 2)}\n` : "No pending favorites\n");
    return;
  }

  const applyFileIndex = args.indexOf("--apply-file");
  if (applyFileIndex >= 0) {
    const inputPath = args[applyFileIndex + 1];
    if (!inputPath) throw new Error("--apply-file requires a JSON path");
    const decisions = await readJson<DecisionSets>(path.resolve(projectRoot, inputPath));
    reviews = applyDecisionSets(reviews, decisions);
    await writeReviewsAtomically(reviewsPath, reviews);
    printSummary(summarizeReviews(reviews));
    return;
  }

  const markIndex = args.indexOf("--mark");
  const reasonIndex = args.indexOf("--reason");
  if (markIndex >= 0) {
    const id = args[markIndex + 1];
    const status = favoriteReviewStatusSchema.parse(args[markIndex + 2]);
    const reason = reasonIndex >= 0 ? args.slice(reasonIndex + 1).join(" ").trim() : "";
    if (!id || !reason) throw new Error("--mark requires id, status, and --reason text");
    reviews = markReview(reviews, id, status, reason);
    await writeReviewsAtomically(reviewsPath, reviews);
    printSummary(summarizeReviews(reviews));
    return;
  }

  throw new Error(
    "Use --summary, --next, --apply-file <path>, or --mark <id> <status> --reason <text>",
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
