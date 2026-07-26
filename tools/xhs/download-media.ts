import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { FavoriteReview } from "../../src/content/schema";
import type { FavoriteExport, FavoriteIndexItem } from "./export-favorites";
import { runOpenCli } from "./opencli";

export function selectDownloadItems(
  favorites: readonly FavoriteIndexItem[],
  reviews: readonly FavoriteReview[],
): FavoriteIndexItem[] {
  const selectedIds = new Set(
    reviews
      .filter((review) => review.status === "recipe" || review.status === "collection")
      .map((review) => review.id),
  );
  return favorites.filter((favorite) => selectedIds.has(favorite.id));
}

async function directoryHasFiles(directory: string): Promise<boolean> {
  try {
    return (await readdir(directory)).length > 0;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

async function main(): Promise<void> {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const privateRoot = path.resolve(projectRoot, "content/private");
  const mediaRoot = path.resolve(privateRoot, "assets/original");
  if (!mediaRoot.startsWith(`${privateRoot}${path.sep}`)) {
    throw new Error("Resolved media path escaped content/private");
  }

  const index = JSON.parse(
    await readFile(path.join(privateRoot, "xhs/favorites-index.json"), "utf8"),
  ) as FavoriteExport;
  const reviews = JSON.parse(
    await readFile(path.join(privateRoot, "xhs/reviews.json"), "utf8"),
  ) as FavoriteReview[];
  const items = selectDownloadItems(index.items, reviews);
  const force = process.argv.includes("--force");
  const errors: Array<{ id: string; title: string; error: string }> = [];
  let skipped = 0;

  await mkdir(mediaRoot, { recursive: true });
  for (let indexPosition = 0; indexPosition < items.length; indexPosition += 1) {
    const item = items[indexPosition];
    const noteDirectory = path.resolve(mediaRoot, item.id);
    if (!noteDirectory.startsWith(`${mediaRoot}${path.sep}`)) {
      throw new Error(`Unsafe note directory for ${item.id}`);
    }

    if (!force && (await directoryHasFiles(noteDirectory))) {
      skipped += 1;
      continue;
    }

    try {
      await runOpenCli([
        "xiaohongshu",
        "download",
        item.url,
        "--output",
        mediaRoot,
        "-f",
        "json",
        "--window",
        "background",
      ]);
    } catch (error) {
      errors.push({ id: item.id, title: item.title, error: (error as Error).message });
    }

    if ((indexPosition + 1) % 5 === 0 || indexPosition + 1 === items.length) {
      process.stdout.write(
        `Media ${indexPosition + 1}/${items.length}; skipped=${skipped}; errors=${errors.length}\n`,
      );
    }
  }

  await writeFile(
    path.join(privateRoot, "xhs/media-errors.json"),
    `${JSON.stringify(errors, null, 2)}\n`,
    "utf8",
  );
  process.stdout.write(
    `Media download complete: selected=${items.length} skipped=${skipped} errors=${errors.length}\n`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
