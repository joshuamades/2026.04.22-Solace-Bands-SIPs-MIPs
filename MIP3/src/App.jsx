import { useEffect, useState } from "react";
import Scene1 from "./components/scene1";
import EndScene from "./components/endscene";
import useScaleUI from "./hooks/useScaleUI";

const useIsLandscape = () => {
  const [isLandscape, setIsLandscape] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(orientation: landscape)").matches
      : false
  );
  useEffect(() => {
    const mql = window.matchMedia("(orientation: landscape)");
    const handler = (e) => setIsLandscape(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, []);
  return isLandscape;
};

function App() {
  const [showEnd, setShowEnd] = useState(false);
  const isLandscape = useIsLandscape();

  const stageW = isLandscape ? 820 : 420;
  const stageH = isLandscape ? 420 : 820;

  const { appRef, wrapperRef } = useScaleUI(stageW, stageH);

  return (
    <div ref={wrapperRef} className="app-wrapper">
      <div ref={appRef} className="app">
        {showEnd ? <EndScene /> : <Scene1 onAllRevealed={() => setShowEnd(true)} />}
      </div>
    </div>
  );
}

export default App;
