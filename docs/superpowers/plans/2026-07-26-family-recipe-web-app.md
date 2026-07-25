# Family Recipe Web App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a mobile-first recipe selection application with hierarchical navigation, search, recipe details, configurable random selection, a dish cart, and an automatically aggregated shopping list.

**Architecture:** A React single-page app consumes recipes through a `ContentGateway` interface so UI work can use committed synthetic fixtures before encrypted content is available. Domain logic for random selection and ingredient aggregation stays in pure TypeScript modules with unit tests. URL routes preserve detail-page deep links and browser back behavior.

**Tech Stack:** React, TypeScript, Vite, React Router, Lucide React, Zod, Vitest, Testing Library, Playwright, axe-core, CSS custom properties.

## Global Constraints

- The first screen is the usable recipe interface, not a landing page.
- Mobile flow is primary category -> secondary category -> recipe list; desktop shows all three columns.
- Primary categories are exactly 素菜、荤菜、甜品、面食、汤; 素菜 uses virtual secondary category 全部素菜.
- Touch targets are at least 44x44px with at least 8px between adjacent icon actions.
- Support 360px phone width with no horizontal scrolling or content hidden behind fixed bars.
- Use 16px minimum input/body size, 4.5:1 normal-text contrast, visible focus states, and semantic labels.
- Use Lucide icons rather than emoji or hand-drawn SVG controls.
- Use white/light gray surfaces, charcoal text, dark green selected states, and tomato red cart actions through semantic tokens.
- Cards have at most 8px radius; do not nest cards or create a marketing hero.
- Motion lasts 150-300ms, uses transform/opacity, and respects `prefers-reduced-motion`.
- Preserve category, filters, search, cart, and scroll state when returning from details.
- Use `npm.cmd` and `npx.cmd` on this Windows machine.

---

## File Map

- `index.html`, `vite.config.ts`: Vite entry and GitHub project-path support.
- `src/app/App.tsx`, `src/app/router.tsx`: application composition and routes.
- `src/app/styles.css`: tokens, layout, responsive rules, safe-area offsets.
- `src/content/ContentGateway.ts`: async content contract shared with encryption.
- `src/content/FixtureContentGateway.ts`: synthetic development data only.
- `src/features/catalog/`: category drill-down, search, and recipe rows.
- `src/features/recipe/`: full-screen detail route.
- `src/features/random/`: random settings and result replacement.
- `src/features/cart/`: cart state, servings, and shopping aggregation.
- `src/components/`: focused shared controls such as IconButton, Stepper, Sheet, and EmptyState.
- `tests/unit/`, `tests/components/`, `tests/e2e/`: domain, interaction, accessibility, and viewport tests.

### Task 1: Bootstrap the React app and design tokens

**Files:**
- Create: `index.html`
- Create: `vite.config.ts`
- Create: `src/main.tsx`
- Create: `src/app/App.tsx`
- Create: `src/app/styles.css`
- Create: `src/components/IconButton.tsx`
- Test: `tests/components/app-shell.test.tsx`

**Interfaces:**
- Produces: `App`, `IconButton`, semantic CSS tokens, and fixed shell regions.
- Consumes: root toolchain from the content plan.

- [ ] **Step 1: Install UI and test dependencies**

Run: `npm.cmd install react react-dom react-router-dom lucide-react && npm.cmd install -D vite @vitejs/plugin-react @types/react @types/react-dom jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom playwright @playwright/test @axe-core/playwright`

Expected: lockfile updates with no install failure.

- [ ] **Step 2: Write the failing shell test**

```tsx
it("renders labeled catalog, random, and cart regions", () => {
  render(<App gateway={fixtureGateway} />);
  expect(screen.getByRole("navigation", { name: "菜谱分类" })).toBeVisible();
  expect(screen.getByRole("button", { name: "随机选菜" })).toHaveStyle({ minHeight: "44px" });
  expect(screen.getByRole("button", { name: /购物车/ })).toBeVisible();
});
```

- [ ] **Step 3: Run the focused test**

Run: `npm.cmd test -- tests/components/app-shell.test.tsx`

Expected: FAIL because the app shell does not exist.

- [ ] **Step 4: Implement the minimal shell and token system**

Define tokens only in `:root`, including `--color-surface`, `--color-surface-muted`, `--color-text`, `--color-primary`, `--color-accent`, `--space-1` through `--space-6`, `--radius-sm`, `--tap-size: 44px`, and safe-area values. Use `min-height: 100dvh`, reserve bottom padding for the fixed action bar, and keep component files free of raw hex colors.

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/components/app-shell.test.tsx`

Expected: PASS.

```bash
git add index.html vite.config.ts src/main.tsx src/app src/components/IconButton.tsx tests/components/app-shell.test.tsx package.json package-lock.json
git commit -m "feat: create mobile recipe app shell"
```

### Task 2: Add the content gateway and URL routing

**Files:**
- Create: `src/content/ContentGateway.ts`
- Create: `src/content/FixtureContentGateway.ts`
- Create: `src/app/router.tsx`
- Create: `tests/fixtures/recipes.fixture.ts`
- Test: `tests/unit/content-gateway.test.ts`
- Test: `tests/components/routing.test.tsx`

**Interfaces:**
- Produces: `ContentGateway.listRecipes(): Promise<RecipeSummary[]>`, `getRecipe(id): Promise<Recipe>`, `getAsset(path): Promise<string>`, and routes `/`, `/recipe/:id`, `/cart`.
- Consumes: `Recipe` and related types from `src/content/schema.ts`.

- [ ] **Step 1: Write failing gateway and deep-link tests**

```ts
it("lists summaries without loading detail steps", async () => {
  const summaries = await gateway.listRecipes();
  expect(summaries[0]).not.toHaveProperty("steps");
});
```

```tsx
it("opens a recipe by URL and browser back restores the catalog", async () => {
  renderTestRouter(["/recipe/mapo-tofu"]);
  expect(await screen.findByRole("heading", { name: "麻婆豆腐" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "返回菜谱列表" }));
  expect(screen.getByRole("navigation", { name: "菜谱分类" })).toBeVisible();
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `npm.cmd test -- tests/unit/content-gateway.test.ts tests/components/routing.test.tsx`

Expected: FAIL because the interfaces and routes are missing.

- [ ] **Step 3: Implement the interface and synthetic fixture gateway**

The fixture must include at least one recipe in each primary category and multiple meat types, use generated solid-color data URLs rather than copied food images, and never include real favorite data.

- [ ] **Step 4: Implement browser routes and state restoration**

Use React Router. Store catalog UI state in the URL query (`primary`, `secondary`, `q`) and save the list scroll offset before detail navigation. On POP/back, restore the offset after summaries render.

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/unit/content-gateway.test.ts tests/components/routing.test.tsx`

Expected: PASS.

```bash
git add src/content src/app/router.tsx tests/fixtures tests/unit/content-gateway.test.ts tests/components/routing.test.tsx
git commit -m "feat: add recipe content gateway and routes"
```

### Task 3: Implement category drill-down, recipe rows, and search

**Files:**
- Create: `src/features/catalog/CatalogPage.tsx`
- Create: `src/features/catalog/PrimaryNav.tsx`
- Create: `src/features/catalog/SecondaryNav.tsx`
- Create: `src/features/catalog/RecipeList.tsx`
- Create: `src/features/catalog/RecipeRow.tsx`
- Create: `src/features/catalog/search.ts`
- Test: `tests/unit/search.test.ts`
- Test: `tests/components/catalog.test.tsx`

**Interfaces:**
- Produces: `filterRecipes(recipes, query, primary, secondary)` and `CatalogPage`.
- Consumes: `RecipeSummary[]`, cart add callback, and router query state.

- [ ] **Step 1: Write failing search and drill-down tests**

```ts
it("matches Chinese recipe names and canonical ingredients", () => {
  expect(searchRecipes(fixtures, "土豆").map((item) => item.id)).toContain("dry-pot-potato");
});
```

```tsx
it("drills from 荤菜 to 猪 before showing matching recipes", async () => {
  renderCatalog();
  await user.click(screen.getByRole("button", { name: "荤菜" }));
  expect(screen.getByRole("button", { name: "猪" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "猪" }));
  expect(await screen.findByText("麻婆豆腐")).toBeVisible();
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `npm.cmd test -- tests/unit/search.test.ts tests/components/catalog.test.tsx`

Expected: FAIL.

- [ ] **Step 3: Implement mobile drill-down and desktop columns**

Mobile uses a 76px primary rail and one right content region. Desktop at `min-width: 1024px` uses grid columns `120px 160px minmax(0, 1fr)`. 素菜 selects virtual secondary `全部素菜` immediately. Buttons expose `aria-current` or `aria-pressed`; recipe rows reserve image aspect ratio and provide separate open-detail and add buttons.

- [ ] **Step 4: Implement debounced search and empty states**

Debounce input by 150ms, match normalized lowercase names/ingredients/categories, preserve the raw visible query, and provide a labeled clear button. Do not hide category state while searching.

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/unit/search.test.ts tests/components/catalog.test.tsx`

Expected: PASS.

```bash
git add src/features/catalog tests/unit/search.test.ts tests/components/catalog.test.tsx src/app/styles.css
git commit -m "feat: add recipe catalog navigation and search"
```

### Task 4: Build the full-screen recipe detail page

**Files:**
- Create: `src/features/recipe/RecipeDetailPage.tsx`
- Create: `src/features/recipe/IngredientList.tsx`
- Create: `src/features/recipe/RecipeSteps.tsx`
- Test: `tests/components/recipe-detail.test.tsx`

**Interfaces:**
- Produces: accessible detail rendering and floating back/add actions.
- Consumes: `ContentGateway.getRecipe`, `getAsset`, and cart state.

- [ ] **Step 1: Write the failing detail test**

```tsx
it("shows attributed ingredients and ordered illustrated steps", async () => {
  renderRecipe("mapo-tofu");
  expect(await screen.findByRole("heading", { name: "所需材料" })).toBeVisible();
  expect(screen.getAllByRole("listitem", { name: /步骤/ })).not.toHaveLength(0);
  expect(screen.getByRole("link", { name: /查看原收藏/ })).toHaveAttribute("rel", "noreferrer");
});
```

- [ ] **Step 2: Run the test and verify failure**

Run: `npm.cmd test -- tests/components/recipe-detail.test.tsx`

Expected: FAIL.

- [ ] **Step 3: Implement the detail page**

Use one `h1`, sequential headings, a semantic ingredient list, ordered steps, fixed-size image placeholders, and a 44px floating back button that respects top safe area. Load step images lazily. Show source author/title/link at the end and a retry state when decryption or an image fails.

- [ ] **Step 4: Run tests and commit**

Run: `npm.cmd test -- tests/components/recipe-detail.test.tsx`

Expected: PASS.

```bash
git add src/features/recipe tests/components/recipe-detail.test.tsx src/app/styles.css
git commit -m "feat: add illustrated recipe details"
```

### Task 5: Implement configurable random selection

**Files:**
- Create: `src/features/random/selectRandomRecipes.ts`
- Create: `src/features/random/RandomPickerSheet.tsx`
- Create: `src/components/Stepper.tsx`
- Create: `src/components/Sheet.tsx`
- Test: `tests/unit/random-selector.test.ts`
- Test: `tests/components/random-picker.test.tsx`

**Interfaces:**
- Produces: `selectRandomRecipes(input, rng): RandomSelection`, replace-one, replace-all, and add-all actions.
- Consumes: recipe summaries and cart IDs.

- [ ] **Step 1: Write deterministic failing tests**

```ts
it("honors meat total, checked meat types, and cart exclusions", () => {
  const result = selectRandomRecipes({
    recipes: fixtures,
    counts: { meat: 2, vegetable: 1, soup: 1, dessert: 0, noodle: 0 },
    meatTypes: new Set(["猪", "牛"]),
    excludedIds: new Set(["mapo-tofu"]),
  }, seededRng(7));
  expect(result.items).toHaveLength(4);
  expect(result.items).not.toContainEqual(expect.objectContaining({ id: "mapo-tofu" }));
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `npm.cmd test -- tests/unit/random-selector.test.ts tests/components/random-picker.test.tsx`

Expected: FAIL.

- [ ] **Step 3: Implement pure selection logic**

Validate available counts before shuffling. Use injected RNG and Fisher-Yates; never use `sort(() => Math.random() - 0.5)`. Return structured shortages rather than silently lowering counts.

- [ ] **Step 4: Implement the accessible sheet**

Use numeric steppers for five category counts, checkboxes for meat ranges, a result list with replace buttons, and one primary “全部加入” action. Trap focus while open, close on Escape, restore focus to the trigger, and expose shortage messages through `role="alert"`.

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/unit/random-selector.test.ts tests/components/random-picker.test.tsx`

Expected: PASS.

```bash
git add src/features/random src/components/Stepper.tsx src/components/Sheet.tsx tests/unit/random-selector.test.ts tests/components/random-picker.test.tsx
git commit -m "feat: add configurable random meal picker"
```

### Task 6: Implement cart servings and shopping-list aggregation

**Files:**
- Create: `src/features/cart/cartReducer.ts`
- Create: `src/features/cart/aggregateIngredients.ts`
- Create: `src/features/cart/CartPage.tsx`
- Create: `src/features/cart/ShoppingList.tsx`
- Test: `tests/unit/cart-reducer.test.ts`
- Test: `tests/unit/ingredient-aggregation.test.ts`
- Test: `tests/components/cart.test.tsx`

**Interfaces:**
- Produces: persisted cart, servings updates, `aggregateIngredients(cart, recipes)`, and checkable grouped shopping rows.
- Consumes: canonical ingredient names and units from the content schema.

- [ ] **Step 1: Write failing aggregation tests**

```ts
it("scales servings and combines compatible metric units", () => {
  const rows = aggregateIngredients(makeCart([{ recipeId: "a", servings: 4 }]), [recipeA]);
  expect(rows).toContainEqual(expect.objectContaining({ canonicalName: "土豆", amount: 500, unit: "g" }));
});

it("keeps incompatible and descriptive units separate", () => {
  const rows = aggregateIngredients(cartWithScallions, recipes);
  expect(rows.filter((row) => row.canonicalName === "葱")).toHaveLength(2);
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `npm.cmd test -- tests/unit/cart-reducer.test.ts tests/unit/ingredient-aggregation.test.ts tests/components/cart.test.tsx`

Expected: FAIL.

- [ ] **Step 3: Implement cart and safe unit aggregation**

Persist only recipe IDs, servings, and checked shopping keys to localStorage. Scale numeric amounts by `servings/defaultServings`. Convert `kg/g` and `L/ml`; combine exact remaining units; keep `适量`, `少许`, and incompatible units separate with source recipe names.

- [ ] **Step 4: Implement dish/shopping tabs**

Provide labeled tabs, remove buttons with an undo toast, serving steppers, clear-all confirmation, grouped shopping checkboxes, and detail links. Announce add/remove actions through an `aria-live="polite"` region.

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/unit/cart-reducer.test.ts tests/unit/ingredient-aggregation.test.ts tests/components/cart.test.tsx`

Expected: PASS.

```bash
git add src/features/cart tests/unit/cart-reducer.test.ts tests/unit/ingredient-aggregation.test.ts tests/components/cart.test.tsx
git commit -m "feat: add dish cart and shopping list"
```

### Task 7: Verify responsive layout, accessibility, and interaction quality

**Files:**
- Create: `playwright.config.ts`
- Create: `tests/e2e/catalog.spec.ts`
- Create: `tests/e2e/mobile-layout.spec.ts`
- Create: `tests/e2e/accessibility.spec.ts`
- Modify: `src/app/styles.css`

**Interfaces:**
- Produces: browser-level proof for 360px, 390px, 768px, and 1440px layouts.
- Consumes: completed UI features and fixture gateway.

- [ ] **Step 1: Write failing browser tests**

```ts
test("360px catalog has no horizontal overflow or obscured last row", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await expect(page.getByTestId("recipe-list").locator("article").last()).toBeInViewport();
});
```

```ts
test("main screens have no serious axe violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
});
```

- [ ] **Step 2: Run browser tests and verify initial failures**

Run: `npx.cmd playwright install chromium && npm.cmd run test:e2e`

Expected: at least one failure until final responsive and accessibility adjustments are applied.

- [ ] **Step 3: Fix layout and interaction constraints**

Add safe-area padding, fixed-bar offsets, visible `:focus-visible`, 44px controls, 8px gaps, 150-300ms state transitions, reduced-motion overrides, image dimensions, wrapped long names, and desktop three-column tracks. Do not add a second nested scroll region on mobile.

- [ ] **Step 4: Capture visual evidence**

Run Playwright screenshots for catalog, random picker, cart, shopping list, and detail at 390x844 and 1440x900. Inspect each screenshot for overlap, text clipping, blank images, misplaced fixed controls, and visual consistency with the approved reference direction.

- [ ] **Step 5: Run the complete app suite and build**

Run: `npm.cmd test && npm.cmd run test:e2e && npm.cmd run build`

Expected: all tests PASS; Vite build succeeds; no horizontal overflow assertions fail.

- [ ] **Step 6: Commit**

```bash
git add playwright.config.ts tests/e2e src/app/styles.css package.json package-lock.json
git commit -m "test: verify responsive recipe experience"
```

## Web App Plan Exit Criteria

- Fixture-backed app completes every user workflow before encryption integration.
- Unit and component tests cover search, random selection, cart, servings, and aggregation.
- Playwright passes at phone, tablet, and desktop viewports with no serious accessibility violations.
- Returning from details restores previous catalog state.
- Production build completes without real plaintext recipe data.
