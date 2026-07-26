import { createContext, type ImgHTMLAttributes, useContext, useEffect, useState } from "react";

export type AssetResolver = (asset: string) => Promise<string>;

const AssetResolverContext = createContext<AssetResolver>(async (asset) => asset);

export const AssetResolverProvider = AssetResolverContext.Provider;

export function AssetImage({ src = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const resolveAsset = useContext(AssetResolverContext);
  const [resolved, setResolved] = useState("");

  useEffect(() => {
    let active = true;
    setResolved("");
    if (!src) return () => { active = false; };
    resolveAsset(src).then((value) => { if (active) setResolved(value); }).catch(() => { if (active) setResolved(""); });
    return () => { active = false; };
  }, [resolveAsset, src]);

  return <img {...props} src={resolved || undefined} data-loading={!resolved || undefined} />;
}
