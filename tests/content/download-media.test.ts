import { describe, expect, it } from "vitest";

import { selectDownloadItems } from "../../tools/xhs/download-media";

describe("selectDownloadItems", () => {
  it("selects recipe and collection reviews only", () => {
    const favorites = [
      { id: "a", title: "菜谱", url: "https://example.com/a" },
      { id: "b", title: "合集", url: "https://example.com/b" },
      { id: "c", title: "街舞", url: "https://example.com/c" },
    ] as never[];
    const reviews = [
      { id: "a", status: "recipe" },
      { id: "b", status: "collection" },
      { id: "c", status: "non-recipe" },
    ] as never[];

    expect(selectDownloadItems(favorites, reviews).map((item) => item.id)).toEqual(["a", "b"]);
  });
});
