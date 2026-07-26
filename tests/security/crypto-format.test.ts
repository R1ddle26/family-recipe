import { describe, expect, it } from "vitest";

import {
  decryptPayload,
  deriveContentKey,
  encryptPayload,
} from "../../src/security/cryptoFormat";

describe("encrypted payload format", () => {
  it("round-trips bytes and rejects the wrong key", async () => {
    const salt = new Uint8Array(16).fill(1);
    const right = await deriveContentKey("correct horse battery staple", salt, 1_000);
    const wrong = await deriveContentKey("wrong password for this archive", salt, 1_000);
    const bytes = new TextEncoder().encode("麻婆豆腐");
    const envelope = await encryptPayload(bytes, right, "application/json", new Uint8Array(12).fill(2));

    expect(new TextDecoder().decode(await decryptPayload(envelope, right))).toBe("麻婆豆腐");
    await expect(decryptPayload(envelope, wrong)).rejects.toThrow();
  });
});
