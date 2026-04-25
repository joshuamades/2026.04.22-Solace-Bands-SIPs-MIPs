import Phaser from "phaser";
import { adStart, onCtaPressed, onAudioVolumeChange } from "../networkPlugin";

export class EndScene extends Phaser.Scene {
  constructor() {
    super("EndScene");
  }

  init() {
    console.log("%cSCENE::EndScene", "color: #fff; background: rgb(255,106,0);");
    this.activeVideo = null;
    this.viewportLayoutTimeout = null;
    this.lastW = 0;
    this.lastH = 0;
  }

  adNetworkSetup() {
    adStart();
    onAudioVolumeChange(this.scene);
  }

  create() {
    this.adNetworkSetup();

    // Explicitly resume audio context for iOS/Chrome
    const ctx = this.sound && this.sound.context;
    if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
      try {
        ctx.resume().catch(() => {});
      } catch (e) {}
    }
    if (this.sound && typeof this.sound.unlock === 'function') {
      this.sound.unlock();
    }

    if (this.sound.get("bgm")) this.sound.stopByKey("bgm");

    const W = this.scale.width;
    const H = this.scale.height;

    // White background fallback
    this.bg = this.add.rectangle(0, 0, W, H, 0xffffff).setOrigin(0, 0).setDepth(0);

    // Create both video objects (hidden by default)
    this.portraitVideo = this.add.video(W * 0.5, H * 0.5, "endcardPortrait")
      .setMute(true)
      .setDepth(1)
      .setVisible(false);

    this.landscapeVideo = this.add.video(W * 0.5, H * 0.5, "endcardLandscape")
      .setMute(true)
      .setDepth(1)
      .setVisible(false);

    // Tap anywhere = CTA (Scene-level listener on pointerup for best popup compatibility)
    this.input.on("pointerup", () => onCtaPressed());

    // Interaction fallback for video (Ensure it plays if blocked by browser)
    this.input.once("pointerdown", () => {
      if (this.activeVideo && !this.activeVideo.isPlaying()) {
        console.log("[EndScene] Interaction-triggered video play");
        this.activeVideo.play(true);
      }
    });

    this._applyLayout();
    this._bindResize();
  }

  _applyLayout() {
    const W = this.scale.width;
    const H = this.scale.height;
    
    // Avoid redundant layout passes if dimensions haven't changed
    if (W === this.lastW && H === this.lastH) return;
    this.lastW = W;
    this.lastH = H;

    const isLandscape = W > H;

    // Always keep camera matching real viewport
    this.cameras.main.setSize(W, H);
    if (this.bg) this.bg.setSize(W, H);

    if (isLandscape) {
      const multiplier = this._getLandscapeMultiplier(W, H);
      this._showVideo(this.landscapeVideo, this.portraitVideo, W, H, multiplier);
    } else {
      const multiplier = this._getPortraitMultiplier(W, H);
      this._showVideo(this.portraitVideo, this.landscapeVideo, W, H, multiplier);
    }
  }

  // Returns a reduced multiplier for the three known small-portrait sizes
  _getPortraitMultiplier(W, H) {
    const TOLERANCE = 50;
    const smallSizes = [
      { w: 414, h: 896 },
      { w: 390, h: 844 },
      { w: 430, h: 930 },
    ];

    const matches = (w, h) =>
      smallSizes.some(
        s => Math.abs(w - s.w) <= TOLERANCE && Math.abs(h - s.h) <= TOLERANCE
      );

    const wIW = window.innerWidth   || 0;
    const wIH = window.innerHeight  || 0;
    const wSW = window.screen?.width  || 0;
    const wSH = window.screen?.height || 0;

    console.log(`[EndScene] portrait dims — Phaser:${W}x${H} inner:${wIW}x${wIH} screen:${wSW}x${wSH}`);

    const isSmall = matches(W, H) || matches(wIW, wIH) || matches(wSW, wSH);
    console.log(`[EndScene] portrait isSmall=${isSmall} → multiplier=${isSmall ? 0.85 : 1.0}`);

    return isSmall ? 0.85 : 1.0;
  }

  // Returns a reduced multiplier for the three known small-landscape sizes
  _getLandscapeMultiplier(W, H) {
    const TOLERANCE = 50;
    const smallSizes = [
      { w: 932, h: 430 },
      { w: 844, h: 390 },
      { w: 896, h: 414 },
    ];

    const matches = (w, h) =>
      smallSizes.some(
        s => Math.abs(w - s.w) <= TOLERANCE && Math.abs(h - s.h) <= TOLERANCE
      );

    // Check Phaser scale, window inner, and screen dimensions
    const wIW = window.innerWidth   || 0;
    const wIH = window.innerHeight  || 0;
    const wSW = window.screen?.width  || 0;
    const wSH = window.screen?.height || 0;

    console.log(`[EndScene] landscape dims — Phaser:${W}x${H} inner:${wIW}x${wIH} screen:${wSW}x${wSH}`);

    const isSmall = matches(W, H) || matches(wIW, wIH) || matches(wSW, wSH);
    console.log(`[EndScene] isSmall=${isSmall} → multiplier=${isSmall ? 0.85 : 0.998}`);

    return isSmall ? 0.85 : 0.998;
  }



  _showVideo(show, hide, W, H, sizeMultiplier = 1.0) {
    // Pause & hide the inactive video
    if (hide && hide !== show) {
      hide.setVisible(false);
      try { if (hide.isPlaying()) hide.stop(); } catch(e) {}
    }

    if (!show) return;

    // Pin to camera (no scroll)
    show.setScrollFactor(0);
    this.activeVideo = show;

    const sizeAndReveal = (vwParam, vhParam) => {
      if (this.activeVideo !== show) return;

      const W2 = this.scale.width;
      const H2 = this.scale.height;

      // Detect video dimensions
      const vw = vwParam || show.width || show.video?.videoWidth;
      const vh = vhParam || show.height || show.video?.videoHeight;

      // If dimensions are still default (256) or 0, we can't scale correctly yet.
      // Most videos are > 256px wide.
      if (!vw || !vh || (vw === 256 && vh === 256)) {
        return;
      }

      const scale = Math.max(W2 / vw, H2 / vh) * sizeMultiplier;
      
      show.setPosition(W2 * 0.5, H2 * 0.5)
          .setDisplaySize(Math.ceil(vw * scale), Math.ceil(vh * scale))
          .setVisible(true)
          .setAlpha(1);

      console.log(`[EndScene] Video reveal: ${vw}x${vh} scale:${scale.toFixed(3)} mult:${sizeMultiplier}`);
    };

    // Listen to multiple events for robustness across browsers/Phaser versions.
    // We use .off() to avoid multiple overlapping listeners if called during resize.
    show.off("created");
    show.off("textureready");
    show.off("play");

    show.once("created", (v, width, height) => sizeAndReveal(width, height));
    show.once("textureready", (v, width, height) => sizeAndReveal(width, height));
    show.once("play", () => sizeAndReveal());

    // If it's already decoding and has a valid texture, reveal immediately
    if (show.videoTexture && show.width > 256) {
      sizeAndReveal();
    } else {
      // Keep "invisible" but don't set displaySize to 0,0 as some browsers
      // might stop decoding if the target area is zero.
      show.setAlpha(0).setVisible(true).setDisplaySize(1, 1);
    }

    if (!show.isPlaying()) {
      show.play(true); // loop = true — triggers frame capture -> created
    }

    // Fallback: Check again in 500ms if still not revealed
    this.time.delayedCall(500, () => {
      if (this.activeVideo === show && show.alpha === 0) {
        sizeAndReveal();
      }
    });
  }



  // ── RESIZE ───────────────────────────────────────────────────────────────

  _bindResize() {
    this.scale.on("resize", (gs) => {
      this._applyLayout();
    }, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      // Cleanup videos
      [this.portraitVideo, this.landscapeVideo].forEach(v => {
        if (v) { try { v.stop(); } catch(e) {} }
      });
    });
  }
}
