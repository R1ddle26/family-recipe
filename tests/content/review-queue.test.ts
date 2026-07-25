import { describe, expect, it } from "vitest";

import {
  applyDecisionSets,
  buildReviewQueue,
  summarizeReviews,
} from "../../tools/xhs/review-queue";

const favoriteA = {
  id: "aaaaaaaaaaaaaaaaaaaaaaaa",
  title: "麻辣藤椒鸡",
  author: "作者甲",
  type: "normal",
  cover: "https://example.com/a.webp",
  url: "https://www.xiaohongshu.com/explore/aaaaaaaaaaaaaaaaaaaaaaaa",
  xsecToken: "secret-a",
};

const favoriteB = {
  id: "bbbbbbbbbbbbbbbbbbbbbbbb",
  title: "街舞练习",
  author: "作者乙",
  type: "video",
  cover: "https://example.com/b.webp",
  url: "https://www.xiaohongshu.com/explore/bbbbbbbbbbbbbbbbbbbbbbbb",
  xsecToken: "secret-b",
};

describe("review queue", () => {
  it("keeps every favorite and preserves existing decisions", () => {
    const queue = buildReviewQueue([favoriteA, favoriteB], [
      {
        id: favoriteA.id,
        title: favoriteA.title,
        author: favoriteA.author,
        url: favoriteA.url,
        status: "recipe",
        reason: "正文包含完整材料和步骤",
      },
    ]);

    expect(queue).toHaveLength(2);
    expect(queue.find((item) => item.id === favoriteA.id)?.status).toBe("recipe");
    expect(queue.find((item) => item.id === favoriteB.id)?.status).toBe("pending");
  });

  it("summarizes every status and the total", () => {
    const queue = buildReviewQueue([favoriteA, favoriteB], []);
    const summary = summarizeReviews(queue);

    expect(summary.total).toBe(2);
    expect(summary.pending).toBe(2);
    expect(summary.recipe).toBe(0);
  });

  it("applies explicit recipe and collection ids and resolves all others", () => {
    const queue = buildReviewQueue([favoriteA, favoriteB], []);
    const decided = applyDecisionSets(queue, {
      recipe: [favoriteA.id],
      collection: [],
    });

    expect(decided.find((item) => item.id === favoriteA.id)?.status).toBe("recipe");
    expect(decided.find((item) => item.id === favoriteB.id)?.status).toBe("non-recipe");
  });
});
