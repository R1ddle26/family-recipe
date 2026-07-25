# Family Recipe Secure Publishing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Encrypt every real recipe and image locally, unlock content with a shared family password in the browser, and publish only ciphertext plus the static application to GitHub Pages.

**Architecture:** A local Node builder derives one non-extractable AES-256 key from the family password using PBKDF2-SHA-256 and encrypts each JSON/image payload with AES-GCM and an independent IV. The web app decrypts an encrypted verifier first, then loads catalog, recipe, and asset ciphertext on demand through `EncryptedContentGateway`. GitHub Actions builds the public shell without access to the password or plaintext content.

**Tech Stack:** Node Web Crypto, browser Web Crypto, TypeScript, IndexedDB, Vitest, Playwright, Vite, GitHub Actions, GitHub Pages.

## Global Constraints

- The family password must never appear in Git, generated JavaScript, GitHub Actions logs, or command history.
- Real recipe JSON and images must be encrypted before they enter any tracked directory.
- Use PBKDF2-SHA-256 with a random 16-byte build salt and AES-256-GCM with a random 12-byte IV per payload.
- Authentication failure must reveal no recipe names, categories, source authors, or images.
- Decrypt catalog first and load recipe/details/assets on demand; do not preload all images.
- “Remember this device” stores a non-extractable CryptoKey reference when supported and falls back to session-only unlock.
- Manual lock clears remembered keys, decrypted object URLs, catalog state, and cart-derived plaintext held in memory.
- Add `noindex,nofollow` and `robots.txt`; do not add analytics or third-party scripts.
- Publish to `R1ddle26/family-recipe` unless the user changes the repository name before the publish task.
- Use `npm.cmd`, `npx.cmd`, and authenticated `gh` on this Windows machine.

---

## File Map

- `src/security/cryptoFormat.ts`: public envelope metadata and byte encoding.
- `tools/security/encrypt-content.ts`: local-only encryption builder.
- `src/security/deriveKey.ts`: browser key derivation and verifier decryption.
- `src/security/keyStore.ts`: IndexedDB remember-device support and manual clearing.
- `src/content/EncryptedContentGateway.ts`: on-demand encrypted content implementation.
- `src/features/unlock/UnlockPage.tsx`: shared-password UI and recovery states.
- `public/secure/`: tracked production ciphertext, opaque asset names, and public KDF metadata.
- `.tmp/secure-fixture/`: ignored fixture ciphertext used before real content integration.
- `public/robots.txt`, `index.html`: crawler restrictions.
- `tools/security/plaintext-scan.ts`: tracked-tree release safety check.
- `.github/workflows/pages.yml`: passwordless static build and Pages deployment.
- `tests/security/`, `tests/e2e/encrypted-site.spec.ts`: crypto, persistence, leakage, and deployed-flow checks.

### Task 1: Define and test the encrypted payload format

**Files:**
- Create: `src/security/cryptoFormat.ts`
- Create: `tools/security/encrypt-content.ts`
- Test: `tests/security/crypto-format.test.ts`
- Modify: `.gitignore`
- Create generated, tracked: `public/secure/manifest.json`

**Interfaces:**
- Produces: `EncryptedEnvelope`, `deriveContentKey(password, salt, iterations)`, `encryptPayload(bytes, key)`, and `decryptPayload(envelope, key)`.
- Consumes: `content/curated/recipes.json` and optimized plaintext assets from content plan.

- [ ] **Step 1: Write failing round-trip and wrong-password tests**

```ts
it("round-trips bytes and rejects the wrong key", async () => {
  const salt = fixedBytes(16, 1);
  const right = await deriveContentKey("correct horse battery staple", salt, 600_000);
  const wrong = await deriveContentKey("wrong password", salt, 600_000);
  const envelope = await encryptPayload(new TextEncoder().encode("麻婆豆腐"), right, fixedBytes(12, 2));
  expect(new TextDecoder().decode(await decryptPayload(envelope, right))).toBe("麻婆豆腐");
  await expect(decryptPayload(envelope, wrong)).rejects.toThrow();
});
```

- [ ] **Step 2: Run the focused test**

Run: `npm.cmd test -- tests/security/crypto-format.test.ts`

Expected: FAIL because crypto functions do not exist.

- [ ] **Step 3: Implement the shared binary envelope**

Use a JSON envelope with version `1`, algorithm `AES-GCM`, URL-safe base64 IV, ciphertext, MIME type, and plaintext byte length. Store KDF salt/iterations in `public/secure/manifest.json`; never store a password hash that can replace authenticated verifier decryption.

```ts
export interface EncryptedEnvelope {
  version: 1;
  algorithm: "AES-GCM";
  iv: string;
  ciphertext: string;
  mime: string;
  plainBytes: number;
}
```

- [ ] **Step 4: Implement the local encryption builder**

Read `RECIPE_SITE_PASSWORD` only from the process environment. Abort when absent or shorter than 16 characters. Derive the key once, create an encrypted constant verifier, encrypt the summary catalog separately, encrypt each recipe JSON separately, and encrypt each already-compressed image separately. Use SHA-256 ciphertext filenames so plaintext recipe names never appear in paths.

- [ ] **Step 5: Extend ignore rules and add a generated-output allowlist**

Keep `content/curated/` ignored. Track only `public/secure/**`. The builder must refuse to write outside `public/secure` after resolving absolute paths.

- [ ] **Step 6: Run tests and a local fixture build**

Run:

```powershell
$env:RECIPE_SITE_PASSWORD='local-test-password-32-characters'
npm.cmd run secure:build -- --fixture --output .tmp/secure-fixture
Remove-Item Env:RECIPE_SITE_PASSWORD
npm.cmd test -- tests/security/crypto-format.test.ts
```

Expected: PASS; manifest, verifier, catalog, recipe, and image ciphertext files exist under `.tmp/secure-fixture`; no plaintext dish name occurs there.

- [ ] **Step 7: Commit**

```bash
git add src/security/cryptoFormat.ts tools/security/encrypt-content.ts tests/security/crypto-format.test.ts .gitignore package.json
git commit -m "feat: add encrypted recipe payload format"
```

### Task 2: Add browser unlock and the encrypted content gateway

**Files:**
- Create: `src/security/deriveKey.ts`
- Create: `src/content/EncryptedContentGateway.ts`
- Create: `src/features/unlock/UnlockPage.tsx`
- Modify: `src/app/App.tsx`
- Test: `tests/security/browser-decrypt.test.ts`
- Test: `tests/components/unlock-page.test.tsx`

**Interfaces:**
- Produces: `unlock(password): Promise<CryptoKey>` and the existing `ContentGateway` contract backed by ciphertext.
- Consumes: public manifest/verifier and encrypted catalog paths.

- [ ] **Step 1: Write failing browser gateway tests**

```ts
it("loads no catalog before verifier authentication", async () => {
  const fetcher = vi.fn(fakeEncryptedFetch);
  const gateway = new EncryptedContentGateway(fetcher);
  await expect(gateway.listRecipes()).rejects.toThrow(/locked/i);
  expect(fetcher).not.toHaveBeenCalledWith(expect.stringContaining("catalog"));
});
```

```tsx
it("shows a generic inline error for a wrong password", async () => {
  renderUnlock({ unlock: vi.fn().mockRejectedValue(new Error("auth")) });
  await user.type(screen.getByLabelText("家庭密码"), "wrong password");
  await user.click(screen.getByRole("button", { name: "解锁菜谱" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("密码不正确，请重试");
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `npm.cmd test -- tests/security/browser-decrypt.test.ts tests/components/unlock-page.test.tsx`

Expected: FAIL.

- [ ] **Step 3: Implement verifier-first unlock**

Fetch manifest, derive a non-extractable AES-GCM key, decrypt the verifier, and compare its fixed value in constant-time-style byte logic. Only then attach the key to `EncryptedContentGateway`. Normalize all authentication errors to one user message.

- [ ] **Step 4: Implement on-demand gateway caching**

Decrypt the catalog once in memory. Cache at most the current recipe and a bounded set of object URLs. Revoke image URLs on eviction and lock. Validate decrypted JSON with Zod before returning it to UI components.

- [ ] **Step 5: Implement the unlock page**

Use a labeled password input with show/hide icon, remember-device checkbox, disabled/loading submit state, inline alert, and one concise family-site title. Do not describe encryption internals in visible UI. On success replace the unlock view with the existing catalog without a full-page reload.

- [ ] **Step 6: Run tests and commit**

Run: `npm.cmd test -- tests/security/browser-decrypt.test.ts tests/components/unlock-page.test.tsx`

Expected: PASS.

```bash
git add src/security/deriveKey.ts src/content/EncryptedContentGateway.ts src/features/unlock src/app/App.tsx tests/security/browser-decrypt.test.ts tests/components/unlock-page.test.tsx
git commit -m "feat: unlock encrypted family recipes"
```

### Task 3: Remember trusted devices and implement manual lock

**Files:**
- Create: `src/security/keyStore.ts`
- Create: `src/features/unlock/LockButton.tsx`
- Test: `tests/security/key-store.test.ts`
- Test: `tests/components/lock-flow.test.tsx`

**Interfaces:**
- Produces: `saveRememberedKey`, `loadRememberedKey`, `clearRememberedKey`, and `lockApplication`.
- Consumes: non-extractable `CryptoKey` and gateway cache-clear method.

- [ ] **Step 1: Write failing persistence tests**

```ts
it("stores a non-extractable key and clears it on lock", async () => {
  await saveRememberedKey(key);
  expect(await loadRememberedKey()).toBeTruthy();
  await clearRememberedKey();
  expect(await loadRememberedKey()).toBeNull();
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `npm.cmd test -- tests/security/key-store.test.ts tests/components/lock-flow.test.tsx`

Expected: FAIL.

- [ ] **Step 3: Implement IndexedDB storage with fallback**

Use native IndexedDB structured clone for `CryptoKey`. Feature-detect failures; when unsupported, return a session-only result and show no blocking error. Never export key bytes to localStorage. Store only schema version and build ID beside the key, and discard keys whose build ID differs from the current manifest.

- [ ] **Step 4: Implement complete lock cleanup**

Manual lock must clear IndexedDB key, gateway key, decrypted catalog, recipe cache, object URLs, in-memory search results, and route to `/`. Keep only non-sensitive cart recipe IDs; do not render them until the next successful unlock.

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/security/key-store.test.ts tests/components/lock-flow.test.tsx`

Expected: PASS.

```bash
git add src/security/keyStore.ts src/features/unlock/LockButton.tsx tests/security/key-store.test.ts tests/components/lock-flow.test.tsx
git commit -m "feat: remember and lock trusted devices"
```

### Task 4: Add plaintext leakage and crawler release gates

**Files:**
- Create: `tools/security/plaintext-scan.ts`
- Create: `tests/security/plaintext-scan.test.ts`
- Create: `public/robots.txt`
- Modify: `index.html`
- Modify: `package.json`

**Interfaces:**
- Produces: `npm run security:scan` release gate.
- Consumes: tracked Git files and a private blocklist generated from recipe names/authors.

- [ ] **Step 1: Write the failing scanner test**

```ts
it("detects plaintext recipe names and token patterns in tracked output", async () => {
  const findings = await scanFiles([fixturePlaintextFile], ["麻婆豆腐"]);
  expect(findings.map((item) => item.rule)).toEqual(expect.arrayContaining(["recipe-name"]));
});
```

- [ ] **Step 2: Run test and verify failure**

Run: `npm.cmd test -- tests/security/plaintext-scan.test.ts`

Expected: FAIL.

- [ ] **Step 3: Implement tracked-file scanning**

Scan `git ls-files` rather than the whole ignored workspace. Reject xsec tokens, cookies, password variable values, known recipe names/authors, and image magic bytes outside `public/secure`. Exempt synthetic test fixtures explicitly by exact path, not broad glob.

- [ ] **Step 4: Add crawler controls**

`index.html` includes `<meta name="robots" content="noindex,nofollow,noarchive">`. `robots.txt` contains:

```text
User-agent: *
Disallow: /
```

- [ ] **Step 5: Run security checks and commit**

Run: `npm.cmd test -- tests/security/plaintext-scan.test.ts && npm.cmd run security:scan`

Expected: PASS with zero findings.

```bash
git add tools/security/plaintext-scan.ts tests/security/plaintext-scan.test.ts public/robots.txt index.html package.json
git commit -m "test: prevent plaintext recipe publication"
```

### Task 5: Integrate real encrypted content and verify all workflows

**Files:**
- Generate/modify: `public/secure/**`
- Create: `tests/e2e/encrypted-site.spec.ts`
- Create local: `outputs/family-recipe/security-report.md`

**Interfaces:**
- Produces: real encrypted site build with no committed plaintext.
- Consumes: content plan output, password supplied out of band, and completed web app.

- [ ] **Step 1: Write the encrypted end-to-end test**

```ts
test("wrong password reveals nothing and correct password completes the family workflow", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("家庭密码").fill("wrong password");
  await page.getByRole("button", { name: "解锁菜谱" }).click();
  await expect(page.getByText("密码不正确，请重试")).toBeVisible();
  await expect(page.getByText("麻婆豆腐")).toHaveCount(0);

  await unlockWithTestPassword(page);
  await page.getByRole("button", { name: "荤菜" }).click();
  await page.getByRole("button", { name: "猪" }).click();
  await expect(page.getByTestId("recipe-list")).not.toBeEmpty();
});
```

- [ ] **Step 2: Run against fixture ciphertext first**

Run: `npm.cmd run test:e2e -- tests/e2e/encrypted-site.spec.ts`

Expected: PASS with fixture data.

- [ ] **Step 3: Build real ciphertext locally**

Set `RECIPE_SITE_PASSWORD` interactively in the process environment, run `npm.cmd run secure:build`, immediately clear the variable, and run `npm.cmd run security:scan`. Do not put the password in a plan, `.env` committed file, command argument, or log.

- [ ] **Step 4: Verify ciphertext and user workflows**

Run: `npm.cmd test && npm.cmd run test:e2e && npm.cmd run build && npm.cmd run security:scan`

Expected: all PASS; recipe count `<=119`; wrong-password test exposes no names; correct-password flow covers search, detail, random selection, cart, servings, and shopping aggregation.

- [ ] **Step 5: Inspect production screenshots and network responses**

At 390x844 and 1440x900, capture unlock, catalog, random, detail, cart, and shopping list. Confirm nonblank images, no overlaps, 44px controls, correct safe-area offset, and responsive columns. Before unlock, inspect fetched responses and verify only manifest/verifier ciphertext and shell assets are readable.

- [ ] **Step 6: Commit encrypted outputs**

```bash
git add public/secure
git commit -m "content: add encrypted family recipe archive"
```

### Task 6: Publish to GitHub Pages and verify the live site

**Files:**
- Create: `.github/workflows/pages.yml`
- Create: `README.md`
- Modify: `vite.config.ts`

**Interfaces:**
- Produces: `https://r1ddle26.github.io/family-recipe/` and a reproducible Pages workflow.
- Consumes: repository with code and tracked ciphertext only.

- [ ] **Step 1: Add a failing project-base browser test**

Set Playwright base URL to `/family-recipe/` in production-mode verification and assert direct navigation to `/family-recipe/recipe/<id>` resolves through the SPA fallback strategy.

- [ ] **Step 2: Configure Vite and routing for the project path**

Set Vite `base: "/family-recipe/"`. Use hash routing for detail deep links on GitHub Pages so refreshes do not return 404, while preserving browser back and route state.

- [ ] **Step 3: Add the official Pages workflow**

Use `actions/checkout`, `actions/setup-node` with Node 24, `npm ci`, `npm test`, `npm run build`, `npm run security:scan`, `actions/upload-pages-artifact`, and `actions/deploy-pages`. Grant only `contents: read`, `pages: write`, and `id-token: write`; never define a password secret because Pages builds from already encrypted assets.

- [ ] **Step 4: Run local production-path verification**

Run: `npm.cmd run build && npm.cmd run preview -- --host 127.0.0.1`

Expected: app works under `/family-recipe/`; encrypted assets return 200; no plaintext scan findings.

- [ ] **Step 5: Initialize and publish the repository**

```powershell
gh repo create R1ddle26/family-recipe --public --source . --remote origin --push
gh api -X POST repos/R1ddle26/family-recipe/pages -f build_type=workflow
```

If the repository already exists, verify its owner and contents before adding the remote; do not overwrite unrelated history.

- [ ] **Step 6: Monitor deployment without leaving sessions running**

Run: `gh run list -R R1ddle26/family-recipe --limit 5`, then `gh run watch <run-id> -R R1ddle26/family-recipe --exit-status`.

Expected: Pages workflow concludes `success`.

- [ ] **Step 7: Verify the live URL on mobile and desktop**

Use Playwright against the live URL. Confirm HTTPS, noindex, wrong/correct password behavior, all core workflows, image decryption, refresh, back navigation, and no console/network failures. Record the commit SHA, workflow run, recipe counts, content discrepancy, and test results in `outputs/family-recipe/security-report.md`.

- [ ] **Step 8: Commit documentation**

```bash
git add .github/workflows/pages.yml README.md vite.config.ts
git commit -m "ci: deploy encrypted site to GitHub Pages"
git push
```

## Secure Publishing Plan Exit Criteria

- Tracked Git files contain no real plaintext recipe text, images, xsec tokens, cookies, or password.
- Wrong password reveals no content; correct password unlocks every workflow.
- Remember-device and manual-lock behavior pass browser tests.
- All unit, component, accessibility, security, and Playwright tests pass.
- GitHub Pages workflow succeeds and the live mobile/desktop site is verified.
