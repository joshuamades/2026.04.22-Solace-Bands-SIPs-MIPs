import React from "react";
import shopNow from "../images/Shop_Now.webp";

export const Cta = ({ className = "", onClick }) => {
  const mraid = window.mraid || {};

  const handleCTA = () => {
    onClick?.();
    if (mraid.open && typeof mraid.open === "function") {
      mraid.open();
    } else {
      window.open();
    }
  };

  return (
    <button
      type="button"
      onClick={handleCTA}
      aria-label="Shop Now"
      className={`animate-pulsing relative bg-transparent border-0 p-0 cursor-pointer outline-none ${className}`}
    >
      <img
        src={shopNow}
        alt="Shop Now"
        draggable="false"
        className="block w-full h-auto select-none pointer-events-none"
      />
    </button>
  );
};
