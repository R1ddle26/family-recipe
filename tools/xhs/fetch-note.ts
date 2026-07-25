import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { FavoriteExport, FavoriteIndexItem } from "./export-favorites";
import { runOpenCli } from "./opencli";

interface NoteRow {
  field: string;
  value: string;
}

export interface NoteDetail {
  id: string;
  title: string;
  author: string;
  content: string;
  likes: string;
  collects: string;
  comments: string;
  tags: string[];
}

const FOOD_TITLE_PATTERN =
  /鸡|鸭|鹅|猪|肉|牛|鱼|虾|蟹|花甲|排骨|肥肠|兔|羊|蛋|豆腐|菜|汤|面|粉|饼|饭|粥|甜|奶|糕|司康|吐司|烘焙|烤|煮|炒|蒸|炸|炖|卤|凉拌|做法|食谱|下饭|早餐|晚餐|酱|火锅|黄瓜|土豆|茄子|四季豆|青椒|白菜|萝卜|莴笋|莲藕|冬瓜|南瓜|蘑菇|柠檬|芋|红薯|笋|菌|西兰花|菠菜|西红柿|番茄|韭菜|包子|馒头|饺|抄手|米线|米粉|馄饨|砂锅|香辣|麻辣|藤椒|糖|甜品|慕斯|布丁|蛋糕|烧麦|春卷|开胃|烧烤|空气炸锅/;

export function parseNoteRows(id: string, payload: unknown): NoteDetail {
  const wrapped = payload as { data?: unknown };
  const rows = (Array.isArray(payload) ? payload : wrapped?.data) as NoteRow[] | undefined;
  if (!Array.isArray(rows)) throw new Error("OpenCLI note result is not a field-row array");

  const fields = new Map(rows.map((row) => [String(row.field), String(row.value ?? "")]));
  const title = fields.get("title") ?? "";
  const author = fields.get("author") ?? "";
  if (!title && !author) throw new Error("OpenCLI note result has no visible note content");

  return {
    id,
    title,
    author,
    content: fields.get("content") ?? "",
    likes: fields.get("likes") ?? "0",
    collects: fields.get("collects") ?? "0",
    comments: fields.get("comments") ?? "0",
    tags: (fields.get("tags") ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
  };
}

export async function fetchNoteDetail(item: FavoriteIndexItem): Promise<NoteDetail> {
  const payload = await runOpenCli([
    "xiaohongshu",
    "note",
    item.url,
    "-f",
    "json",
    "--window",
    "background",
  ]);
  return parseNoteRows(item.id, payload);
}

export function selectItems(
  items: readonly FavoriteIndexItem[],
  explicitIds: readonly string[],
  all: boolean,
): FavoriteIndexItem[] {
  if (explicitIds.length > 0) {
    const selected = new Set(explicitIds);
    return items.filter((item) => selected.has(item.id));
  }
  if (all) return [...items];
  return items.filter((item) => FOOD_TITLE_PATTERN.test(item.title));
}

async function main(): Promise<void> {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const indexPath = path.join(projectRoot, "content/private/xhs/favorites-index.json");
  const notesDir = path.join(projectRoot, "content/private/xhs/notes");
  const errorsPath = path.join(projectRoot, "content/private/xhs/fetch-errors.json");
  const favoriteExport = JSON.parse(await readFile(indexPath, "utf8")) as FavoriteExport;
  const all = process.argv.includes("--all");
  const explicitIds = process.argv
    .slice(2)
    .flatMap((argument, index, args) => (argument === "--id" && args[index + 1] ? [args[index + 1]] : []));
  const items = selectItems(favoriteExport.items, explicitIds, all);

  await mkdir(notesDir, { recursive: true });
  const errors: Array<{ id: string; title: string; error: string }> = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    try {
      const detail = await fetchNoteDetail(item);
      await writeFile(
        path.join(notesDir, `${item.id}.json`),
        `${JSON.stringify(detail, null, 2)}\n`,
        "utf8",
      );
    } catch (error) {
      errors.push({ id: item.id, title: item.title, error: (error as Error).message });
    }

    if ((index + 1) % 10 === 0 || index + 1 === items.length) {
      process.stdout.write(`Fetched ${index + 1}/${items.length}; errors=${errors.length}\n`);
    }
  }

  await writeFile(errorsPath, `${JSON.stringify(errors, null, 2)}\n`, "utf8");
  process.stdout.write(`Note detail fetch complete: selected=${items.length} errors=${errors.length}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
