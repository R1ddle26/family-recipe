import { describe, expect, it } from "vitest";

import { parseNoteRows, selectItems } from "../../tools/xhs/fetch-note";

describe("parseNoteRows", () => {
  it("turns OpenCLI field rows into a typed note detail", () => {
    expect(
      parseNoteRows("aaaaaaaaaaaaaaaaaaaaaaaa", [
        { field: "title", value: "麻辣藤椒鸡" },
        { field: "author", value: "作者甲" },
        { field: "content", value: "鸡腿切块，加藤椒和调料腌制。" },
        { field: "likes", value: "100" },
        { field: "collects", value: "20" },
        { field: "comments", value: "3" },
        { field: "tags", value: "家常菜, 晚餐" },
      ]),
    ).toEqual({
      id: "aaaaaaaaaaaaaaaaaaaaaaaa",
      title: "麻辣藤椒鸡",
      author: "作者甲",
      content: "鸡腿切块，加藤椒和调料腌制。",
      likes: "100",
      collects: "20",
      comments: "3",
      tags: ["家常菜", "晚餐"],
    });
  });

  it("rejects a detail without both title and author", () => {
    expect(() => parseNoteRows("aaaaaaaaaaaaaaaaaaaaaaaa", [])).toThrow(/visible note content/i);
  });
});

describe("selectItems", () => {
  it("selects explicit ids without refetching other candidates", () => {
    const items = [
      { id: "a", title: "玉米这样做", author: "甲" },
      { id: "b", title: "街舞练习", author: "乙" },
    ] as never[];

    expect(selectItems(items, ["b"], false).map((item) => item.id)).toEqual(["b"]);
  });
});
