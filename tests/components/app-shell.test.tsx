// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../../src/app/App";
import type { CatalogRecipe } from "../../src/content/catalogTypes";

const recipe: CatalogRecipe = {
  id: "test-chicken",
  name: "测试鸡肉菜",
  primaryCategory: "荤菜",
  secondaryCategory: "鸡",
  meatType: "鸡",
  defaultServings: 2,
  summary: "测试摘要",
  coverAsset: "assets/test.webp",
  ingredients: [{ name: "测试食材", canonicalName: "测试食材", amount: null, unit: "适量", group: "肉类" }],
  steps: [{ order: 1, text: "测试步骤", imageAsset: null }],
  tips: [],
  source: { author: "测试作者", title: "测试来源", url: "https://example.com" },
};

describe("App", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.location.hash = "";
  });

  it("renders the usable recipe catalog on the first screen", () => {
    render(<App />);
    expect(screen.getByRole("navigation", { name: "菜谱分类" })).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "搜索菜谱或食材" })).toBeVisible();
    expect(screen.getByRole("button", { name: "随机选菜" })).toBeVisible();
    expect(screen.getByRole("button", { name: /购物车/ })).toBeVisible();
  });

  it("supports direct hash details and persists the cart", async () => {
    const user = userEvent.setup();
    const first = render(<App recipes={[recipe]} />);
    await user.click(screen.getByRole("button", { name: "加入测试鸡肉菜" }));
    await waitFor(() => expect(window.localStorage.getItem("family-recipe-cart-v1")).toContain("test-chicken"));
    first.unmount();

    window.location.hash = "#/recipe/test-chicken";
    const second = render(<App recipes={[recipe]} />);
    expect(await screen.findByRole("heading", { name: "测试鸡肉菜" })).toBeVisible();
    second.unmount();

    window.location.hash = "#/";
    render(<App recipes={[recipe]} />);
    expect(await screen.findByRole("button", { name: "已加入测试鸡肉菜" })).toBeVisible();
  });

  it("requires a checked meat scope before generating meat dishes", async () => {
    const user = userEvent.setup();
    render(<App recipes={[recipe]} />);
    await user.click(screen.getByRole("button", { name: "随机选菜" }));
    await user.click(screen.getByRole("checkbox", { name: "鸡" }));

    expect(screen.getByRole("alert")).toHaveTextContent("至少勾选一种肉类");
    expect(screen.getByRole("button", { name: "生成一桌菜" })).toBeDisabled();
  });
});
