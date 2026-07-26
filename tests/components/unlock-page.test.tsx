// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ArchiveAuthenticationError } from "../../src/content/loadEncryptedArchive";
import { UnlockPage } from "../../src/features/unlock/UnlockPage";

describe("UnlockPage", () => {
  it("shows a generic inline error for a wrong password", async () => {
    const user = userEvent.setup();
    render(<UnlockPage onUnlock={vi.fn().mockRejectedValue(new ArchiveAuthenticationError("auth tag mismatch"))} />);
    await user.type(screen.getByLabelText("家庭密码"), "wrong password");
    await user.click(screen.getByRole("button", { name: "解锁菜谱" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("密码不正确，请重试");
    expect(screen.queryByText(/auth tag/i)).not.toBeInTheDocument();
  });
});
