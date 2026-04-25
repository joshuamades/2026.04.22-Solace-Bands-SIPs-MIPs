import "./style.css";
import Phaser from "phaser";

import { mraidAdNetworks, networkPlugin } from "./networkPlugin.js";

import { Game } from "./scenes/Game";
import { Preloader } from "./scenes/Preloader";
import { config } from "./config.js";
import { EndScene } from "./scenes/EndScene.js";



const gameConfig = {
  type: Phaser.AUTO,
  parent: "ad-container",
  width: 1080,
  height: 1920,
  backgroundColor: "#ffffff",
  transparent: false,
  scale: {
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [Preloader, Game, EndScene],
};

function initializePhaserGame() {
  return new Phaser.Game(gameConfig);
}

function bindResponsiveResize(game) {
  const getViewportSize = () => {
    if (window.visualViewport) {
      return {
        width: Math.max(Math.round(window.visualViewport.width), 1),
        height: Math.max(Math.round(window.visualViewport.height), 1),
      };
    }
    return {
      width: Math.max(window.innerWidth, 1),
      height: Math.max(window.innerHeight, 1),
    };
  };

  const applyResize = () => {
    // Phaser creates the canvas asynchronously; guard until it's ready
    if (!game.isBooted || !game.canvas) {
      return;
    }
    const { width, height } = getViewportSize();
    const container = document.getElementById("ad-container");
    const app = document.getElementById("app");

    if (container) {
      container.style.width = `${width}px`;
      container.style.height = `${height}px`;
    }
    if (app) {
      app.style.width = `${width}px`;
      app.style.height = `${height}px`;
    }

    game.scale.resize(width, height);
    game.scale.refresh();
  };

  let rafId = null;
  const scheduleResize = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
    }
    rafId = requestAnimationFrame(() => {
      applyResize();
      // iOS can report final viewport size slightly later after rotation.
      window.setTimeout(applyResize, 120);
    });
  };

  window.addEventListener("resize", scheduleResize);
  window.addEventListener("orientationchange", scheduleResize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleResize);
  }
  game.events.once("destroy", () => {
    window.removeEventListener("resize", scheduleResize);
    window.removeEventListener("orientationchange", scheduleResize);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener("resize", scheduleResize);
    }
  });

  // Run once the game is booted so scale manager has a canvas to resize
  if (game.isBooted) {
    scheduleResize();
  } else {
    game.events.once(Phaser.Core.Events.READY, scheduleResize);
  }
}

function setupGameInitialization(adNetworkType) {
  const game = initializePhaserGame();
  bindResponsiveResize(game);

  // Global audio unlocker for all mobile devices (iOS/Android)
  const unlockAudio = () => {
    if (game.sound) {
      if (typeof game.sound.unlock === 'function') {
        game.sound.unlock();
      }
      
      const ctx = game.sound.context;
      if (ctx) {
        if (ctx.state !== 'running') {
          ctx.resume().catch(() => {});
        }

        // AGGRESSIVE JUMPSTART: Play a silent buffer synchronously.
        // This is the most reliable way to unlock WebAudio on iOS 15+.
        try {
          const source = ctx.createBufferSource();
          source.buffer = ctx.createBuffer(1, 1, 22050);
          source.connect(ctx.destination);
          source.start(0);
        } catch (e) {
          console.warn("Silent unlock buffer failed:", e);
        }
      }

      game.sound.mute = false;
      game.sound.setVolume(1);
      window.hasInteracted = true;

      // Also try to play the 'switch' sound if it exists as a fallback
      if (game.cache.audio.exists('switch')) {
          game.sound.play('switch', { volume: 0.001 });
      }
    }
    
    const events = ['touchstart', 'touchend', 'mousedown', 'pointerdown', 'pointerup', 'click'];
    events.forEach(e => window.removeEventListener(e, unlockAudio, true));
  };

  const events = ['touchstart', 'touchend', 'mousedown', 'pointerdown', 'pointerup', 'click'];
  events.forEach(e => window.addEventListener(e, unlockAudio, true));

  if (mraidAdNetworks.has(adNetworkType)) {
    networkPlugin.initMraid(() => game);
  } else {
    // vungle, google ads, facebook, tiktok
    return game;
  }
}

setupGameInitialization(config.adNetworkType);
