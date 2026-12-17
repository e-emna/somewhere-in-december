import { useEffect, useState } from "react";
import { Experience } from "./scene/Scene.tsx";
import { Overlays } from "./ui/Overlays.tsx";
import { LoadingScreen } from "./ui/LoadingScreen.tsx";
import { useGiftStore } from "./store/useGiftStore.ts";

function App() {
  const ready = useGiftStore((s) => s.ready && s.sceneReady);
  const sceneReady = useGiftStore((s) => s.sceneReady);
  const [sceneOn, setSceneOn] = useState(false);
  const [loadingGone, setLoadingGone] = useState(false);

  useEffect(() => {
    const fontsReady =
      typeof document !== "undefined" && document.fonts
        ? Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 4000)),
          ])
        : Promise.resolve();
    const minDelay = new Promise((resolve) => window.setTimeout(resolve, 1600));

    // procedural textures sample canvas fonts — mount once they are ready
    fontsReady.then(() => setSceneOn(true));
    Promise.all([fontsReady, minDelay]).then(() => useGiftStore.getState().setReady());
  }, []);

  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setLoadingGone(true), 1200);
    return () => window.clearTimeout(id);
  }, [ready]);

  return (
    <main data-scene-ready={sceneReady ? "true" : "false"} className="keepsake-main relative w-full overflow-hidden">
      {sceneOn && (
        <div className="absolute inset-0">
          <Experience />
        </div>
      )}

      <Overlays />

      {!loadingGone && <LoadingScreen fading={ready} />}
    </main>
  );
}

export default App;
