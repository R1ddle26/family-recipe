import { describe, expect, it } from "vitest";

import { parseFavoriteSnapshot } from "../../tools/xhs/export-favorites";

const noteA = {
  id: "aaaaaaaaaaaaaaaaaaaaaaaa",
  title: "麻辣藤椒鸡",
  author: "作者甲",
  type: "normal",
  cover: "https://example.com/a.webp",
  url: "https://www.xiaohongshu.com/explore/aaaaaaaaaaaaaaaaaaaaaaaa",
  xsecToken: "secret-a",
};

const noteB = {
  id: "bbbbbbbbbbbbbbbbbbbbbbbb",
  title: "青椒擂土豆片",
  author: "作者乙",
  type: "video",
  cover: "https://example.com/b.webp",
  url: "https://www.xiaohongshu.com/explore/bbbbbbbbbbbbbbbbbbbbbbbb",
  xsecToken: "secret-b",
};

describe("parseFavoriteSnapshot", () => {
  it("deduplicates notes by stable id and records the declared count", () => {
    const result = parseFavoriteSnapshot({
      declaredCount: 294,
      notes: [noteA, noteA, noteB],
    });

    expect(result.accessibleCount).toBe(2);
    expect(result.declaredCount).toBe(294);
    expect(result.items.map((item) => item.id)).toEqual([noteA.id, noteB.id]);
  });

  it("rejects rows without a stable id or access token", () => {
    expect(() =>
      parseFavoriteSnapshot({
        declaredCount: 1,
        notes: [{ ...noteA, xsecToken: "" }],
      }),
    ).toThrow(/access token/i);
  });
});
