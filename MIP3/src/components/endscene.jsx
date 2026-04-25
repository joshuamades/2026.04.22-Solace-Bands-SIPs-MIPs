import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import bgEndcard from "../images/BG_ENDCARD.png";
import logo from "../images/LOGO.png";
import topText from "../images/top_text.png";
import subText from "../images/sub_text.png";
import image1 from "../images/image_1.png";
import image2 from "../images/image_2.png";
import image3 from "../images/image_3.png";
import image4 from "../images/image_4.png";
import { Cta } from "./Cta";

const PRODUCT_IMAGES = [image1, image2, image3, image4];
const SWAP_MS = 2200;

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

export const EndScene = () => {
  const [idx, setIdx] = useState(0);
  const isLandscape = useIsLandscape();

  useEffect(() => {
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % PRODUCT_IMAGES.length);
    }, SWAP_MS);
    return () => clearInterval(id);
  }, []);

  const handleEndCardClick = () => {
    const mraid = window.mraid || {};
    if (mraid.open && typeof mraid.open === "function") {
      mraid.open();
    } else {
      window.open();
    }
  };

  const productStage = (
    <div className="relative w-full aspect-square max-w-[280px] flex items-center justify-center">
      <AnimatePresence mode="wait">
        <motion.img
          key={idx}
          src={PRODUCT_IMAGES[idx]}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-contain"
          initial={{ opacity: 0, scale: 0.4, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.2, rotate: 8 }}
          transition={{
            duration: 0.55,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
      </AnimatePresence>
    </div>
  );

  const logoEl = (
    <div className="w-full flex justify-center animate-endcard-fade-in">
      <img src={logo} alt="Solace" className="h-7 mb-4 object-contain" />
    </div>
  );

  const headlineEl = (
    <div className="w-full flex flex-col items-center animate-endcard-headline">
      <img
        src={topText}
        alt="Buy 2 Get 1 Free"
        draggable={false}
        className={isLandscape ? "w-full object-contain" : "w-[90%] object-contain"}
      />
      <img
        src={subText}
        alt="+ Lifetime Warranty"
        draggable={false}
        className={
          isLandscape
            ? "w-[88%] object-contain mt-3"
            : "w-[80%] object-contain mt-4"
        }
      />
    </div>
  );

  const ctaEl = (
    <div className="animate-endcard-cta">
      <Cta />
    </div>
  );

  return (
    <div
      className="relative w-full h-full overflow-hidden cursor-pointer"
      onClick={handleEndCardClick}
      role="button"
      tabIndex={0}
    >
      {createPortal(
        <img
          src={bgEndcard}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{
            position: "fixed",
            inset: 0,
            width: "100vw",
            height: "100vh",
            objectFit: "cover",
            pointerEvents: "none",
            zIndex: 0,
          }}
        />,
        document.body
      )}
      {isLandscape ? (
        <div className="relative flex flex-row items-stretch w-full h-full px-4 py-8">
          <div className="flex-1 flex items-center justify-center animate-endcard-product">
            {productStage}
          </div>
          <div className="flex-1 flex flex-col items-center justify-between py-2">
            {logoEl}
            {headlineEl}
            {ctaEl}
          </div>
        </div>
      ) : (
        <div className="relative flex flex-col items-center w-full h-full px-6 pt-8 pb-8">
          <div className="mt-4">{logoEl}</div>
          <div className="mt-6 w-full">{headlineEl}</div>
          <div className="flex-1 w-full flex items-center justify-center animate-endcard-product">
            {productStage}
          </div>
          {ctaEl}
        </div>
      )}
    </div>
  );
};

export default EndScene;
