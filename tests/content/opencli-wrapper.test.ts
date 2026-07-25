import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { resolveOpenCliEntry } from "../../tools/xhs/opencli";

describe("resolveOpenCliEntry", () => {
  it("uses the executable main.js entry installed by opencli.cmd", () => {
    const entry = resolveOpenCliEntry();

    expect(entry.replaceAll("\\", "/")).toMatch(/opencli\/dist\/src\/main\.js$/);
    expect(existsSync(entry)).toBe(true);
  });
});
