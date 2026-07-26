import type { CatalogRecipe } from "./catalogTypes";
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

async function fetchEnvelope(url: string): Promise<EncryptedEnvelope> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Encrypted archive is unavailable");
  return response.json() as Promise<EncryptedEnvelope>;
}

export async function loadEncryptedArchive(password: string): Promise<UnlockedArchive> {
  const secureBase = `${import.meta.env.BASE_URL}secure/`;
  const manifestResponse = await fetch(`${secureBase}manifest.json`, { cache: "no-store" });
  if (!manifestResponse.ok) throw new Error("Encrypted archive is unavailable");
  const manifest = await manifestResponse.json() as SecureManifest;
  const key = await deriveContentKey(password, base64UrlToBytes(manifest.kdf.salt), manifest.kdf.iterations);

  const verifier = await decryptPayload(await fetchEnvelope(`${secureBase}${manifest.verifier}`), key);
  if (new TextDecoder().decode(verifier) !== "family-recipe-verifier-v1") throw new Error("Authentication failed");
  const catalogBytes = await decryptPayload(await fetchEnvelope(`${secureBase}${manifest.catalog}`), key);
  const recipes = JSON.parse(new TextDecoder().decode(catalogBytes)) as CatalogRecipe[];
  if (!Array.isArray(recipes) || recipes.length !== manifest.recipeCount) throw new Error("Invalid encrypted catalog");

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
