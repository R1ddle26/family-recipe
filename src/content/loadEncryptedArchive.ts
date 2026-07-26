import { catalogSchema, type CatalogRecipe } from "./catalogTypes";
import {
  base64UrlToBytes,
  decryptPayload,
  deriveContentKey,
  digestAssetKey,
  type EncryptedEnvelope,
  type SecureManifest,
} from "../security/cryptoFormat";

export interface UnlockedArchive {
  recipes: CatalogRecipe[];
  resolveAsset: (asset: string) => Promise<string>;
  dispose: () => void;
}

export class ArchiveAuthenticationError extends Error {}
export class ArchiveUnavailableError extends Error {}
export class ArchiveCorruptError extends Error {}

async function fetchEnvelope(url: string): Promise<EncryptedEnvelope> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new ArchiveUnavailableError("Encrypted archive is unavailable");
    return response.json() as Promise<EncryptedEnvelope>;
  } catch (error) {
    if (error instanceof ArchiveUnavailableError) throw error;
    throw new ArchiveUnavailableError("Encrypted archive is unavailable");
  }
}

export async function loadEncryptedArchive(password: string): Promise<UnlockedArchive> {
  const secureBase = `${import.meta.env.BASE_URL}secure/`;
  let manifest: SecureManifest;
  try {
    const manifestResponse = await fetch(`${secureBase}manifest.json`, { cache: "no-store" });
    if (!manifestResponse.ok) throw new Error();
    manifest = await manifestResponse.json() as SecureManifest;
  } catch {
    throw new ArchiveUnavailableError("Encrypted archive is unavailable");
  }
  const key = await deriveContentKey(password, base64UrlToBytes(manifest.kdf.salt), manifest.kdf.iterations);

  try {
    const verifier = await decryptPayload(await fetchEnvelope(`${secureBase}${manifest.verifier}`), key);
    if (new TextDecoder().decode(verifier) !== "family-recipe-verifier-v1") throw new Error();
  } catch (error) {
    if (error instanceof ArchiveUnavailableError) throw error;
    throw new ArchiveAuthenticationError("Authentication failed");
  }

  let recipes: CatalogRecipe[];
  try {
    const catalogBytes = await decryptPayload(await fetchEnvelope(`${secureBase}${manifest.catalog}`), key);
    recipes = catalogSchema.parse(JSON.parse(new TextDecoder().decode(catalogBytes)));
    if (recipes.length !== manifest.recipeCount) throw new Error();
  } catch (error) {
    if (error instanceof ArchiveUnavailableError) throw error;
    throw new ArchiveCorruptError("Invalid encrypted catalog");
  }

  const cache = new Map<string, Promise<string>>();
  const objectUrls = new Set<string>();
  const resolveAsset = (asset: string): Promise<string> => {
    const existing = cache.get(asset);
    if (existing) return existing;
    const pending = digestAssetKey(asset).then(async (assetKey) => {
      const encryptedName = manifest.assets[assetKey];
      if (!encryptedName) throw new Error("Unknown encrypted asset");
      const envelope = await fetchEnvelope(`${secureBase}${encryptedName}`);
      const bytes = await decryptPayload(envelope, key);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const url = URL.createObjectURL(new Blob([copy.buffer], { type: envelope.mime }));
      objectUrls.add(url);
      return url;
    }).catch((error) => {
      cache.delete(asset);
      throw error;
    });
    cache.set(asset, pending);
    return pending;
  };

  return {
    recipes,
    resolveAsset,
    dispose: () => {
      for (const url of objectUrls) URL.revokeObjectURL(url);
      objectUrls.clear();
      cache.clear();
    },
  };
}
