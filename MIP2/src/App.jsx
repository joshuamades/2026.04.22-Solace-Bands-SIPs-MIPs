import { useEffect, useRef, useState } from "react";
import { Scene1 } from "./components/Scene1";
import { Scene2 } from "./components/Scene2";
import { EndScene } from "./components/endscene";
import useScaleUI from "./hooks/useScaleUI";
import { useSound } from "./hooks/useSound";
import clickSfx from "./images/sfx/click2.wav";
import openSfx from "./images/sfx/open.mp3";
import endSceneSfx from "./images/sfx/endscene.mp3";

const END_SCENE_DELAY_MS = 2200;

function App() {
  const { appRef, wrapperRef } = useScaleUI(420, 820);
  const [scene, setScene] = useState(1);
  const [lidOpen, setLidOpen] = useState(false);
  const [selectedBox, setSelectedBox] = useState(0);

  const playClick = useSound(clickSfx);
  const playOpen = useSound(openSfx);
  const playEndScene = useSound(endSceneSfx);
  const endScenePlayedRef = useRef(false);

  const handleBoxTap = (index) => {
    playClick();
    setSelectedBox(index);
    setScene(2);
  };

  const handleBoxOpen = () => {
    playOpen();
    setLidOpen(true);
  };

  useEffect(() => {
    if (!lidOpen) return;
    const t = setTimeout(() => {
      if (!endScenePlayedRef.current) {
        endScenePlayedRef.current = true;
        playEndScene();
      }
      setScene(3);
    }, END_SCENE_DELAY_MS);
    return () => clearTimeout(t);
  }, [lidOpen, playEndScene]);

  return (
    <div ref={wrapperRef} className="app-wrapper">
      <div ref={appRef} className="app">
        {scene === 1 && (
          <div key="scene-1" className="w-full h-full animate-scene-fade-in">
            <Scene1 onBoxTap={handleBoxTap} />
          </div>
        )}
        {scene === 2 && (
          <div key="scene-2" className="w-full h-full animate-scene-zoom-in">
            <Scene2
              onBoxOpen={handleBoxOpen}
              lidOpen={lidOpen}
              watchIndex={selectedBox}
            />
          </div>
        )}
      </div>
      {scene === 3 && <EndScene />}
    </div>
  );
}

export default App;
