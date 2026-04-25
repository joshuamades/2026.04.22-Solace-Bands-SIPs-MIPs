import React from "react";
import { GiftBox } from "./GiftBox";
import { Cta } from "./Cta";
import containerBg from "../images/Container.png";
import logo from "../images/Logo.webp";
import textGuide from "../images/text_guide.png";

export const Scene1 = ({ onBoxTap, onShopNow, showCta = true }) => {
  return (
    <main className="scene flex flex-col items-center h-full px-6 pt-10 pb-8">
      <div className="scene__heading text-center mb-8">
        <img
          src={logo}
          alt="Solace"
          draggable="false"
          className="mx-auto h-6 w-auto mb-12 select-none"
        />
        <img
          src={textGuide}
          alt="Tap a box to claim your band."
          draggable="false"
          className="mx-auto w-[80%] h-auto select-none"
        />
      </div>

      <div className="flex-1 w-full flex items-center justify-center mb-24">
        <div
          className="boxes-container"
          style={{ backgroundImage: `url(${containerBg})` }}
        >
          <div className="boxes-grid">
            <GiftBox onClick={() => onBoxTap?.(0)} />
            <GiftBox onClick={() => onBoxTap?.(1)} />
            <GiftBox onClick={() => onBoxTap?.(2)} />
            <GiftBox onClick={() => onBoxTap?.(3)} />
          </div>
        </div>
      </div>

      {showCta && <Cta className="w-54 mt-auto" onClick={onShopNow} />}
    </main>
  );
};
