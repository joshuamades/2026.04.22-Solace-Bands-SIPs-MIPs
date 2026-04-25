import React from "react";
import ctaButton from "../images/ctaButton.png";

export const Cta = ({ className = "" }) => {
  const mraid = window.mraid || {};

  const handleCTA = () => {
    if (mraid.open && typeof mraid.open === "function") {
      mraid.open();
    } else {
      window.open();
    }
  };

  return (
    <div className={`flex justify-center items-center ${className}`}>
      <button
        className="animate-pulsing inline-block mt-5"
        onClick={handleCTA}
      >
        <img
          src={ctaButton}
          alt="Shop Now"
          className="h-12 object-contain block"
        />
      </button>
    </div>
  );
};
