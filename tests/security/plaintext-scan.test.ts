import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { findPrivacyMarkers, hasImageMagic } from "../../tools/security/plaintext-scan";

describe("release privacy scan", () => {
  it("detects a hashed private title without storing its plaintext", () => {
    const title = "测试私房菜九号";
    const hashes = [{
      hash: createHash("sha256").update(title).digest("hex"),
      length: [...title].length,
    }];

    expect(findPrivacyMarkers(`const accidental = "${title}";`, hashes)).toContain("recipe name");
  });

  it("detects source tokens and plaintext image signatures", () => {
    expect(findPrivacyMarkers(`?xsec_${"token"}=abcdefghijklmnop`, [])).toContain("source access token");
    expect(hasImageMagic(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toBe(true);
  });
});
