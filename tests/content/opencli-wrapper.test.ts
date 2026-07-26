import { describe, expect, it } from "vitest";

import { resolveOpenCliEntry } from "../../tools/xhs/opencli";

describe("resolveOpenCliEntry", () => {
  it("builds the executable main.js entry from APPDATA", () => {
    const entry = resolveOpenCliEntry("C:\\Users\\example\\AppData\\Roaming");

    expect(entry.replaceAll("\\", "/")).toMatch(/opencli\/dist\/src\/main\.js$/);
  });
});
