import { createContext, type ImgHTMLAttributes, useContext, useEffect, useState } from "react";

export type AssetResolver = (asset: string) => Promise<string>;

const AssetResolverContext = createContext<AssetResolver>(async (asset) => asset);

export const AssetResolverProvider = AssetResolverContext.Provider;

export function AssetImage({ src = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const resolveAsset = useContext(AssetResolverContext);
  const [resolved, setResolved] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setResolved("");
    setFailed(false);
    if (!src) return () => { active = false; };
    resolveAsset(src).then((value) => { if (active) setResolved(value); }).catch(() => {
      if (!active) return;
      setFailed(true);
      if (attempt < 1) window.setTimeout(() => { if (active) setAttempt((value) => value + 1); }, 900);
    });
    return () => { active = false; };
  }, [attempt, resolveAsset, src]);

  return <img {...props} src={resolved || undefined} data-loading={!resolved || undefined} data-error={failed || undefined} />;
}
