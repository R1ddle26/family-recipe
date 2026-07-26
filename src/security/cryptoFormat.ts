export interface EncryptedEnvelope {
  version: 1;
  algorithm: "AES-GCM";
  iv: string;
  ciphertext: string;
  mime: string;
  plainBytes: number;
}

export interface SecureManifest {
  version: 1;
  buildId: string;
  kdf: { algorithm: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  verifier: string;
  catalog: string;
  assets: Record<string, string>;
  recipeCount: number;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function deriveContentKey(
  password: string,
  salt: Uint8Array,
  iterations = 600_000,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: toArrayBuffer(salt), iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptPayload(
  bytes: Uint8Array,
  key: CryptoKey,
  mime: string,
  suppliedIv?: Uint8Array,
): Promise<EncryptedEnvelope> {
  const iv = suppliedIv ?? crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(bytes),
  );
  return {
    version: 1,
    algorithm: "AES-GCM",
    iv: bytesToBase64Url(iv),
    ciphertext: bytesToBase64Url(new Uint8Array(ciphertext)),
    mime,
    plainBytes: bytes.byteLength,
  };
}

export async function decryptPayload(
  envelope: EncryptedEnvelope,
  key: CryptoKey,
): Promise<Uint8Array> {
  if (envelope.version !== 1 || envelope.algorithm !== "AES-GCM") {
    throw new Error("Unsupported encrypted payload");
  }
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(base64UrlToBytes(envelope.iv)) },
    key,
    toArrayBuffer(base64UrlToBytes(envelope.ciphertext)),
  );
  return new Uint8Array(plaintext);
}

export async function digestAssetKey(asset: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(asset));
  return bytesToBase64Url(new Uint8Array(digest));
}

export { base64UrlToBytes, bytesToBase64Url };
