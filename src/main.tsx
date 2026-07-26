import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app/App";
import { AssetResolverProvider } from "./content/AssetImage";
import { loadEncryptedArchive, type UnlockedArchive } from "./content/loadEncryptedArchive";
import { UnlockPage } from "./features/unlock/UnlockPage";
import "./app/styles.css";

function Root() {
  const [archive, setArchive] = useState<UnlockedArchive | null>(null);
  if (!archive) return <UnlockPage onUnlock={async (password) => setArchive(await loadEncryptedArchive(password))} />;
  return <AssetResolverProvider value={archive.resolveAsset}><App recipes={archive.recipes} onLock={() => { archive.dispose(); setArchive(null); }} /></AssetResolverProvider>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><Root /></StrictMode>);
