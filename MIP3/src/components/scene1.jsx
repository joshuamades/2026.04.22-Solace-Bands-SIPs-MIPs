import React, { useEffect, useRef, useState } from "react";
import productCover from "../images/product_cover.png";
import logo from "../images/LOGO.png";
import image1 from "../images/image_1.png";
import image2 from "../images/image_2.png";
import image3 from "../images/image_3.png";
import image4 from "../images/image_4.png";
import textGuide from "../images/text_guide.png";
import handPointer from "../images/hand-pointer.webp";
import scratchingSfx from "../images/sfx/scratching.wav";
import revealSfx from "../images/sfx/reveal.wav";
import { Cta } from "./Cta";

const PRODUCTS = [
  { id: 1, reveal: image1 },
  { id: 2, reveal: image2 },
  { id: 3, reveal: image3 },
  { id: 4, reveal: image4 },
];

const REVEAL_THRESHOLD = 0.55;

const SCRATCH_VOLUME = 0.6;
const REVEAL_VOLUME = 0.8;

const sharedScratchAudio =
  typeof window !== "undefined" ? new Audio(scratchingSfx) : null;
if (sharedScratchAudio) {
  sharedScratchAudio.loop = true;
  sharedScratchAudio.volume = 0;
  sharedScratchAudio.muted = true;
  sharedScratchAudio.preload = "auto";
  sharedScratchAudio.load();
}

const revealAudioPool =
  typeof window !== "undefined"
    ? Array.from({ length: 4 }, () => {
        const a = new Audio(revealSfx);
        a.volume = REVEAL_VOLUME;
        a.preload = "auto";
        a.load();
        return a;
      })
    : [];
let revealPoolIdx = 0;

let audioPrimed = false;
const primeAudio = () => {
  if (audioPrimed) return;
  audioPrimed = true;
  if (sharedScratchAudio) {
    sharedScratchAudio.muted = true;
    sharedScratchAudio.volume = 0;
    const p = sharedScratchAudio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        sharedScratchAudio.pause();
        sharedScratchAudio.currentTime = 0;
        sharedScratchAudio.muted = false;
      }).catch(() => {
        sharedScratchAudio.muted = false;
      });
    }
  }
  revealAudioPool.forEach((a) => {
    const prevVol = a.volume;
    a.muted = true;
    const p = a.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        a.pause();
        a.currentTime = 0;
        a.muted = false;
        a.volume = prevVol;
      }).catch(() => {
        a.muted = false;
      });
    }
  });
};

if (typeof window !== "undefined") {
  const primeHandler = () => primeAudio();
  window.addEventListener("pointerdown", primeHandler, true);
  window.addEventListener("touchstart", primeHandler, true);
  window.addEventListener("mousedown", primeHandler, true);
  window.addEventListener("keydown", primeHandler, true);
}

const playRevealSfx = () => {
  if (!revealAudioPool.length) return;
  const audio = revealAudioPool[revealPoolIdx];
  revealPoolIdx = (revealPoolIdx + 1) % revealAudioPool.length;
  try {
    audio.currentTime = 0;
  } catch {
    /* not loaded yet */
  }
  audio.muted = false;
  audio.volume = REVEAL_VOLUME;
  const p = audio.play();
  if (p && typeof p.catch === "function") {
    p.catch(() => {});
  }
};

const startSharedScratchSfx = () => {
  const audio = sharedScratchAudio;
  if (!audio) return;
  audio.muted = false;
  audio.volume = SCRATCH_VOLUME;
  const p = audio.play();
  if (p && typeof p.catch === "function") p.catch(() => {});
};

const stopSharedScratchSfx = () => {
  const audio = sharedScratchAudio;
  if (!audio) return;
  audio.volume = 0;
};

function ScratchCard({
  revealSrc,
  revealed,
  onRevealed,
  size,
  productSize,
  showHint,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const coverImgRef = useRef(null);
  const logoImgRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const checkTimerRef = useRef(0);
  const finishedRef = useRef(false);
  const [hideHint, setHideHint] = useState(false);
  const startScratchSfx = startSharedScratchSfx;
  const stopScratchSfx = stopSharedScratchSfx;
  const playReveal = playRevealSfx;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    canvas.style.width = `${size.w}px`;
    canvas.style.height = `${size.h}px`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cover = new Image();
    const logoImg = new Image();
    let loaded = 0;
    const paint = () => {
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, size.w, size.h);
      ctx.drawImage(cover, 0, 0, size.w, size.h);
      const logoW = size.w * 0.5;
      const ratio = logoImg.height / logoImg.width || 0.15;
      const logoH = logoW * ratio;
      ctx.drawImage(
        logoImg,
        (size.w - logoW) / 2,
        (size.h - logoH) / 2,
        logoW,
        logoH
      );
    };
    const onLoad = () => {
      loaded += 1;
      if (loaded === 2) paint();
    };
    cover.onload = onLoad;
    logoImg.onload = onLoad;
    cover.src = productCover;
    logoImg.src = logo;
    coverImgRef.current = cover;
    logoImgRef.current = logoImg;
  }, [size.w, size.h]);

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / size.w;
    const scaleY = rect.height / size.h;
    const point = e.touches ? e.touches[0] : e;
    return {
      x: (point.clientX - rect.left) / scaleX,
      y: (point.clientY - rect.top) / scaleY,
    };
  };

  const scratchAt = (x, y) => {
    const ctx = canvasRef.current.getContext("2d");
    ctx.globalCompositeOperation = "destination-out";
    const radius = Math.max(size.w, size.h) * 0.11;
    if (lastPointRef.current) {
      ctx.beginPath();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = radius * 2;
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    lastPointRef.current = { x, y };
  };

  const checkReveal = () => {
    if (finishedRef.current) return;
    const now = performance.now();
    if (now - checkTimerRef.current < 120) return;
    checkTimerRef.current = now;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { width, height } = canvas;
    const step = 8;
    const data = ctx.getImageData(0, 0, width, height).data;
    let cleared = 0;
    let sampled = 0;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const idx = (y * width + x) * 4 + 3;
        if (data[idx] === 0) cleared += 1;
        sampled += 1;
      }
    }
    if (cleared / sampled >= REVEAL_THRESHOLD) {
      finishedRef.current = true;
      stopScratchSfx();
      playReveal();
      const fadeStart = performance.now();
      const fadeMs = 350;
      const tick = () => {
        const t = Math.min(1, (performance.now() - fadeStart) / fadeMs);
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = `rgba(0,0,0,${0.25 + t * 0.75})`;
        ctx.fillRect(0, 0, size.w, size.h);
        ctx.restore();
        if (t < 1) requestAnimationFrame(tick);
        else onRevealed();
      };
      requestAnimationFrame(tick);
    }
  };

  const onDown = (e) => {
    if (revealed) return;
    if (e.cancelable) e.preventDefault();
    isDrawingRef.current = true;
    lastPointRef.current = null;
    setHideHint(true);
    startScratchSfx();
    const { x, y } = getPos(e);
    scratchAt(x, y);
  };
  const onMove = (e) => {
    if (!isDrawingRef.current || revealed) return;
    if (e.cancelable) e.preventDefault();
    startScratchSfx();
    const { x, y } = getPos(e);
    scratchAt(x, y);
    checkReveal();
  };
  const onUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
    stopScratchSfx();
    checkReveal();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const opts = { passive: false };
    canvas.addEventListener("touchstart", onDown, opts);
    canvas.addEventListener("touchmove", onMove, opts);
    canvas.addEventListener("touchend", onUp, opts);
    canvas.addEventListener("touchcancel", onUp, opts);
    return () => {
      canvas.removeEventListener("touchstart", onDown, opts);
      canvas.removeEventListener("touchmove", onMove, opts);
      canvas.removeEventListener("touchend", onUp, opts);
      canvas.removeEventListener("touchcancel", onUp, opts);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed]);

  return (
    <div
      ref={containerRef}
      className="relative select-none"
      style={{ width: size.w, height: size.h }}
    >
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <img
          src={revealSrc}
          alt=""
          draggable={false}
          className="object-contain"
          style={{ width: productSize.w, height: productSize.h }}
        />
      </div>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 rounded-md touch-none"
        style={{
          opacity: revealed ? 0 : 1,
          transition: "opacity 200ms ease-out",
          pointerEvents: revealed ? "none" : "auto",
        }}
        onMouseDown={onDown}
        onMouseMove={onMove}
        onMouseUp={onUp}
        onMouseLeave={onUp}
      />
      {showHint && !revealed && !hideHint && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <img
            src={handPointer}
            alt=""
            draggable={false}
            className="animate-scratch-hint drop-shadow-lg"
            style={{ width: size.w * 0.45, height: "auto" }}
          />
        </div>
      )}
    </div>
  );
}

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

export const Scene1 = ({ onAllRevealed }) => {
  const [revealedIds, setRevealedIds] = useState(() => new Set());
  const isLandscape = useIsLandscape();

  const handleRevealed = (id) => {
    setRevealedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const allRevealed = revealedIds.size === PRODUCTS.length;

  useEffect(() => {
    if (allRevealed && onAllRevealed) {
      const t = setTimeout(onAllRevealed, 600);
      return () => clearTimeout(t);
    }
  }, [allRevealed, onAllRevealed]);
  const nextHintId =
    PRODUCTS.find((p) => !revealedIds.has(p.id))?.id ?? null;

  const cardSize = isLandscape
    ? { w: 140, h: 180 }
    : { w: 180, h: 240 };
  const productSize = isLandscape
    ? { w: 110, h: 110 }
    : { w: 140, h: 140 };

  const grid = (
    <div className={isLandscape ? "grid grid-cols-2 gap-2" : "mt-[8vh] grid grid-cols-2 gap-3"}>
      {PRODUCTS.map((p) => {
        const isRevealed = revealedIds.has(p.id);
        return (
          <ScratchCard
            key={p.id}
            revealSrc={p.reveal}
            revealed={isRevealed}
            onRevealed={() => handleRevealed(p.id)}
            size={cardSize}
            productSize={productSize}
            showHint={p.id === nextHintId}
          />
        );
      })}
    </div>
  );

  const logoEl = (
    <div className="w-full flex justify-center">
      <img src={logo} alt="Solace" className="h-6 mb-4 object-contain" />
    </div>
  );

  const guideEl = (
    <div className="w-full flex justify-center">
      <img
        src={textGuide}
        alt="Scratch every item to unlock the surprise"
        className="w-full object-contain"
      />
    </div>
  );

  const ctaEl = (
    <div className={allRevealed ? "" : "pointer-events-none"}>
      <Cta />
    </div>
  );

  if (isLandscape) {
    return (
      <div className="flex flex-row items-stretch w-full h-full bg-white px-4 py-4">
        <div className="flex-1 flex items-center justify-center">
          {grid}
        </div>
        <div className="flex-1 flex flex-col items-center justify-center py-2">
          {logoEl}
          <div className="mt-3 w-full">{guideEl}</div>
          <div className="mt-5">{ctaEl}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center w-full h-full bg-white px-6 pt-8 pb-8">
      <div className="w-full flex mt-4 justify-center">
        <img src={logo} alt="Solace" className="h-5 object-contain" />
      </div>

      <div className="w-full flex justify-center mt-5">
        <img
          src={textGuide}
          alt="Scratch every item to unlock the surprise"
          className="w-full mt-2 object-contain"
        />
      </div>

      {grid}

      <div
        className={`mt-auto ${allRevealed ? "" : "pointer-events-none"}`}
      >
        <Cta />
      </div>
    </div>
  );
};

export default Scene1;
