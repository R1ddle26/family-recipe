// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "../../src/app/App";

describe("App", () => {
  it("renders the usable recipe catalog on the first screen", () => {
    render(<App />);
    expect(screen.getByRole("navigation", { name: "菜谱分类" })).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "搜索菜谱或食材" })).toBeVisible();
    expect(screen.getByRole("button", { name: "随机选菜" })).toBeVisible();
    expect(screen.getByRole("button", { name: /购物车/ })).toBeVisible();
  });
});
