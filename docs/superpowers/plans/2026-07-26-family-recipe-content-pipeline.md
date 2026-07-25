# Family Recipe Content Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a repeatable, local-only pipeline that audits every accessible Xiaohongshu favorite, splits recipe collections into independent dishes, supplements Sichuan recipes, and produces a validated plaintext dataset of at most 119 recipes for later encryption.

**Architecture:** OpenCLI supplies the authenticated favorite index and note details. Private source data lives under ignored directories, while committed TypeScript tools transform it into a normalized recipe model and optimized images. A validation report is the gate between content work and the web application.

**Tech Stack:** Node.js 24, TypeScript, Zod, Vitest, Sharp, OpenCLI 1.8+, Agent Reach, optional imagegen for supplementary food images.

## Global Constraints

- Inspect all 217 currently accessible favorites and retry the 294-versus-217 discrepancy before finalizing content.
- Include every accessible favorite that is genuinely a recipe; split every multi-recipe collection into independent dishes.
- Keep the final dataset at 119 recipes or fewer, with favorites taking precedence over supplements.
- Favor chicken, pork, beef, fish, shrimp, and other meat dishes when adding public Sichuan recipes.
- Never invent numeric quantities; preserve `适量` or `少许` when the source is imprecise.
- Every recipe must include author/source attribution and the original URL.
- Never commit Xiaohongshu cookies, xsec tokens, plaintext recipe data, or plaintext images.
- Use `npm.cmd` and `npx.cmd` on this Windows machine because PowerShell script execution blocks `npm.ps1`.

---

## File Map

- `.gitignore`: hard boundary preventing private data and secrets from entering Git.
- `package.json`, `tsconfig.json`, `vitest.config.ts`: shared toolchain used by all three plans.
- `src/content/schema.ts`: canonical recipe, ingredient, source, and review schemas.
- `src/content/normalize.ts`: ingredient-name and unit normalization.
- `tools/xhs/export-favorites.ts`: authenticated favorite pagination and safe index export.
- `tools/xhs/review-queue.ts`: one-by-one audit workflow for all favorites.
- `tools/content/build-dataset.ts`: split, deduplicate, normalize, and assemble recipes.
- `tools/content/optimize-images.ts`: deterministic thumbnail and detail-image output.
- `tools/content/validate-dataset.ts`: release gate and audit report generator.
- `content/private/`: ignored raw index, note details, decisions, recipes, and original images.
- `content/curated/`: ignored normalized plaintext dataset consumed by the encryption plan.
- `tests/content/`: committed unit tests using synthetic fixtures only.
- `outputs/family-recipe/content-audit.md`: local audit report; never deployed.

### Task 1: Establish the private-data boundary and canonical schema

**Files:**
- Create: `.gitignore`
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/content/schema.ts`
- Test: `tests/content/schema.test.ts`

**Interfaces:**
- Produces: `Recipe`, `Ingredient`, `RecipeSource`, `FavoriteReview`, and `recipeSchema`.
- Consumes: none.

- [ ] **Step 0: Initialize the isolated project repository**

From `work/family-recipe`, run:

```powershell
git init
git branch -M main
git status --short --branch
```

Expected: an empty local repository on branch `main`. Do not add a remote until the secure publishing plan has passed its plaintext scan.

- [ ] **Step 1: Write the failing schema test**

```ts
import { describe, expect, it } from "vitest";
import { recipeSchema } from "../../src/content/schema";

describe("recipeSchema", () => {
  it("accepts a complete attributed recipe", () => {
    const result = recipeSchema.safeParse({
      id: "mapo-tofu",
      name: "麻婆豆腐",
      primaryCategory: "荤菜",
      secondaryCategory: "猪",
      meatType: "猪",
      defaultServings: 2,
      summary: "麻辣鲜香的家常川菜",
      coverAsset: "recipes/mapo-tofu/cover.webp",
      ingredients: [
        { name: "豆腐", canonicalName: "豆腐", amount: 400, unit: "g", group: "豆制品" },
        { name: "肉末", canonicalName: "猪肉末", amount: null, unit: "适量", group: "肉类" },
      ],
      steps: [{ order: 1, text: "豆腐切块，焯水后沥干。", imageAsset: null }],
      tips: [],
      source: {
        platform: "xiaohongshu",
        author: "示例作者",
        title: "示例收藏",
        url: "https://www.xiaohongshu.com/explore/000000000000000000000000",
        accessedAt: "2026-07-26",
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects unattributed or step-less records", () => {
    expect(recipeSchema.safeParse({ id: "broken", name: "缺失菜谱" }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test and verify the expected failure**

Run: `npm.cmd install && npm.cmd test -- tests/content/schema.test.ts`

Expected: FAIL because `src/content/schema.ts` does not exist.

- [ ] **Step 3: Add the root toolchain and schema**

Create `package.json` with `type: "module"`, scripts `test`, `content:export`, `content:review`, `content:build`, `content:images`, and `content:validate`; add `zod` as a dependency and `typescript`, `tsx`, `vitest`, `sharp`, and `@types/node` as dev dependencies. In `schema.ts`, define exact Zod enums for the five primary categories, meat types, ingredient groups, nullable numeric amounts, ordered steps, and attributed sources. Export inferred TypeScript types from the schemas.

```ts
export const primaryCategorySchema = z.enum(["素菜", "荤菜", "甜品", "面食", "汤"]);
export const ingredientSchema = z.object({
  name: z.string().min(1),
  canonicalName: z.string().min(1),
  amount: z.number().positive().nullable(),
  unit: z.string().min(1),
  group: z.enum(["肉类", "蔬菜", "豆制品", "主食", "调料", "其他"]),
  note: z.string().optional(),
});
```

- [ ] **Step 4: Add ignore rules before any extraction**

```gitignore
node_modules/
dist/
.env
.env.*
!.env.example
content/private/
content/curated/
outputs/family-recipe/private/
playwright-report/
test-results/
*.xsec.json
*.cookie.json
```

- [ ] **Step 5: Run schema and secret-boundary checks**

Run: `npm.cmd test -- tests/content/schema.test.ts && git check-ignore content/private/example.json content/curated/recipes.json .env`

Expected: schema tests PASS; all three private paths are printed by `git check-ignore`.

- [ ] **Step 6: Commit**

```bash
git add .gitignore package.json package-lock.json tsconfig.json vitest.config.ts src/content/schema.ts tests/content/schema.test.ts
git commit -m "chore: establish recipe content schema"
```

### Task 2: Export the complete accessible favorite index

**Files:**
- Create: `tools/xhs/opencli.ts`
- Create: `tools/xhs/export-favorites.ts`
- Test: `tests/content/xhs-export.test.ts`
- Create locally, ignored: `content/private/xhs/favorites-index.json`

**Interfaces:**
- Consumes: OpenCLI browser session and `FavoriteIndexItem` schema.
- Produces: `exportFavorites(options): Promise<FavoriteExport>` with `declaredCount`, `accessibleCount`, `items`, and `capturedAt`.

- [ ] **Step 1: Write failing tests for OpenCLI JSON parsing and deduplication**

```ts
it("deduplicates notes by stable id and records the declared count", () => {
  const result = parseFavoriteSnapshot({ declaredCount: 294, notes: [noteA, noteA, noteB] });
  expect(result.accessibleCount).toBe(2);
  expect(result.declaredCount).toBe(294);
  expect(result.items.map((item) => item.id)).toEqual([noteA.id, noteB.id]);
});
```

- [ ] **Step 2: Run the focused test**

Run: `npm.cmd test -- tests/content/xhs-export.test.ts`

Expected: FAIL because `parseFavoriteSnapshot` is undefined.

- [ ] **Step 3: Implement a safe OpenCLI wrapper**

`runOpenCli(args)` must invoke `C:\Users\87137\AppData\Roaming\npm\opencli.cmd` with `spawnFile`, never a shell string. It must reject write commands, redact `xsecToken` from logs, parse JSON stdout, and surface the exit code and stderr on failure.

```ts
export async function runOpenCli(args: readonly string[]): Promise<unknown> {
  if (args.some((arg) => /publish|delete|follow|unfollow/i.test(arg))) {
    throw new Error("Write-capable OpenCLI commands are forbidden in the content pipeline");
  }
  return parseJson(await execFile(OPENCLI_CMD, [...args], { maxBuffer: 20 * 1024 * 1024 }));
}
```

- [ ] **Step 4: Implement deterministic pagination**

Open the profile with `?tab=fav`, read `笔记・N`, dispatch scroll events on the active `.tab-content-item`, and poll `window.__INITIAL_STATE__.user.notes[1]` until `hasMore` is false. Stop with an error if three consecutive attempts make no progress while `hasMore` remains true. Export only `id`, `title`, `author`, `type`, `cover`, source URL, and the xsec token needed for subsequent private downloads.

- [ ] **Step 5: Run unit tests, then the authenticated export**

Run: `npm.cmd test -- tests/content/xhs-export.test.ts`

Expected: PASS.

Run: `npm.cmd run content:export`

Expected: writes `content/private/xhs/favorites-index.json`; summary prints `declared=294 accessible=217` or a newer verified count without printing tokens.

- [ ] **Step 6: Verify that extraction output is ignored**

Run: `git status --short --ignored content/private/xhs/favorites-index.json`

Expected: line starts with `!!`, never `??` or `A`.

- [ ] **Step 7: Commit**

```bash
git add tools/xhs/opencli.ts tools/xhs/export-favorites.ts tests/content/xhs-export.test.ts package.json
git commit -m "feat: export authenticated favorite index"
```

### Task 3: Audit every favorite and acquire recipe details

**Files:**
- Create: `tools/xhs/review-queue.ts`
- Create: `tools/xhs/fetch-note.ts`
- Test: `tests/content/review-queue.test.ts`
- Create locally, ignored: `content/private/xhs/reviews.json`
- Create locally, ignored: `content/private/xhs/notes/<id>.json`
- Create locally, ignored: `content/private/assets/original/<id>/`

**Interfaces:**
- Consumes: `favorites-index.json`.
- Produces: one `FavoriteReview` per accessible favorite with status `recipe`, `collection`, `non-recipe`, or `unavailable`.

- [ ] **Step 1: Write a failing queue completeness test**

```ts
it("keeps every favorite in the review queue", () => {
  const queue = buildReviewQueue([favoriteA, favoriteB], [{ id: favoriteA.id, status: "recipe" }]);
  expect(queue).toHaveLength(2);
  expect(queue.find((item) => item.id === favoriteB.id)?.status).toBe("pending");
});
```

- [ ] **Step 2: Run the focused test**

Run: `npm.cmd test -- tests/content/review-queue.test.ts`

Expected: FAIL because the queue builder does not exist.

- [ ] **Step 3: Implement queue commands with atomic writes**

Support `--next`, `--show <id>`, `--mark <id> <status>`, `--reason <text>`, and `--summary`. Write through a temporary file followed by rename so an interrupted audit cannot corrupt decisions. `--next` must show the title, author, URL, current status, and whether local note detail/assets exist.

- [ ] **Step 4: Implement read-only detail and asset acquisition**

For `recipe` and `collection` decisions, invoke:

```powershell
opencli.cmd xiaohongshu note <id> -f json
opencli.cmd xiaohongshu download <id> --dir content/private/assets/original/<id>
```

The wrapper must pass arguments as an array, validate that downloaded files stay inside the expected note directory, and record failures as `unavailable` without deleting previous successful files.

- [ ] **Step 5: Run the queue tests**

Run: `npm.cmd test -- tests/content/review-queue.test.ts`

Expected: PASS, including interrupted-write recovery and one-entry-per-favorite assertions.

- [ ] **Step 6: Audit all favorites one by one**

Run `npm.cmd run content:review -- --next`, inspect the note正文 and images, then mark it with an explicit reason. Continue until:

Run: `npm.cmd run content:review -- --summary`

Expected: `pending=0`; `recipe + collection + non-recipe + unavailable = accessibleCount`. Titles alone are not sufficient evidence for a `non-recipe` decision.

- [ ] **Step 7: Retry unavailable and missing favorites once**

Re-run the full export on a different pass, merge newly available IDs, fetch failed details once more, and generate the 294-versus-accessible discrepancy section for the audit report.

- [ ] **Step 8: Commit only tooling and synthetic tests**

```bash
git add tools/xhs/review-queue.ts tools/xhs/fetch-note.ts tests/content/review-queue.test.ts package.json
git commit -m "feat: add favorite review workflow"
```

### Task 4: Split collections and normalize recipes

**Files:**
- Create: `src/content/normalize.ts`
- Create: `tools/content/build-dataset.ts`
- Test: `tests/content/normalize.test.ts`
- Test: `tests/content/build-dataset.test.ts`
- Create locally, ignored: `content/private/recipes/*.json`
- Create locally, ignored: `content/curated/recipes.json`

**Interfaces:**
- Consumes: reviewed note details and manually transcribed independent recipe records.
- Produces: `normalizeIngredient`, `scaleAmount`, `dedupeRecipes`, and validated `Recipe[]`.

- [ ] **Step 1: Write failing normalization tests**

```ts
it.each([
  ["马铃薯", "土豆"],
  ["猪肉沫", "猪肉末"],
  ["小葱", "葱"],
])("normalizes %s to %s", (input, expected) => {
  expect(normalizeIngredientName(input)).toBe(expected);
});

it("converts compatible metric units only", () => {
  expect(toBaseAmount(1, "kg")).toEqual({ amount: 1000, unit: "g" });
  expect(toBaseAmount(2, "个")).toEqual({ amount: 2, unit: "个" });
});
```

- [ ] **Step 2: Run focused tests and verify failure**

Run: `npm.cmd test -- tests/content/normalize.test.ts tests/content/build-dataset.test.ts`

Expected: FAIL because normalizers and builder are missing.

- [ ] **Step 3: Implement explicit normalization dictionaries**

Normalize only reviewed aliases. Convert `kg -> g` and `L -> ml`; keep count and descriptive units unchanged. Reject negative/zero numeric amounts. Preserve the original ingredient label alongside the canonical name.

- [ ] **Step 4: Define the collection-splitting workflow**

For every `collection` review, create one private recipe JSON per independent dish. Each output must reference the same source note but have a unique stable slug, its own ingredients, its own ordered steps, and only the step images that belong to that dish. `build-dataset.ts` must fail if a collection review has no child recipes.

- [ ] **Step 5: Implement deterministic deduplication**

Use normalized name plus primary ingredients to flag duplicates; never auto-delete. Require a private decision record identifying `keepId`, `mergeIds`, and the reason. Merge additional sources into `source.alternates` while preserving the chosen primary source.

- [ ] **Step 6: Build and validate the favorite-only dataset**

Run: `npm.cmd run content:build -- --favorites-only`

Expected: every `recipe` review maps to at least one recipe, every `collection` maps to at least two, duplicate decisions are resolved, and output count is printed.

- [ ] **Step 7: Commit**

```bash
git add src/content/normalize.ts tools/content/build-dataset.ts tests/content/normalize.test.ts tests/content/build-dataset.test.ts package.json
git commit -m "feat: normalize and split favorite recipes"
```

### Task 5: Add Sichuan supplements without exceeding 119 recipes

**Files:**
- Create: `tools/content/supplement-quota.ts`
- Test: `tests/content/supplement-quota.test.ts`
- Create locally, ignored: `content/private/supplements/*.json`
- Create locally, ignored: `content/private/assets/original/supplements/`

**Interfaces:**
- Consumes: favorite-only dataset count and category distribution.
- Produces: a quota and reviewed supplementary recipes that bring the combined total to at most 119.

- [ ] **Step 1: Write the failing quota test**

```ts
it("never displaces favorites and never exceeds 119", () => {
  expect(calculateSupplementQuota({ favoriteCount: 87, requestedTotal: 119 })).toBe(32);
  expect(calculateSupplementQuota({ favoriteCount: 119, requestedTotal: 119 })).toBe(0);
});
```

- [ ] **Step 2: Run the focused test**

Run: `npm.cmd test -- tests/content/supplement-quota.test.ts`

Expected: FAIL because `calculateSupplementQuota` is undefined.

- [ ] **Step 3: Implement the quota and category priority**

Return `max(0, min(119 - favoriteCount, requestedTotal - favoriteCount))`. Fill meat-category deficits first in the order chicken, pork, beef, fish, shrimp, then duck/goose/rabbit/shellfish; reserve enough capacity for any favorite vegetable, soup, noodle, or dessert recipes already present.

- [ ] **Step 4: Research and curate each supplement**

Use the Agent Reach skill for current web research. Record at least one reliable source URL per dish, rewrite the method into the canonical schema, and avoid copying long source passages. Prefer Sichuan home-cooking dishes that add a missing meat type or cooking method. Do not add a supplement that duplicates a favorite after normalization.

- [ ] **Step 5: Provide lawful visual assets**

Use clearly reusable images with recorded license/source, or invoke the `imagegen` skill to create a realistic, inspectable finished-dish image. Never use an unattributed search thumbnail as a site asset.

- [ ] **Step 6: Run quota and combined-dataset tests**

Run: `npm.cmd test -- tests/content/supplement-quota.test.ts && npm.cmd run content:build`

Expected: combined count `<=119`; all favorite recipes remain; supplements have non-Xiaohongshu public source records.

- [ ] **Step 7: Commit only quota tooling and tests**

```bash
git add tools/content/supplement-quota.ts tests/content/supplement-quota.test.ts package.json
git commit -m "feat: enforce recipe supplement quota"
```

### Task 6: Optimize images and enforce the content release gate

**Files:**
- Create: `tools/content/optimize-images.ts`
- Create: `tools/content/validate-dataset.ts`
- Test: `tests/content/image-pipeline.test.ts`
- Test: `tests/content/release-gate.test.ts`
- Create locally, ignored: `content/curated/assets/`
- Create locally: `outputs/family-recipe/content-audit.md`

**Interfaces:**
- Consumes: validated recipes and original assets.
- Produces: 320px thumbnails, detail images up to 1600px, `content/curated/recipes.json`, and a human-readable audit.

- [ ] **Step 1: Write failing image and release-gate tests**

```ts
it("creates bounded WebP variants", async () => {
  const result = await optimizeRecipeImage(fixtureJpeg, tempDir);
  expect(result.thumbnail.width).toBe(320);
  expect(result.detail.width).toBeLessThanOrEqual(1600);
  expect(result.thumbnail.format).toBe("webp");
});

it("rejects datasets above 119 or missing source URLs", () => {
  expect(() => assertReleaseReady(makeRecipes(120))).toThrow(/119/);
  expect(() => assertReleaseReady([recipeWithoutSource])).toThrow(/source/);
});
```

- [ ] **Step 2: Run the focused tests**

Run: `npm.cmd test -- tests/content/image-pipeline.test.ts tests/content/release-gate.test.ts`

Expected: FAIL because optimizer and release gate do not exist.

- [ ] **Step 3: Implement deterministic image output**

Apply EXIF rotation, strip metadata, write a 320px WebP thumbnail at quality 78 and a maximum-1600px WebP detail image at quality 84. Preserve aspect ratio, reject blank/corrupt files, and include exact width/height in the dataset.

- [ ] **Step 4: Implement all release assertions**

Assert: count `1..119`; all five primary categories exist when content permits; every recipe has ingredients, ordered steps, cover asset, valid source, stable unique ID, and supported image files; every favorite review is resolved; collections have children; duplicate decisions are complete; no xsec token appears in curated output.

- [ ] **Step 5: Generate and manually inspect the audit report**

Run: `npm.cmd run content:images && npm.cmd run content:validate`

Expected: PASS and report sections for declared/accessed favorites, decisions, split collections, duplicates, supplements, category counts, missing amounts, unavailable notes, and image totals.

- [ ] **Step 6: Run a plaintext-token scan**

Run: `rg -n "xsec_token|web_session|a1=|家庭密码" content/curated outputs/family-recipe/content-audit.md`

Expected: no matches. Source URLs may remain, but access tokens must not.

- [ ] **Step 7: Run the complete content test suite**

Run: `npm.cmd test -- tests/content`

Expected: all tests PASS.

- [ ] **Step 8: Commit**

```bash
git add tools/content/optimize-images.ts tools/content/validate-dataset.ts tests/content/image-pipeline.test.ts tests/content/release-gate.test.ts package.json
git commit -m "feat: validate curated recipe dataset"
```

## Content Plan Exit Criteria

- `pending=0` for the accessible favorite review queue.
- Favorite and collection coverage assertions pass.
- The 294-versus-accessible discrepancy has been retried and documented.
- The curated plaintext dataset contains at most 119 recipes and no tokens.
- All assets open successfully and have optimized variants.
- `npm.cmd test -- tests/content` passes before starting secure packaging.
