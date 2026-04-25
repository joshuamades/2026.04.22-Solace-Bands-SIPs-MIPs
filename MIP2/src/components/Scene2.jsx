import React, { useEffect, useState } from "react";
import { GiftBox } from "./GiftBox";
import { Cta } from "./Cta";
import { Scene1 } from "./Scene1";
import watch1 from "../images/watch_1.webp";
import watch2 from "../images/watch_2.webp";
import watch3 from "../images/watch_3.webp";
import watch4 from "../images/watch_4.webp";
import tapToOpen from "../images/tap_to_open.png";
import congrats from "../images/Congrats!.png";

const watches = [watch1, watch2, watch3, watch4];

export const Scene2 = ({ onBoxOpen, onShopNow, lidOpen = false, watchIndex = 0 }) => {
  const watchSrc = watches[watchIndex] ?? watches[0];
  const [boxHidden, setBoxHidden] = useState(false);

  useEffect(() => {
    if (!lidOpen) {
      setBoxHidden(false);
      return;
    }
    const t = setTimeout(() => setBoxHidden(true), 800);
    return () => clearTimeout(t);
  }, [lidOpen]);

  return (
    <div className="relative w-full h-full">
      <div className="absolute inset-0 z-0 pointer-events-none select-none blur-sm" aria-hidden="true">
        <Scene1 showCta={false} />
      </div>

      <div
        className="absolute bg-black/70 pointer-events-none z-10"
        style={{ inset: "-9999px" }}
        aria-hidden="true"
      />

      <main className="relative z-20 flex flex-col items-center h-full px-6 pt-16 pb-8">
        <img
          src={lidOpen ? congrats : tapToOpen}
          alt={lidOpen ? "Congrats!" : "Tap to Open"}
          draggable="false"
          className="w-[90vw] mb-4 h-auto select-none pointer-events-none mt-10"
        />

        <div className="flex-1 w-full flex items-center justify-center">
          <div className="relative w-[120vw] aspect-square mt-14">
            <div
              className={`absolute inset-0 transition-opacity duration-500 ${
                boxHidden ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
            >
              <GiftBox
                onClick={lidOpen ? undefined : onBoxOpen}
                lidOpen={lidOpen}
                lidClassName="origin-[50%_20%] -translate-y-[55%] -rotate-[-30deg] scale-90"
                className="absolute inset-0"
              />
            </div>

            <img
              src={watchSrc}
              alt=""
              draggable="false"
              className={`absolute left-1/2 top-[36%] -translate-x-1/2 -translate-y-1/2 w-[150%] z-50 pointer-events-none select-none transition-all duration-700 ease-out ${
                lidOpen
                  ? boxHidden
                    ? "opacity-100 scale-140 !top-1/3"
                    : "opacity-100 scale-110"
                  : "opacity-0 scale-120"
              }`}
            />
          </div>
        </div>

        <Cta className="w-54 mt-auto" onClick={onShopNow} />
      </main>
    </div>
  );
};
