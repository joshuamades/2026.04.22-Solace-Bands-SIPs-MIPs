import React, { useState } from "react";
import backBox from "../images/back_box.webp";
import frontBox from "../images/front_box.webp";
import topCoverBox from "../images/top_cover_box.webp";

const layerBase = "absolute block pointer-events-none select-none";

export const GiftBox = ({ className = "", onClick, lidOpen = false, lidClassName = "" }) => {
  const [tapping, setTapping] = useState(false);

  const handleClick = () => {
    if (tapping) return;
    setTapping(true);
    setTimeout(() => {
      setTapping(false);
      onClick?.();
    }, 350);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`relative w-full aspect-square bg-transparent border-0 p-0 cursor-pointer outline-none transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 ${
        tapping ? "animate-tap-pulse" : ""
      } ${className}`}
    >
      <img
        src={backBox}
        alt=""
        draggable="false"
        className={`${layerBase} z-10 w-[84%] left-[8%] top-[14%]`}
      />
      <img
        src={frontBox}
        alt=""
        draggable="false"
        className={`${layerBase} z-20 w-[84%] left-[8%] bottom-[14%]`}
      />
      <img
        src={topCoverBox}
        alt=""
        draggable="false"
        className={`${layerBase} z-30 w-full left-0 top-0 origin-[50%_70%] transition-transform duration-500 ${
          lidOpen ? (lidClassName || "-translate-y-[40%] -rotate-6") : ""
        }`}
      />
    </button>
  );
};
