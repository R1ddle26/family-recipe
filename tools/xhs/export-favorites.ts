import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { z } from "zod";

import { runOpenCli } from "./opencli";

const favoriteItemSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{24}$/i),
  title: z.string(),
  author: z.string(),
  type: z.string(),
  cover: z.string(),
  url: z.string().url(),
  xsecToken: z.string().min(1, "access token is required"),
});

const snapshotInputSchema = z.object({
  declaredCount: z.number().int().nonnegative(),
  notes: z.array(z.unknown()),
});

export type FavoriteIndexItem = z.infer<typeof favoriteItemSchema>;

export interface FavoriteExport {
  declaredCount: number;
  accessibleCount: number;
  capturedAt: string;
  items: FavoriteIndexItem[];
}

const PROFILE_URL =
  "https://www.xiaohongshu.com/user/profile/5cfbd10d000000001101dc40?tab=fav&subTab=note";
const SESSION = "family_recipe_capture";

const READ_SNAPSHOT_SCRIPT = `(() => {
  const user = window.__INITIAL_STATE__?.user;
  const noteGroups = user?.notes?._value ?? user?.notes ?? [];
  const queryGroups = user?.noteQueries?._value ?? user?.noteQueries ?? [];
  const notes = noteGroups[1]?._value ?? noteGroups[1] ?? [];
  const query = queryGroups[1]?._value ?? queryGroups[1] ?? {};
  const activeText = document.getElementsByClassName('tab-content-item')[1]?.innerText ?? '';
  const countMatch = activeText.match(/笔记・(\\d+)/);
  const mapped = notes.map((value) => {
    const item = value?._value ?? value;
    const card = item.noteCard?._value ?? item.noteCard ?? {};
    const cardUser = card.user?._value ?? card.user ?? {};
    const cover = card.cover?._value ?? card.cover ?? {};
    const id = item.id ?? card.noteId ?? '';
    const xsecToken = item.xsecToken ?? card.xsecToken ?? '';
    return {
      id,
      title: card.displayTitle ?? '',
      author: cardUser.nickname ?? '',
      type: card.type ?? '',
      cover: cover.urlDefault ?? cover.urlPre ?? '',
      url: id && xsecToken
        ? 'https://www.xiaohongshu.com/explore/' + id + '?xsec_token=' + encodeURIComponent(xsecToken) + '&xsec_source=pc_collect'
        : '',
      xsecToken,
    };
  });
  return {
    declaredCount: Number(countMatch?.[1] ?? 0),
    hasMore: Boolean(query.hasMore),
    cursor: query.cursor ?? '',
    notes: mapped,
  };
})()`;

const LOAD_NEXT_SCRIPT = `(async () => {
  const user = window.__INITIAL_STATE__?.user;
  const getNotes = () => {
    const groups = user?.notes?._value ?? user?.notes ?? [];
    return groups[1]?._value ?? groups[1] ?? [];
  };
  const getQuery = () => {
    const groups = user?.noteQueries?._value ?? user?.noteQueries ?? [];
    return groups[1]?._value ?? groups[1] ?? {};
  };
  const container = document.getElementsByClassName('tab-content-item')[1];
  const before = getNotes().length;
  if (!container || !getQuery().hasMore) return { before, after: before, hasMore: false };
  container.scrollTop = 0;
  container.dispatchEvent(new Event('scroll', { bubbles: true }));
  window.dispatchEvent(new Event('scroll'));
  await new Promise((resolve) => setTimeout(resolve, 350));
  container.scrollTop = container.scrollHeight;
  container.dispatchEvent(new Event('scroll', { bubbles: true }));
  window.dispatchEvent(new Event('scroll'));
  let after = before;
  for (let attempt = 0; attempt < 40 && after === before; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    after = getNotes().length;
  }
  const query = getQuery();
  return { before, after, hasMore: Boolean(query.hasMore), cursor: query.cursor ?? '' };
})()`;

export function parseFavoriteSnapshot(input: unknown): FavoriteExport {
  const parsed = snapshotInputSchema.parse(input);
  const seen = new Set<string>();
  const items: FavoriteIndexItem[] = [];

  for (const rawItem of parsed.notes) {
    const item = favoriteItemSchema.parse(rawItem);
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
  }

  return {
    declaredCount: parsed.declaredCount,
    accessibleCount: items.length,
    capturedAt: new Date().toISOString(),
    items,
  };
}

interface BrowserSnapshot {
  declaredCount: number;
  hasMore: boolean;
  cursor: string;
  notes: unknown[];
}

async function readBrowserSnapshot(): Promise<BrowserSnapshot> {
  return (await runOpenCli(["browser", SESSION, "eval", READ_SNAPSHOT_SCRIPT])) as BrowserSnapshot;
}

export async function exportFavorites(outputPath: string): Promise<FavoriteExport> {
  await runOpenCli(["browser", SESSION, "open", PROFILE_URL, "--window", "background"]);

  let stableAttempts = 0;
  let snapshot = await readBrowserSnapshot();
  while (snapshot.hasMore) {
    const progress = (await runOpenCli([
      "browser",
      SESSION,
      "eval",
      LOAD_NEXT_SCRIPT,
    ])) as { before: number; after: number; hasMore: boolean };

    stableAttempts = progress.after > progress.before ? 0 : stableAttempts + 1;
    snapshot = await readBrowserSnapshot();
    if (stableAttempts >= 3 && snapshot.hasMore) {
      throw new Error(
        `Favorite pagination stalled at ${snapshot.notes.length} accessible notes while hasMore=true`,
      );
    }
  }

  const result = parseFavoriteSnapshot(snapshot);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  return result;
}

async function main(): Promise<void> {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const outputPath = path.join(projectRoot, "content/private/xhs/favorites-index.json");
  const result = await exportFavorites(outputPath);
  process.stdout.write(
    `Favorite export complete: declared=${result.declaredCount} accessible=${result.accessibleCount}\n`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}

