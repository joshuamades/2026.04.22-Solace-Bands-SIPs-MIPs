import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import landscapeVideo from "../images/landscape_endscene.mp4";
import portraitVideo from "../images/portrait_endscene.mp4";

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
  const isLandscape = useIsLandscape();
  const videoRef = useRef(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const tryPlay = () => {
      const p = v.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    };
    tryPlay();
  }, [isLandscape]);

  const handleClick = () => {
    const mraid = window.mraid || {};
    if (mraid.open && typeof mraid.open === "function") {
      mraid.open();
    } else if (typeof window.open === "function") {
      window.open();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick();
    }
  };

  return createPortal(
    <div
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label="Shop Now"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 9999,
        cursor: "pointer",
        background: "#000",
        outline: "none",
      }}
    >
      <video
        ref={videoRef}
        key={isLandscape ? "landscape" : "portrait"}
        src={isLandscape ? landscapeVideo : portraitVideo}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          pointerEvents: "none",
          userSelect: "none",
        }}
      />
    </div>,
    document.body
  );
};

export default EndScene;
