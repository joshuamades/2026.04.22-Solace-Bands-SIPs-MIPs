import Phaser from "phaser";

import { adStart, onCtaPressed, onAudioVolumeChange } from "../networkPlugin";

export class Game extends Phaser.Scene {
  constructor() {
    super("Game");

    this.rows = 5;
    this.cols = 5;
    this.matchKeys = ["m1", "m2", "m3"];

    // ===== TILE DIMENSIONS =====
    // CUSTOMIZE: Adjust width/height multipliers for each tile (m1-m3)
    // Format: { widthMultiplier, heightMultiplier } (1.0 = base size)
    this.tileDimensions = {
      m1: { width: 1.0, height: 1.0 },
      m2: { width: 1.0, height: 1.0 },
      m3: { width: 1.0, height: 1.0 },
    };
  }

  getTileDimensions(key) {
    return this.tileDimensions[key] || { width: 1.2, height: 0.85 };
  }

  init() {
    console.log("%cSCENE::Game", "color: #fff; background: #f0f;");
  }

  /**
   * This is required specially for Mintegral & MRAID networks.
   * Do not remove if you are using those networks.
   */
  adNetworkSetup() {
    adStart();

    // This is required for MRAID networks, you can remove if you are not using MRAID
    onAudioVolumeChange(this.scene);
  }

  create() {
    this.adNetworkSetup();
    const { height, centerX } = this.cameras.main;

    this.switchSfx = this.sound.add("switch", { volume: 0.5 });
    this.switchCombo1Sfx = this.sound.add("switchCombo1", { volume: 0.3 });
    this.switchCombo2Sfx = this.sound.add("switchCombo2", { volume: 0.3 });
    this.switchCombo3Sfx = this.sound.add("switchCombo3", { volume: 0.3 });
    this.bgmSfx = this.sound.add("bgm", { loop: true, volume: 0.2 });
    this.hasStartedBgm = false;

    this.selectedTile = null;
    this.dragStartTile = null;
    this.isBoardBusy = false;
    this.hasRedirectedToEndScene = false;
    this.hintHand = null;
    this.hintTween = null;
    this.hintDelayEvent = null;
    this.currentHintMove = null;
    this.currentHintKey = null;
    this.hintKeyCursor = 0;
    this.hasShownHint = false;
    this.score = 0;
    this.board = Array.from({ length: this.rows }, () =>
      Array(this.cols).fill(null),
    );

    this.logo = this.add.image(centerX, height * 0.06, "logo").setScale(0.3);
    this.topText = this.add.image(centerX, height * 0.13, "topText");
    this.summerSale = this.add.image(centerX, height * 0.23, "summerSale");
    this.shapeTop = this.add.image(centerX, height * 0.40, "shape1");
    this.shapeBottom = this.add.image(centerX, height * 0.70, "shape1");

    // Invisible placeholder used only for layout math (displayWidth/Height/x/y).
    const gridWidth = 980;
    const gridHeight = 980;
    this.gridBG = this.add.rectangle(centerX, height * 0.45, gridWidth, gridHeight, 0x000000, 0);
    
    // ===== BASE GRID DIMENSIONS =====
    // CUSTOMIZE: Base dimensions used for responsive scaling (square 980x980 for both)
    this.baseGridWidth = 980;
    this.baseGridHeight = 980;
    this.applyResponsiveLayout(this.scale.gameSize);
    this.setupBoard(this.gridBG);
    
    // Create missing container after setupBoard so boardContainer exists
    this.createMissingContainer();

    this.cta = this.add.image(centerX, height * 0.915, "cta");
    this.cta.setInteractive({ useHandCursor: true });
    
    // ===== CTA BUTTON CLICK HANDLER =====
    // CUSTOMIZE: Add click action handler for CTA button
    const handleClickAction = () => {
      const mraid = window.mraid || {};
      if (mraid.open && typeof mraid.open === "function") {
        mraid.open();
      } else {
        window.open();
      }
    };
    this.cta.on("pointerdown", handleClickAction);
    this.ctaTweens = null;

    window.render_game_to_text = () => this.getGameTextState();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (window.render_game_to_text) {
        delete window.render_game_to_text;
      }
    });

    this.onScenePointerDown = () => {
      this.startAudioOnFirstInteraction();
      this.clearHandHint();
    };
    this.onScenePointerUp = () => {
      this.dragStartTile = null;
      if (!this.isBoardBusy) {
        this.scheduleHandHint();
      }
    };
    this.input.on("pointerdown", this.onScenePointerDown);
    this.input.on("pointerup", this.onScenePointerUp);

    // ===== AGGRESSIVE iOS AUDIO UNLOCK =====
    const unlock = () => {
      this.ensureAudioContextRunning();
      this.sound.mute = false;
      this.startAudioOnFirstInteraction();
      
      // Remove listeners after first successful interaction
      const unlockEvents = ['click', 'touchstart', 'touchend', 'mousedown', 'pointerdown', 'pointerup'];
      unlockEvents.forEach(e => window.removeEventListener(e, unlock, true));
    };
    const unlockEvents = ['click', 'touchstart', 'touchend', 'mousedown', 'pointerdown', 'pointerup'];
    unlockEvents.forEach(e => window.addEventListener(e, unlock, true));

    if (this.input.keyboard) {
      this.input.keyboard.once("keydown", () =>
        this.startAudioOnFirstInteraction(),
      );
    }

    // Resize handler is already bound via this.scale.on("resize") below

    this.scale.on("resize", this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.handleResize, this);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.onScenePointerDown) {
        this.input.off("pointerdown", this.onScenePointerDown);
      }
      if (this.onScenePointerUp) {
        this.input.off("pointerup", this.onScenePointerUp);
      }
      // Resize cleanup is handled via this.scale.off above
      if (this.viewportLayoutTimeout) {
        window.clearTimeout(this.viewportLayoutTimeout);
        this.viewportLayoutTimeout = null;
      }
      this.destroyHandHint();
    });

    this.applyResponsiveLayout(this.scale.gameSize);

    // ===== OPENING ANIMATION FOR TEXTS =====
    const textsToAnimate = [this.topText, this.summerSale];
    textsToAnimate.forEach((txt, i) => {
      if (!txt) return;
      
      const targetY = txt.y;
      const targetScale = txt.scaleX; // Store original scale
      
      txt.setY(targetY + 20); // Slide UP instead of down
      txt.setAlpha(0);
      txt.setScale(targetScale * 0.8); // Start smaller
      
      this.tweens.add({
        targets: txt,
        alpha: 1,
        y: targetY,
        scale: targetScale,
        duration: 1000,
        delay: 500 + (i * 180),
        ease: "Cubic.out"
      });
    });
  }

  setupBoard(gridBG) {
    this.isBoardBusy = true;
    this.isSetupAnimating = true;
    this.boardWidth = gridBG.displayWidth;
    this.boardHeight = gridBG.displayHeight;
    this.cellWidth = this.boardWidth / this.cols;
    this.cellHeight = this.boardHeight / this.rows;
    const _isPortraitSetup = !(this.currentLayout?.isLandscape);
    this.tileSize = Math.min(this.cellWidth, this.cellHeight) * (_isPortraitSetup ? 0.95 : 0.85);
    this.boardContainer = this.add.container(gridBG.x, gridBG.y);
    this.boardContainer.setDepth(10);
    this.cellBackgrounds = []; // Store references to background graphics
    const setupTiles = [];

    const isPortrait = !this.currentLayout?.isLandscape;
    
    // Create black border background for portrait
    this.boardBorder = this.make.graphics({ x: 0, y: 0 }, false);
    this.boardBorder.fillStyle(0x000000);
    const borderThickness = 12;
    this.boardBorder.fillRect(
      -this.boardWidth / 2 - borderThickness,
      -this.boardHeight / 2 - borderThickness,
      this.boardWidth + borderThickness * 2,
      this.boardHeight + borderThickness * 2
    );
    this.boardBorder.setDepth(-2);
    this.boardBorder.setVisible(true); // Show immediately on load
    this.boardContainer.add(this.boardBorder);

    // Create white background containers for each cell
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const { x, y } = this.getCellPosition(row, col);

        const gap = isPortrait ? 6 : 0;
        const cellWidth = isPortrait ? (this.cellWidth - gap) : (this.cellWidth * 0.92);
        const cellHeight = isPortrait ? (this.cellHeight - gap) : (Math.min(this.cellWidth, this.cellHeight) * 0.92);
        const cellBg = this.make.graphics({ x: x, y: y }, false);
        cellBg.fillStyle(0xffffff);
        cellBg.fillRect(
          -cellWidth * 0.5,
          -cellHeight * 0.5,
          cellWidth,
          cellHeight
        );
        cellBg.setDepth(-1);
        this.boardContainer.add(cellBg);
        this.cellBackgrounds.push({ graphics: cellBg, row, col });
      }
    }

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const key = this.getInitialTileKey(row, col);
        const spawnOffsetRows = this.rows + Phaser.Math.Between(1, 3);
        const tile = this.createTile(row, col, key, spawnOffsetRows);
        tile.sprite.alpha = 0;
        setupTiles.push(tile);
      }
    }

    this.playSetupBoardEffect(setupTiles);
  }

  createTile(row, col, key, spawnOffsetRows = 0) {
    const { x, y } = this.getCellPosition(row, col);
    const sprite = this.add.image(x, y - spawnOffsetRows * this.cellHeight, key);
    
    // Calculate scale to fit within tileSize while preserving aspect ratio
    const baseScale = this.tileSize / Math.max(sprite.width, sprite.height);
    const dims = this.getTileDimensions(key);
    sprite.setScale(baseScale * dims.width, baseScale * dims.height);
    
    sprite.setInteractive({ useHandCursor: true });

    this.boardContainer.add(sprite);

    const tile = { row, col, key, sprite };
    sprite.on("pointerdown", () => {
      if (this.isBoardBusy) return;
      this.dragStartTile = tile;
      this.onTilePressed(tile);
    });
    sprite.on("pointerover", (pointer) => this.onTileDragOver(tile, pointer));

    this.board[row][col] = tile;
    return tile;
  }

  getCellPosition(row, col) {
    // ===== TILE SPACING & POSITIONING =====
    // Use different spacing for landscape vs portrait
    const isLandscape = this.currentLayout?.isLandscape;
    // CUSTOMIZE: Horizontal tile spacing (landscape: 0.95, portrait: 1.0)
    const cellSpacingX = isLandscape ? 0.95 : 1.0;
    // CUSTOMIZE: Vertical tile spacing (landscape: 0.95, portrait: 1.0)
    const cellSpacingY = isLandscape ? 0.95 : 1.0;
    
    const spacedCellWidth = this.cellWidth * cellSpacingX;
    const spacedCellHeight = this.cellHeight * cellSpacingY;
    const startX = -((this.cols - 1) * spacedCellWidth) / 2;
    
    // ===== TILE VERTICAL CENTERING =====
    // Both now use true center for perfectly aligned grid
    const startY = -((this.rows - 1) * spacedCellHeight) / 2;

    return {
      x: startX + col * spacedCellWidth,
      y: startY + row * spacedCellHeight,
    };
  }

  getInitialTileKey(row, col) {
    const blocked = new Set();

    if (col >= 2) {
      const left = this.board[row][col - 1];
      const left2 = this.board[row][col - 2];
      if (left && left2 && left.key === left2.key) {
        blocked.add(left.key);
      }
    }

    if (row >= 2) {
      const up = this.board[row - 1][col];
      const up2 = this.board[row - 2][col];
      if (up && up2 && up.key === up2.key) {
        blocked.add(up.key);
      }
    }

    const options = this.matchKeys.filter((key) => !blocked.has(key));
    return Phaser.Utils.Array.GetRandom(options);
  }

  getRandomTileKey() {
    return Phaser.Utils.Array.GetRandom(this.matchKeys);
  }

  onTilePressed(tile) {
    if (this.isBoardBusy) {
      return;
    }

    if (!this.selectedTile) {
      this.setSelectedTile(tile);
      return;
    }

    if (this.selectedTile === tile) {
      this.clearSelectedTile();
      return;
    }

    if (!this.areAdjacent(this.selectedTile, tile)) {
      this.setSelectedTile(tile);
      return;
    }

    const firstTile = this.selectedTile;
    this.clearSelectedTile();

    this.trySwapAndResolve(firstTile, tile);
  }

  onTileDragOver(tile, pointer) {
    if (this.isBoardBusy || !pointer.isDown || !this.dragStartTile) {
      return;
    }

    if (!this.isTileLive(this.dragStartTile)) {
      this.dragStartTile = null;
      return;
    }

    if (!this.isTileLive(tile)) {
      return;
    }

    if (tile === this.dragStartTile) {
      return;
    }

    if (!this.areAdjacent(this.dragStartTile, tile)) {
      return;
    }

    const firstTile = this.dragStartTile;
    this.dragStartTile = null;
    this.clearSelectedTile();
    this.trySwapAndResolve(firstTile, tile);
  }

  isTileLive(tile) {
    return (
      tile &&
      tile.sprite &&
      tile.sprite.active &&
      this.board[tile.row] &&
      this.board[tile.row][tile.col] === tile
    );
  }

  setSelectedTile(tile) {
    this.clearSelectedTile();
    this.selectedTile = tile;
    tile.sprite.setTint(0xfff2a8);
  }

  clearSelectedTile() {
    if (!this.selectedTile) {
      return;
    }

    this.selectedTile.sprite.clearTint();
    this.selectedTile = null;
  }

  areAdjacent(tileA, tileB) {
    return (
      Math.abs(tileA.row - tileB.row) + Math.abs(tileA.col - tileB.col) === 1
    );
  }

  async trySwapAndResolve(firstTile, secondTile) {
    if (this.isBoardBusy) {
      return;
    }

    if (!this.isTileLive(firstTile) || !this.isTileLive(secondTile)) {
      return;
    }

    this.isBoardBusy = true;
    try {
      this.dragStartTile = null;
      this.startAudioOnFirstInteraction();
      this.clearHandHint();
      this.playSwitchSound();
      await this.swapTiles(firstTile, secondTile);

      let matches = this.findMatches();
      if (matches.length === 0) {
        await this.swapTiles(firstTile, secondTile);
        await this.ensureBoardHasValidMoves();
        return;
      }

      // Clear spotlight after first match is made
      this.clearHintSpotlight();

      await this.resolveMatches(matches);
      await this.ensureBoardHasValidMoves();
    } catch (err) {
      console.error("Match resolution error:", err);
    } finally {
      if (!this.hasRedirectedToEndScene) {
        this.isBoardBusy = false;
        this.scheduleHandHint();
      }
    }
  }

  async swapTiles(tileA, tileB) {
    const fromA = { row: tileA.row, col: tileA.col };
    const fromB = { row: tileB.row, col: tileB.col };

    this.board[fromA.row][fromA.col] = tileB;
    this.board[fromB.row][fromB.col] = tileA;

    tileA.row = fromB.row;
    tileA.col = fromB.col;
    tileB.row = fromA.row;
    tileB.col = fromA.col;

    await Promise.all([
      this.tweenTileToCell(tileA),
      this.tweenTileToCell(tileB),
    ]);
  }

  tweenTileToCell(tile, duration = 150) {
    const { x, y } = this.getCellPosition(tile.row, tile.col);
    return new Promise((resolve) => {
      this.tweens.add({
        targets: tile.sprite,
        x,
        y,
        duration,
        ease: "Sine.Out",
        onComplete: resolve,
      });
    });
  }

  tweenTileFallToCell(tile, delay = 0) {
    const { x, y } = this.getCellPosition(tile.row, tile.col);
    const distance = Math.abs(y - tile.sprite.y);
    const fallDuration = Phaser.Math.Clamp(110 + distance * 0.33, 140, 360);
    const overshoot = Phaser.Math.Clamp(this.cellHeight * 0.08, 8, 20);

    return new Promise((resolve) => {
      this.tweens.add({
        targets: tile.sprite,
        x,
        y: y + overshoot,
        duration: fallDuration,
        delay,
        ease: "Quad.In",
        onComplete: () => {
          this.tweens.add({
            targets: tile.sprite,
            y,
            duration: 95,
            ease: "Quad.Out",
            onComplete: resolve,
          });
        },
      });
    });
  }

  playSetupBoardEffect(tiles) {
    const animations = tiles.map((tile) => {
      const delay = tile.row * 55 + tile.col * 30;

      this.tweens.add({
        targets: tile.sprite,
        alpha: 1,
        duration: 110,
        delay,
        ease: "Sine.Out",
      });

      return this.tweenTileFallToCell(tile, delay);
    });

    Promise.all(animations).then(async () => {
      this.isSetupAnimating = false;
      if (this.needsPostSetupLayoutSync) {
        this.needsPostSetupLayoutSync = false;
        this.applyResponsiveLayout(this.scale.gameSize);
      }
      await this.ensureBoardHasValidMoves();
      if (!this.hasRedirectedToEndScene) {
        this.isBoardBusy = false;
        this.scheduleHandHint(500);
      }
    });
  }

  findMatches() {
    const matched = new Set();

    for (let row = 0; row < this.rows; row++) {
      let run = [];
      for (let col = 0; col <= this.cols; col++) {
        const current = col < this.cols ? this.board[row][col] : null;

        if (run.length === 0) {
          if (current) {
            run = [current];
          }
          continue;
        }

        if (current && current.key === run[0].key) {
          run.push(current);
        } else {
          if (run.length >= 3) {
            run.forEach((tile) => matched.add(tile));
          }
          run = current ? [current] : [];
        }
      }
    }

    for (let col = 0; col < this.cols; col++) {
      let run = [];
      for (let row = 0; row <= this.rows; row++) {
        const current = row < this.rows ? this.board[row][col] : null;

        if (run.length === 0) {
          if (current) {
            run = [current];
          }
          continue;
        }

        if (current && current.key === run[0].key) {
          run.push(current);
        } else {
          if (run.length >= 3) {
            run.forEach((tile) => matched.add(tile));
          }
          run = current ? [current] : [];
        }
      }
    }

    return Array.from(matched);
  }

  async resolveMatches(initialMatches) {
    let matches = initialMatches;
    let comboStep = 0;

    while (matches.length > 0 && !this.hasRedirectedToEndScene) {
      comboStep += 1;
      this.playSwitchComboSound(comboStep);
      await this.removeMatchedTiles(matches);
      await this.collapseColumns();
      await this.refillColumns();
      matches = this.findMatches();
    }
    
    this.redirectToEndSceneIfMissingSlotsFilled();
  }

  async removeMatchedTiles(matches) {
    if (!matches || matches.length === 0) return;

    // 1. IMMEDIATELY clear the board array references for EVERY tile in the matches list.
    // This is the most important step to prevent "ghost tiles" blocking the grid.
    // We search the entire board to be 100% sure we find them.
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const tileAtPos = this.board[r][c];
        if (tileAtPos && matches.includes(tileAtPos)) {
          this.board[r][c] = null;
          if (tileAtPos.sprite && tileAtPos.sprite.active) {
            tileAtPos.sprite.disableInteractive();
            // Move to back of the tile layer so falling tiles appear in front
            tileAtPos.sprite.setDepth(-0.5);
          }
        }
      }
    }

    // 2. Identify tiles that can actually be animated (must have active sprites)
    const animationTiles = matches.filter(tile => tile && tile.sprite && tile.sprite.active);
    
    this.score += animationTiles.length;
    if (this.scoreText) {
      this.scoreText.setText(`Score: ${this.score}`);
    }
    
    animationTiles.forEach((tile) => this.emitMatchConfetti(tile));

    if (animationTiles.length > 0) {
      // 3. Start animations
      const collectPromise = this.animateMatchesToMissingContainer(animationTiles).catch(err => {
        console.warn("Collection animation interrupted:", err);
        return null;
      });

      const fadePromise = Promise.all(
        animationTiles.map(
          (tile) =>
            new Promise((resolve) => {
              this.tweens.add({
                targets: tile.sprite,
                alpha: 0,
                scale: 0.6,
                duration: 130,
                ease: "Sine.In",
                onComplete: resolve,
                onStop: resolve,
                onError: resolve
              });
            }),
        ),
      ).catch(err => {
        console.warn("Fade animation interrupted:", err);
        return null;
      });

      // 4. Wait for animations to complete
      await Promise.all([collectPromise, fadePromise]);

      // 5. FINAL SPRITE CLEANUP: Destroy the sprites of the tiles we just animated
      animationTiles.forEach((tile) => {
        if (tile.sprite && tile.sprite.active) {
          tile.sprite.destroy();
        }
      });
    }

    // 6. NUCLEAR CLEANUP: Scan the board container and destroy any loose product sprites
    // that are not currently tracked in our board array. This prevents "stuck" visuals.
    if (this.boardContainer) {
      const activeSprites = new Set();
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.board[r][c]?.sprite) {
            activeSprites.add(this.board[r][c].sprite);
          }
        }
      }
      
      this.boardContainer.each((child) => {
        if (child instanceof Phaser.GameObjects.Image && 
            this.matchKeys.includes(child.texture.key) && 
            !activeSprites.has(child)) {
          child.destroy();
        }
      });
    }

    this.redirectToEndSceneIfMissingSlotsFilled();
  }

  emitMatchConfetti(tile) {
    const worldX = this.boardContainer.x + tile.sprite.x;
    const worldY = this.boardContainer.y + tile.sprite.y;
    const pieces = 10;
    const pieceSize = this.tileSize * 0.2;

    for (let i = 0; i < pieces; i++) {
      const confetti = this.add
        .image(worldX, worldY, `confetti${Phaser.Math.Between(1, 3)}`)
        .setDisplaySize(pieceSize, pieceSize)
        .setDepth(20);

      confetti.setTint(
        Phaser.Display.Color.GetColor(
          Phaser.Math.Between(180, 255),
          Phaser.Math.Between(180, 255),
          Phaser.Math.Between(180, 255),
        ),
      );

      const apexX = worldX + Phaser.Math.Between(-80, 80);
      const apexY = worldY + Phaser.Math.Between(-170, -80);
      const endX = apexX + Phaser.Math.Between(-80, 80);
      const endY = worldY + Phaser.Math.Between(130, 220);
      const spin = Phaser.Math.Between(-300, 300);

      this.tweens.add({
        targets: confetti,
        x: apexX,
        y: apexY,
        angle: spin,
        duration: 180,
        delay: i * 12,
        ease: "Sine.Out",
        onComplete: () => {
          this.tweens.add({
            targets: confetti,
            x: endX,
            y: endY,
            angle: spin * 2,
            alpha: 0,
            duration: 300,
            ease: "Sine.In",
            onComplete: () => confetti.destroy(),
          });
        },
      });
    }
  }

  async animateMatchesToMissingContainer(matches) {
    if (
      !this.missingSlots ||
      !this.collectedMatchKeys
    ) {
      return;
    }

    const seenThisRound = new Set();
    const uniqueNewKeyTiles = matches.filter((tile) => {
      if (
        this.collectedMatchKeys.has(tile.key) ||
        seenThisRound.has(tile.key)
      ) {
        return false;
      }
      seenThisRound.add(tile.key);
      return true;
    });

    if (uniqueNewKeyTiles.length === 0) {
      return;
    }

    // Filter tiles that should be collected (tile key maps to slot index)
    const toCollect = uniqueNewKeyTiles.filter((tile) => {
      const slotIndex = this.matchKeys.indexOf(tile.key);
      return slotIndex >= 0 && !this.missingSlots[slotIndex]?.fillSprite;
    });

    if (toCollect.length === 0) {
      return;
    }

    await Promise.all(
      toCollect.map((tile, i) => {
        const slotIndex = this.matchKeys.indexOf(tile.key);
        return this.animateTileToMissingSlot(tile, slotIndex, i * 50);
      }),
    );

    toCollect.forEach((tile) => this.collectedMatchKeys.add(tile.key));
  }

  animateTileToMissingSlot(tile, slotIndex, delay = 0) {
    const slot = this.missingSlots[slotIndex];
    const dims = this.getTileDimensions(tile.key);
    const tileMatrix = tile.sprite.getWorldTransformMatrix();
    const startX = tileMatrix.tx;
    const startY = tileMatrix.ty;
    const targetWorld = this.getMissingSlotWorldPosition(slot);
    const targetX = targetWorld.x;
    const targetY = targetWorld.y;
    const targetSize = this.missingSlotSize * 1.1;

    const fly = this.add
      .image(startX, startY, tile.key)
      .setScale(tile.sprite.scaleX, tile.sprite.scaleY)
      .setDepth(30);

    return new Promise((resolve) => {
      this.tweens.add({
        targets: fly,
        x: targetX,
        y: targetY,
        scaleX: (slot.size / Math.max(fly.width, fly.height)) * dims.width,
        scaleY: (slot.size / Math.max(fly.width, fly.height)) * dims.height,
        angle: Phaser.Math.Between(-20, 20),
        duration: 260,
        delay,
        ease: "Cubic.InOut",
        onComplete: () => {
          fly.destroy();
          this.fillMissingSlot(slot, tile.key);
          resolve();
        },
        onStop: () => {
          fly.destroy();
          resolve();
        },
        onError: () => {
          fly.destroy();
          resolve();
        }
      });
    });
  }

  fillMissingSlot(slot, key) {
    const dims = this.getTileDimensions(key);
    const baseTargetScale = (slot.size || 90) / Math.max(this.textures.get(key).getSourceImage().width, this.textures.get(key).getSourceImage().height);
    const targetScaleX = baseTargetScale * dims.width * 0.75;
    const targetScaleY = baseTargetScale * dims.height * 0.75;
    const startScaleX = targetScaleX * 0.7;
    const startScaleY = targetScaleY * 0.7;

    if (!slot.fillSprite) {
      slot.fillSprite = this.add
        .image(slot.localX, slot.localY, key)
        .setScale(startScaleX, startScaleY)
        .setAlpha(0)
        .setDepth(5);
      this.missingContainer.add(slot.fillSprite);
    } else {
      slot.fillSprite
        .setTexture(key)
        .setScale(startScaleX, startScaleY)
        .setAlpha(0);
    }

    if (slot.image) {
      slot.image.setAlpha(1);
    }
    
    this.tweens.add({
      targets: slot.fillSprite,
      alpha: 1,
      scaleX: targetScaleX / 0.75,
      scaleY: targetScaleY / 0.75,
      duration: 180,
      ease: "Back.Out",
    });
  }

  redirectToEndSceneIfMissingSlotsFilled() {
    if (this.hasRedirectedToEndScene || !this.missingSlots) {
      return;
    }

    // Check if all slots are filled
    const allSlotsFilled = this.missingSlots.every(slot => slot.fillSprite);
    
    if (!allSlotsFilled) {
      return;
    }

    this.hasRedirectedToEndScene = true;
    this.isBoardBusy = true;
    this.clearSelectedTile();
    this.dragStartTile = null;
    this.clearHandHint();

    if (this.cache.audio.exists("endcard")) {
      this.ensureAudioContextRunning();
      this.stopAllSfx();
      if (this.bgmSfx && (this.bgmSfx.isPlaying || this.bgmSfx.isPaused)) {
        this.bgmSfx.stop();
      }
      this.sound.play("endcard", { volume: 1 });
    }

    this.time.delayedCall(400, () => {
      if (!this.scene.isActive("Game")) {
        return;
      }

      if (this.bgmSfx && (this.bgmSfx.isPlaying || this.bgmSfx.isPaused)) {
        this.bgmSfx.stop();
      }

      this.scene.start("EndScene");
    });
  }

  async collapseColumns() {
    const movedTiles = [];

    for (let col = 0; col < this.cols; col++) {
      let writeRow = this.rows - 1;

      for (let row = this.rows - 1; row >= 0; row--) {
        const tile = this.board[row][col];
        if (!tile) {
          continue;
        }

        if (row !== writeRow) {
          this.board[writeRow][col] = tile;
          this.board[row][col] = null;
          tile.row = writeRow;
          tile.col = col;
          this.boardContainer.bringToTop(tile.sprite);
          movedTiles.push(tile);
        }

        writeRow -= 1;
      }

      for (let row = writeRow; row >= 0; row--) {
        this.board[row][col] = null;
      }
    }

    await Promise.all(movedTiles.map((tile) => this.tweenTileFallToCell(tile)));
  }

  async refillColumns() {
    const spawnedTiles = [];

    for (let col = 0; col < this.cols; col++) {
      let spawnIndex = 0;

      for (let row = 0; row < this.rows; row++) {
        if (this.board[row][col]) {
          continue;
        }

        spawnIndex += 1;
        const key = this.getRandomTileKey();
        const tile = this.createTile(row, col, key, spawnIndex);
        this.boardContainer.bringToTop(tile.sprite);
        spawnedTiles.push(tile);
      }
    }

    await Promise.all(
      spawnedTiles.map((tile) => this.tweenTileFallToCell(tile)),
    );
  }

  async ensureBoardHasValidMoves() {
    if (this.hasRedirectedToEndScene) {
      return;
    }

    const keys = this.getBoardKeysLinear();
    if (keys.length !== this.rows * this.cols) {
      return;
    }

    if (this.hasAvailableMoveInKeyLayout(keys)) {
      return;
    }

    this.clearSelectedTile();
    this.dragStartTile = null;

    const playableLayout = this.buildPlayableKeyLayout(keys);
    if (!playableLayout) {
      return;
    }

    await this.animateBoardReshuffle(playableLayout);
  }

  getBoardKeysLinear() {
    const keys = [];
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.board[row][col];
        if (!tile) {
          continue;
        }
        keys.push(tile.key);
      }
    }
    return keys;
  }

  buildPlayableKeyLayout(sourceKeys) {
    const totalCells = this.rows * this.cols;
    if (sourceKeys.length !== totalCells) {
      return null;
    }

    const attempts = 160;
    for (let i = 0; i < attempts; i++) {
      const candidate = this.shuffleKeys(sourceKeys);
      if (this.layoutsEqual(candidate, sourceKeys)) {
        continue;
      }
      if (this.hasImmediateMatchesInKeyLayout(candidate)) {
        continue;
      }
      if (this.hasAvailableMoveInKeyLayout(candidate)) {
        return candidate;
      }
    }

    for (let i = 0; i < attempts; i++) {
      const randomLayout = Array.from({ length: totalCells }, () =>
        this.getRandomTileKey(),
      );
      if (this.hasImmediateMatchesInKeyLayout(randomLayout)) {
        continue;
      }
      if (this.hasAvailableMoveInKeyLayout(randomLayout)) {
        return randomLayout;
      }
    }

    return null;
  }

  shuffleKeys(keys) {
    const shuffled = keys.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Phaser.Math.Between(0, i);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  layoutsEqual(layoutA, layoutB) {
    if (layoutA.length !== layoutB.length) {
      return false;
    }

    for (let i = 0; i < layoutA.length; i++) {
      if (layoutA[i] !== layoutB[i]) {
        return false;
      }
    }
    return true;
  }

  hasImmediateMatchesInKeyLayout(keys) {
    for (let row = 0; row < this.rows; row++) {
      let runLength = 1;
      for (let col = 1; col < this.cols; col++) {
        const current = keys[row * this.cols + col];
        const prev = keys[row * this.cols + (col - 1)];
        if (current === prev) {
          runLength += 1;
          if (runLength >= 3) {
            return true;
          }
        } else {
          runLength = 1;
        }
      }
    }

    for (let col = 0; col < this.cols; col++) {
      let runLength = 1;
      for (let row = 1; row < this.rows; row++) {
        const current = keys[row * this.cols + col];
        const prev = keys[(row - 1) * this.cols + col];
        if (current === prev) {
          runLength += 1;
          if (runLength >= 3) {
            return true;
          }
        } else {
          runLength = 1;
        }
      }
    }

    return false;
  }

  hasAvailableMoveInKeyLayout(keys) {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (col + 1 < this.cols) {
          if (this.swapCreatesMatchInLayout(keys, row, col, row, col + 1)) {
            return true;
          }
        }

        if (row + 1 < this.rows) {
          if (this.swapCreatesMatchInLayout(keys, row, col, row + 1, col)) {
            return true;
          }
        }
      }
    }

    return false;
  }

  swapCreatesMatchInLayout(keys, rowA, colA, rowB, colB) {
    const indexA = rowA * this.cols + colA;
    const indexB = rowB * this.cols + colB;
    if (keys[indexA] === keys[indexB]) {
      return false;
    }

    [keys[indexA], keys[indexB]] = [keys[indexB], keys[indexA]];
    const createsMatch =
      this.hasMatchAtInLayout(keys, rowA, colA) ||
      this.hasMatchAtInLayout(keys, rowB, colB);
    [keys[indexA], keys[indexB]] = [keys[indexB], keys[indexA]];

    return createsMatch;
  }

  hasMatchAtInLayout(keys, row, col) {
    const key = keys[row * this.cols + col];
    if (!key) {
      return false;
    }

    let horizontal = 1;
    for (let c = col - 1; c >= 0; c--) {
      if (keys[row * this.cols + c] !== key) {
        break;
      }
      horizontal += 1;
    }
    for (let c = col + 1; c < this.cols; c++) {
      if (keys[row * this.cols + c] !== key) {
        break;
      }
      horizontal += 1;
    }
    if (horizontal >= 3) {
      return true;
    }

    let vertical = 1;
    for (let r = row - 1; r >= 0; r--) {
      if (keys[r * this.cols + col] !== key) {
        break;
      }
      vertical += 1;
    }
    for (let r = row + 1; r < this.rows; r++) {
      if (keys[r * this.cols + col] !== key) {
        break;
      }
      vertical += 1;
    }
    return vertical >= 3;
  }

  async animateBoardReshuffle(newKeys) {
    const tiles = [];
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.board[row][col];
        if (tile) {
          tiles.push(tile);
        }
      }
    }

    // Kill any stale alpha tweens from setup/prior animations so they can't
    // race with these new ones and strand tiles at partial alpha.
    tiles.forEach((t) => {
      if (t.sprite) this.tweens.killTweensOf(t.sprite);
    });

    await Promise.all(
      tiles.map(
        (tile) =>
          new Promise((resolve) => {
            this.tweens.add({
              targets: tile.sprite,
              alpha: 0.35,
              duration: 90,
              ease: "Sine.Out",
              onComplete: resolve,
              onStop: resolve,
            });
          }),
      ),
    );

    let index = 0;
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.board[row][col];
        if (!tile) {
          continue;
        }

        const key = newKeys[index];
        index += 1;
        tile.key = key;
        const dims = this.getTileDimensions(key);
        const baseScale = this.tileSize / Math.max(tile.sprite.width, tile.sprite.height);
        tile.sprite
          .setTexture(key)
          .setScale(baseScale * dims.width, baseScale * dims.height)
          .clearTint()
          .setAlpha(0.35);
      }
    }

    await Promise.all(
      tiles.map(
        (tile) =>
          new Promise((resolve) => {
            this.tweens.add({
              targets: tile.sprite,
              alpha: 1,
              duration: 120,
              ease: "Sine.Out",
              onComplete: () => {
                if (tile.sprite) tile.sprite.setAlpha(1);
                resolve();
              },
              onStop: () => {
                if (tile.sprite) tile.sprite.setAlpha(1);
                resolve();
              },
            });
          }),
      ),
    );
  }

  scheduleHandHint(delay = 900) {
    this.clearHandHint();

    if (this.hasRedirectedToEndScene || this.isBoardBusy) {
      return;
    }

    if (!this.collectedMatchKeys) {
      return;
    }

    if (this.collectedMatchKeys.size >= this.matchKeys.length) {
      return;
    }

    this.hintDelayEvent = this.time.delayedCall(delay, () => {
      this.hintDelayEvent = null;
      this.showHandHintForRemainingKey();
    });
  }

  clearHandHint() {
    this.cancelHandHintDelay();
    this.stopHandHintTween();

    if (this.hintHand) {
      this.hintHand.setAlpha(0);
    }

    this.currentHintMove = null;
    this.currentHintKey = null;
  }

  destroyHandHint() {
    this.clearHandHint();
    if (this.hintHand) {
      this.hintHand.destroy();
      this.hintHand = null;
    }
  }

  cancelHandHintDelay() {
    if (!this.hintDelayEvent) {
      return;
    }

    this.hintDelayEvent.remove(false);
    this.hintDelayEvent = null;
  }

  stopHandHintTween() {
    if (!this.hintTween) {
      return;
    }

    this.hintTween.remove();
    this.hintTween = null;
  }

  showHandHintForRemainingKey() {
    if (this.hasRedirectedToEndScene || this.isBoardBusy) {
      return;
    }

    const hintMove = this.findHintMoveForRemainingKeys();
    if (!hintMove) {
      this.clearHandHint();
      return;
    }

    this.renderHandHint(hintMove);
  }

  findHintMoveForRemainingKeys() {
    const keys = this.getBoardKeysLinear();
    if (keys.length !== this.rows * this.cols) {
      return null;
    }

    const remainingKeys = this.matchKeys.filter(
      (key) => !this.collectedMatchKeys.has(key),
    );
    if (remainingKeys.length === 0) {
      return null;
    }

    const startIndex = this.hintKeyCursor % remainingKeys.length;
    for (let i = 0; i < remainingKeys.length; i++) {
      const key = remainingKeys[(startIndex + i) % remainingKeys.length];
      const move = this.findHintMoveForKey(keys, key);
      if (move) {
        this.hintKeyCursor = (startIndex + i + 1) % remainingKeys.length;
        return move;
      }
    }

    return this.findHintMoveForKey(keys, null);
  }

  findHintMoveForKey(keys, targetKey = null) {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (col + 1 < this.cols) {
          const move = this.evaluateHintSwap(
            keys,
            row,
            col,
            row,
            col + 1,
            targetKey,
          );
          if (move) {
            return move;
          }
        }

        if (row + 1 < this.rows) {
          const move = this.evaluateHintSwap(
            keys,
            row,
            col,
            row + 1,
            col,
            targetKey,
          );
          if (move) {
            return move;
          }
        }
      }
    }

    return null;
  }

  evaluateHintSwap(keys, rowA, colA, rowB, colB, targetKey = null) {
    const indexA = rowA * this.cols + colA;
    const indexB = rowB * this.cols + colB;
    if (keys[indexA] === keys[indexB]) {
      return null;
    }

    [keys[indexA], keys[indexB]] = [keys[indexB], keys[indexA]];
    const matchedIndices = this.getMatchedIndicesInKeyLayout(keys);

    let isValid = matchedIndices.size > 0;
    if (isValid && targetKey) {
      isValid = false;
      for (const idx of matchedIndices) {
        if (keys[idx] === targetKey) {
          isValid = true;
          break;
        }
      }
    }

    [keys[indexA], keys[indexB]] = [keys[indexB], keys[indexA]];
    if (!isValid) {
      return null;
    }

    return {
      from: { row: rowA, col: colA },
      to: { row: rowB, col: colB },
      targetKey,
    };
  }

  getMatchedIndicesInKeyLayout(keys) {
    const matched = new Set();

    for (let row = 0; row < this.rows; row++) {
      let runStart = 0;
      for (let col = 1; col <= this.cols; col++) {
        const current = col < this.cols ? keys[row * this.cols + col] : null;
        const prev = keys[row * this.cols + (col - 1)];

        if (current && current === prev) {
          continue;
        }

        const runLength = col - runStart;
        if (prev && runLength >= 3) {
          for (let c = runStart; c < col; c++) {
            matched.add(row * this.cols + c);
          }
        }

        runStart = col;
      }
    }

    for (let col = 0; col < this.cols; col++) {
      let runStart = 0;
      for (let row = 1; row <= this.rows; row++) {
        const current = row < this.rows ? keys[row * this.cols + col] : null;
        const prev = keys[(row - 1) * this.cols + col];

        if (current && current === prev) {
          continue;
        }

        const runLength = row - runStart;
        if (prev && runLength >= 3) {
          for (let r = runStart; r < row; r++) {
            matched.add(r * this.cols + col);
          }
        }

        runStart = row;
      }
    }

    return matched;
  }

  renderHandHint(hintMove) {
    const fromTile = this.board[hintMove.from.row]?.[hintMove.from.col];
    const toTile = this.board[hintMove.to.row]?.[hintMove.to.col];
    if (!fromTile || !toTile) {
      return;
    }

    const fromPos = this.getTileWorldPosition(fromTile);
    const toPos = this.getTileWorldPosition(toTile);
    if (!fromPos || !toPos) {
      return;
    }

    // ===== HINT SPOTLIGHT EFFECT =====
    // Only apply spotlight on the first hint
    if (!this.hasShownHint) {
      this.applyHintSpotlight(hintMove);
      this.hasShownHint = true;
    }

    // Show hand on every hint (both first and subsequent)
    if (!this.hintHand) {
      this.hintHand = this.add.image(fromPos.x, fromPos.y, "handCursor");
    }

    const handSize = this.tileSize;
    this.hintHand
      .setDepth(40)
      .setDisplaySize(handSize, handSize)
      .setPosition(fromPos.x, fromPos.y)
      .setAlpha(0)
      .setAngle(0)
      .setOrigin(0.2, 0.2);

    this.stopHandHintTween();
    this.currentHintMove = {
      from: { row: hintMove.from.row, col: hintMove.from.col },
      to: { row: hintMove.to.row, col: hintMove.to.col },
    };
    this.currentHintKey = hintMove.targetKey;

    this.hintTween = this.tweens.add({
      targets: this.hintHand,
      x: toPos.x,
      y: toPos.y,
      alpha: { from: 0.2, to: 1 },
      duration: 360,
      ease: "Sine.InOut",
      yoyo: true,
      repeat: -1,
      repeatDelay: 420,
    });
  }

  getTileWorldPosition(tile) {
    if (!this.boardContainer || !tile || !tile.sprite) {
      return null;
    }

    return {
      x: this.boardContainer.x + tile.sprite.x,
      y: this.boardContainer.y + tile.sprite.y,
    };
  }

  applyHintSpotlight(hintMove) {
    // ===== HINT SPOTLIGHT =====
    // Highlight the two tiles to swap + all tiles that will match after swap
    this.clearHintSpotlight();

    // Get linear board representation
    const keys = this.getBoardKeysLinear();
    
    // Find all tiles that will be highlighted
    const highlightedTiles = new Set();
    
    // Add the two tiles to swap
    highlightedTiles.add(hintMove.from.row * this.cols + hintMove.from.col);
    highlightedTiles.add(hintMove.to.row * this.cols + hintMove.to.col);

    // Simulate the swap and find matches
    const indexA = hintMove.from.row * this.cols + hintMove.from.col;
    const indexB = hintMove.to.row * this.cols + hintMove.to.col;
    
    [keys[indexA], keys[indexB]] = [keys[indexB], keys[indexA]];
    const matchedIndices = this.getMatchedIndicesInKeyLayout(keys);
    [keys[indexA], keys[indexB]] = [keys[indexB], keys[indexA]]; // Swap back
    
    // Add matched tiles to highlight set
    matchedIndices.forEach(idx => highlightedTiles.add(idx));

    if (!this.spotlightOverlay) {
      this.spotlightOverlay = this.add.graphics();
      this.boardContainer.add(this.spotlightOverlay);
    }
    
    // Move the overlay to the very top of the container's display list
    this.boardContainer.bringToTop(this.spotlightOverlay);
    this.spotlightOverlay.clear();
    
    // Draw a massive black rectangle relative to boardContainer to cover the whole screen
    this.spotlightOverlay.fillStyle(0x000000, 0.75);
    this.spotlightOverlay.fillRect(-5000, -5000, 10000, 10000);

    // 1. Bring highlighted backgrounds above the overlay
    if (this.cellBackgrounds) {
      this.cellBackgrounds.forEach(({ graphics, row, col }) => {
        const index = row * this.cols + col;
        if (highlightedTiles.has(index)) {
          this.boardContainer.bringToTop(graphics);
        }
      });
    }

    // 2. Bring highlighted tile sprites above the backgrounds
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.board[row][col];
        if (!tile || !tile.sprite) continue;
        
        const index = row * this.cols + col;
        if (highlightedTiles.has(index)) {
          this.boardContainer.bringToTop(tile.sprite);
        }
      }
    }

    this.hintSpotlightActive = true;
  }

  clearHintSpotlight() {
    // ===== CLEAR HINT SPOTLIGHT =====
    // Remove the full-screen overlay
    if (!this.hintSpotlightActive) return;

    if (this.spotlightOverlay) {
      this.spotlightOverlay.clear();
    }

    // Reset depths of tiles and backgrounds
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.board[row][col];
        if (!tile || !tile.sprite) continue;
        tile.sprite.setDepth(0);
      }
    }

    if (this.cellBackgrounds) {
      this.cellBackgrounds.forEach(({ graphics }) => {
        graphics.setDepth(0);
      });
    }

    this.hintSpotlightActive = false;
  }

  getGameTextState() {
    const payload = {
      mode: "game",
      coordinateSystem: "origin top-left, +x right, +y down",
      grid: {
        rows: this.rows,
        cols: this.cols,
        center: {
          x: Math.round(this.boardContainer.x),
          y: Math.round(this.boardContainer.y),
        },
        cellWidth: Math.round(this.cellWidth),
        cellHeight: Math.round(this.cellHeight),
      },
      board: this.board.map((row) =>
        row.map((tile) => (tile ? tile.key : null)),
      ),
      selected: this.selectedTile
        ? {
            row: this.selectedTile.row,
            col: this.selectedTile.col,
            key: this.selectedTile.key,
          }
        : null,
      score: this.score,
      busy: this.isBoardBusy,
      missing: {
        filled: this.collectedMatchKeys ? this.collectedMatchKeys.size : 0,
        total: this.missingSlots ? this.missingSlots.length : 0,
      },
      hint: {
        active: Boolean(this.currentHintMove && this.hintTween),
        targetKey: this.currentHintKey,
        move: this.currentHintMove,
      },
    };

    return JSON.stringify(payload);
  }

  createMissingContainer() {
    const missingImages = ["missing1", "missing2", "missing3"];
    this.missingSlots = [];
    this.collectedMatchKeys = new Set();

    // ===== MISSING CONTAINER =====
    this.missingContainer = this.add.container(0, 0);
    this.missingContainer.setDepth(50000);
    this.missingContainerIsChild = false;

    const slotSize = 220;
    // Left-facing V: index 0 = top-right arm, index 1 = left apex, index 2 = bottom-right arm.
    const vArmX = 170;   // horizontal distance from apex to the outer arms (positive = arms on the right)
    const vArmY = 160;   // vertical offset of the outer arms from the apex
    const slotPositions = [
      { x:  vArmX, y: -vArmY },
      { x:  0,     y:  0     },
      { x:  vArmX, y:  vArmY },
    ];

    this.matchKeys.forEach((key, i) => {
      const textureKey = missingImages[i] || "missing1";
      const img = this.add.image(0, 0, textureKey);

      const { x: posX, y: posY } = slotPositions[i] || slotPositions[0];

      img.setPosition(posX, posY);
      img.setScale(slotSize / Math.max(img.width, img.height));
      img.setDepth(5);

      this.missingContainer.add(img);
      this.missingSlots.push({
        key,
        textureKey,
        image: img,
        filled: false,
        localX: posX,
        localY: posY,
        size: slotSize
      });
    });

    this.layoutMissingContainer();
  }

  layoutMissingContainer() {
    if (!this.missingContainer) {
      return;
    }



    const isPortrait = !this.currentLayout?.isLandscape;
    const shouldBeChild = isPortrait;

    // Handle reparenting when orientation changes
    if (shouldBeChild && !this.missingContainerIsChild) {
      // Moving to portrait: add to boardContainer
      this.boardContainer.add(this.missingContainer);
      this.missingContainer.setDepth(5);
      this.missingContainerIsChild = true;
    } else if (!shouldBeChild && this.missingContainerIsChild) {
      // Moving to landscape: remove from boardContainer (add back to scene)
      this.add.existing(this.missingContainer);
      this.missingContainer.setDepth(50000);
      this.missingContainerIsChild = false;
    }

    if (this.currentLayout?.isLandscape) {
      // Landscape: Independent positioning (not part of grid)
      this.missingContainer.setScale(1);
      this.missingContainer.x = this.currentLayout.rightPanelCenterX + 180;
      this.missingContainer.y = this.scale.height * 0.55;
      return;
    }

    // Portrait: Part of grid (positioned relative to boardContainer)
    this.missingContainer.setScale(.8);
    this.missingContainer.x = this.boardWidth * .25;
    this.missingContainer.y = -(this.boardHeight * .8);
  }

  applyCtaLayout(x, y, targetWidth, pulseAmount = 0.05) {
    if (!this.cta) {
      return;
    }

    const sourceWidth = Math.max(this.cta.width || this.cta.displayWidth || 1, 1);
    const clampedTargetWidth = Math.max(targetWidth, 1);
    const baseScale = clampedTargetWidth / sourceWidth;
    const fromScale = Math.max(baseScale * (1 - pulseAmount), 0.01);
    const toScale = Math.max(baseScale * (1 + pulseAmount), 0.01);

    this.cta.setPosition(x, y);
    this.cta.setScale(baseScale);

    if (this.ctaTweens) {
      this.ctaTweens.stop();
      this.ctaTweens.remove();
    }

    this.ctaTweens = this.tweens.add({
      targets: this.cta,
      scale: {
        from: fromScale,
        to: toScale,
      },
      duration: 600,
      ease: "Quadratic.InOut",
      repeat: -1,
      yoyo: true,
    });
  }

  applyResponsiveLayout(gameSize) {
    const width = Math.max(gameSize?.width || this.scale.width, 1);
    const height = Math.max(gameSize?.height || this.scale.height, 1);
    const viewportWidth = Math.max(
      Math.round(window.visualViewport?.width || window.innerWidth || width),
      1,
    );
    const viewportHeight = Math.max(
      Math.round(window.visualViewport?.height || window.innerHeight || height),
      1,
    );
    const centerX = width * 0.5;
    const isLandscape = viewportWidth > viewportHeight;

    // ===== BASE GRID DIMENSIONS (Dynamic Update) =====
    // CUSTOMIZE: Update base dimensions based on orientation (updates on device rotation)
    // Landscape: 980x980 | Portrait: 980x980 (square)
    if (isLandscape) {
      this.baseGridWidth = 980;
      this.baseGridHeight = 980;
    } else {
      this.baseGridWidth = 980;
      this.baseGridHeight = 980;
    }

    const leftPanelWidth = isLandscape ? width * 0.5 : width;
    const rightPanelWidth = isLandscape ? width * 0.475 : width;
    const leftPanelCenterX = isLandscape ? leftPanelWidth * 0.5 : centerX;
    const rightPanelCenterX = isLandscape
      ? leftPanelWidth + rightPanelWidth * 0.5
      : centerX;

    this.currentLayout = {
      isLandscape,
      leftPanelCenterX,
      rightPanelCenterX,
      leftPanelWidth,
      rightPanelWidth,
      missingY: isLandscape ? height * 0.515 : height * 0.22,
    };

    if (isLandscape) {
      if (this.gridBG) {
        this.resizeGridToFit(leftPanelWidth * 0.80, height * 0.78);
        this.gridBG.setPosition(leftPanelCenterX, height * 0.50);
      }
      this.syncBoardToGridSize();

      if (this.logo) {
        this.logo.setPosition(rightPanelCenterX, height * 0.18);
        this.logo.setScale(1.3);
      }
      if (this.topText) {
        if (this.topTextIsChild) {
          this.add.existing(this.topText);
          this.topTextIsChild = false;
        }
        this.topText.setPosition(rightPanelCenterX - 180, height * 0.35);
        this.topText.setScale(1.8);
      }
      if (this.promo) {
        if (this.promoIsChild) {
          this.add.existing(this.promo);
          this.promoIsChild = false;
        }
        this.promo.setPosition(rightPanelCenterX - 220, height * 0.45);
        this.promo.setScale(1.5);
      }
      if (this.shapeTop) {
        this.shapeTop.setPosition(leftPanelCenterX, height * 0.56 - this.boardHeight / 2 - 100);
        this.shapeTop.setScale((this.boardWidth / this.shapeTop.width) * 0.95);
        this.shapeTop.setVisible(true);
      }
      if (this.shapeBottom) {
        this.shapeBottom.setPosition(leftPanelCenterX, height * 0.50 + this.boardHeight / 2 - 20);
        this.shapeBottom.setScale((this.boardWidth / this.shapeBottom.width) * 0.95);
        this.shapeBottom.setVisible(true);
      }
      if (this.summerSale) {
        if (this.summerSaleIsChild) {
          this.add.existing(this.summerSale);
          this.summerSaleIsChild = false;
        }
        this.summerSale.setPosition(rightPanelCenterX - 320, height * 0.59);//landscape
        this.summerSale.setScale(1.5);
        this.summerSale.setVisible(false);
      }
      if (this.hurryText) {
        if (this.hurryTextIsChild) {
          this.add.existing(this.hurryText);
          this.hurryTextIsChild = false;
        }
        this.hurryText.setPosition(leftPanelCenterX, height * 0.56 - this.boardHeight / 2 - 150);
        this.hurryText.setScale(1.2);
        this.hurryText.setDepth(100);
      }
      if (this.cta) {
        // ===== LANDSCAPE CTA BUTTON =====
        // CUSTOMIZE: CTA width clamped between min-max (350-800 pixels)
        const landscapeTargetWidth = Phaser.Math.Clamp(
          rightPanelWidth * 0.65,
          350,
          800,
        );
        // CUSTOMIZE: CTA Y position (lower value = higher position)
        this.applyCtaLayout(
          rightPanelCenterX,
          height * 0.75,
          landscapeTargetWidth,
          0.04,
        );
      }

      this.layoutMissingContainer();
      return;
    }

    if (this.gridBG) {
      this.resizeGridToBaseSize();
      this.gridBG.setPosition(centerX, height * 0.55);
    }
    this.syncBoardToGridSize();

    if (this.logo) {
      this.logo.setPosition(centerX, height * 0.04);
      this.logo.setScale(0.8);
    }
    const textX = width * 0.35; // Move text a little right

    if (this.topText) {
      if (!this.topTextIsChild && this.boardContainer) {
        this.boardContainer.add(this.topText);
        this.topTextIsChild = true;
      }
      if (this.topTextIsChild) {
        this.topText.setOrigin(0.3, 0.5);
        this.topText.setPosition(-this.boardWidth * 0.28, -this.boardHeight * 0.82);
      } else {
        this.topText.setPosition(width * 0.33, height * 0.11);
      }
      this.topText.setScale(0.9);
    }
    if (this.shapeTop) {
      this.shapeTop.setPosition(centerX, height * 0.56 - this.boardHeight / 2 - 5);
      this.shapeTop.setScale(this.boardWidth / this.shapeTop.width);
      this.shapeTop.setVisible(true);
    }
    if (this.shapeBottom) {
      this.shapeBottom.setPosition(centerX, height * 0.56 + this.boardHeight / 2 - 30);
      this.shapeBottom.setScale(this.boardWidth / this.shapeBottom.width);
      this.shapeBottom.setVisible(true);
    }
    if (this.promo) {
      if (!this.promoIsChild && this.boardContainer) {
        this.boardContainer.add(this.promo);
        this.promoIsChild = true;
      }
      if (this.promoIsChild) {
        this.promo.setOrigin(0.5, 0.5);
        this.promo.setPosition(-this.boardWidth * 0.25, -this.boardHeight * 0.70);
      } else {
        this.promo.setPosition(textX, height * 0.20);
      }
      this.promo.setScale(0.9);
    }
    if (this.summerSale) {
      if (!this.summerSaleIsChild && this.boardContainer) {
        this.boardContainer.add(this.summerSale);
        this.summerSaleIsChild = true;
      }
      if (this.summerSaleIsChild) {
        this.summerSale.setPosition(-this.boardWidth * 0.25, -this.boardHeight * 0.65);
      } else {
        this.summerSale.setPosition(textX, height * 0.25);
      }
      this.summerSale.setScale(0.9);
      this.summerSale.setVisible(false); // Promo asset usually includes this
    }
    if (this.hurryText) {
      if (!this.hurryTextIsChild && this.boardContainer) {
        this.boardContainer.add(this.hurryText);
        this.hurryTextIsChild = true;
      }
      if (this.hurryTextIsChild) {
        this.hurryText.setPosition(0, -this.boardHeight * 0.54);
      } else {
        this.hurryText.setPosition(centerX, height * 0.49);
      }
      this.hurryText.setScale(0.8);
      this.hurryText.setVisible(true);
      this.hurryText.setDepth(100);
    }
   

    if (this.cta) {
      // ===== PORTRAIT CTA BUTTON =====
      // CUSTOMIZE: CTA width clamped between min-max (300-650 pixels)
      const portraitTargetWidth = Phaser.Math.Clamp(width * 0.35, 250, 500);
      // CUSTOMIZE: CTA Y position (0.93 = 93% from top, lower value = higher position)
      this.applyCtaLayout(
        centerX,
        height * 0.93,
        portraitTargetWidth,
        0.05,
      );
    }

    this.layoutMissingContainer();
  }

  handleResize(gameSize) {
    const width = Math.max(gameSize.width || this.scale.width, 1);
    const height = Math.max(gameSize.height || this.scale.height, 1);
    this.cameras.main.setSize(width, height);
    this.applyResponsiveLayout({ width, height });
  }

  resizeGridToFit(maxWidth, maxHeight) {
    if (!this.gridBG || !this.baseGridWidth || !this.baseGridHeight) {
      return;
    }

    // During the setup drop animation the grid must not change size,
    // otherwise tile positions/scales would mismatch mid-animation.
    // Defer the resize — needsPostSetupLayoutSync will re-apply it after animation.
    if (this.isSetupAnimating) {
      this.needsPostSetupLayoutSync = true;
      return;
    }

    const scale = Math.min(
      maxWidth / this.baseGridWidth,
      maxHeight / this.baseGridHeight,
    );

    this.gridBG.setDisplaySize(
      this.baseGridWidth * scale,
      this.baseGridHeight * scale,
    );
  }


  resizeGridToBaseSize() {
    if (!this.gridBG || !this.baseGridWidth || !this.baseGridHeight) {
      return;
    }

    this.gridBG.setDisplaySize(this.baseGridWidth, this.baseGridHeight);
  }

  syncBoardToGridSize() {
    if (!this.gridBG || !this.boardContainer) {
      return;
    }

    this.boardContainer.setPosition(this.gridBG.x, this.gridBG.y);

    // Always redraw the border at the correct responsive size,
    // even while the setup animation is running
    if (this.boardBorder) {
      const curW = this.gridBG.displayWidth;
      const curH = this.gridBG.displayHeight;
      const borderThickness = 12;
      const isLandscape = this.currentLayout?.isLandscape;
      const bScale = isLandscape ? 0.95 : 1.0;
      const bW = curW * bScale;
      const bH = curH * bScale;
      this.boardBorder.clear();
      this.boardBorder.fillStyle(0x000000);
      this.boardBorder.fillRect(
        -bW / 2 - borderThickness,
        -bH / 2 - borderThickness,
        bW + borderThickness * 2,
        bH + borderThickness * 2
      );
      this.boardBorder.setVisible(true);
    }

    if (this.isSetupAnimating) {
      this.needsPostSetupLayoutSync = true;
      return;
    }

    // Always update dimensions and tile scales so tiles appear the right size
    // even while the drop animation is running
    this.boardWidth = this.gridBG.displayWidth;
    this.boardHeight = this.gridBG.displayHeight;
    this.cellWidth = this.boardWidth / this.cols;
    this.cellHeight = this.boardHeight / this.rows;
    const _isPortrait = !this.currentLayout?.isLandscape;
    this.tileSize = Math.min(this.cellWidth, this.cellHeight) * (_isPortrait ? 0.95 : 0.85);

    // Update tile scales (not positions — the animation owns those)
    if (this.board) {
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          const tile = this.board[row]?.[col];
          if (!tile || !tile.sprite) continue;
          const dims = this.getTileDimensions(tile.key);
          const baseScale = this.tileSize / Math.max(tile.sprite.width, tile.sprite.height);
          tile.sprite.setScale(baseScale * dims.width, baseScale * dims.height);
        }
      }
    }

    if (this.isSetupAnimating) {
      this.needsPostSetupLayoutSync = true;
      return;
    }

    // Update background graphics
    this.updateCellBackgrounds();

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.board[row][col];
        if (!tile || !tile.sprite) {
          continue;
        }
        const { x, y } = this.getCellPosition(row, col);
        const dims = this.getTileDimensions(tile.key);
        const baseScale = this.tileSize / Math.max(tile.sprite.width, tile.sprite.height);
        tile.sprite
          .setPosition(x, y)
          .setScale(baseScale * dims.width, baseScale * dims.height);
      }
    }

    // Safety net: if the board is idle, no tile should be left at partial alpha
    // from an interrupted reshuffle/setup fade tween. Force full opacity.
    if (!this.isBoardBusy) {
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          const tile = this.board[row][col];
          if (tile?.sprite && tile.sprite.alpha < 1) {
            tile.sprite.setAlpha(1);
          }
        }
      }
    }

    if (this.hintSpotlightActive && this.currentHintMove) {
      this.applyHintSpotlight(this.currentHintMove);
    }

    // Update hand hint position if active, otherwise schedule new hint
    this.updateHandHintPosition();
    
    if (!this.isBoardBusy && !this.hasRedirectedToEndScene && !this.hintHand) {
      this.scheduleHandHint(250);
    }
  }


  updateHandHintPosition() {
    if (!this.hintHand || !this.currentHintMove) {
      return;
    }

    const fromTile = this.board[this.currentHintMove.from.row]?.[this.currentHintMove.from.col];
    const toTile = this.board[this.currentHintMove.to.row]?.[this.currentHintMove.to.col];
    if (!fromTile || !toTile) {
      return;
    }

    const fromPos = this.getTileWorldPosition(fromTile);
    const toPos = this.getTileWorldPosition(toTile);
    if (!fromPos || !toPos) {
      return;
    }

    // Stop current tween
    this.stopHandHintTween();
    
    // Get current hand position
    const currentX = this.hintHand.x;
    const currentY = this.hintHand.y;
    
    // Smoothly transition to new fromPos, then restart animation
    this.hintTween = this.tweens.add({
      targets: this.hintHand,
      x: fromPos.x,
      y: fromPos.y,
      duration: 120,
      ease: "Sine.Out",
      onComplete: () => {
        // Restart main animation after transition
        this.hintTween = this.tweens.add({
          targets: this.hintHand,
          x: toPos.x,
          y: toPos.y,
          alpha: { from: 0.2, to: 1 },
          duration: 360,
          ease: "Sine.InOut",
          yoyo: true,
          repeat: -1,
          repeatDelay: 420,
        });
      },
    });
  }

  updateCellBackgrounds() {
    if (!this.cellBackgrounds || this.cellBackgrounds.length === 0) {
      return;
    }

    const isPortrait = !this.currentLayout?.isLandscape;

    this.cellBackgrounds.forEach(({ graphics, row, col }) => {
      const { x, y } = this.getCellPosition(row, col);
      const gap = isPortrait ? 6 : 0;
      const cellWidth = isPortrait ? (this.cellWidth - gap) : (this.cellWidth * 0.92);
      const cellHeight = isPortrait ? (this.cellHeight - gap) : (Math.min(this.cellWidth, this.cellHeight) * 0.92);

      graphics.clear();
      graphics.fillStyle(0xffffff);
      graphics.fillRect(
        -cellWidth * 0.5,
        -cellHeight * 0.5,
        cellWidth,
        cellHeight
      );
      graphics.setPosition(x, y);
    });
  }

  getMissingSlotWorldPosition(slot) {
    if (!this.missingContainer) {
      return { x: 0, y: 0 };
    }

    const matrix = this.missingContainer.getWorldTransformMatrix();
    return matrix.transformPoint(slot.localX, slot.localY);
  }

  ensureAudioContextRunning() {
    const ctx = this.sound && this.sound.context;
    if (ctx) {
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
        try {
          ctx.resume().catch(() => {});
        } catch (e) {}
      }

      // AGGRESSIVE JUMPSTART: Play a silent buffer synchronously on iOS
      try {
        const source = ctx.createBufferSource();
        source.buffer = ctx.createBuffer(1, 1, 22050);
        source.connect(ctx.destination);
        source.start(0);
      } catch (e) {}
    }
    
    if (this.sound && typeof this.sound.unlock === 'function') {
      this.sound.unlock();
    }
  }

  stopAllSfx() {
    const all = [
      this.switchSfx,
      this.switchCombo1Sfx,
      this.switchCombo2Sfx,
      this.switchCombo3Sfx,
    ];
    for (const s of all) {
      if (s && s.isPlaying) s.stop();
    }
  }

  playExclusiveSfx(sfx) {
    if (!sfx) return;
    this.ensureAudioContextRunning();
    this.stopAllSfx();
    sfx.play();
  }

  playSwitchSound() {
    if (!this.sound || !this.sound.get("switch") || !this.switchSfx) return;
    this.playExclusiveSfx(this.switchSfx);
  }

  playSwitchComboSound(combo) {
    const normalizedCombo = ((Math.max(combo, 1) - 1) % 3) + 1;
    const comboKey = `switchCombo${normalizedCombo}`;
    if (!this.sound || !this.sound.get(comboKey)) return;

    const comboSfx = this[`switchCombo${normalizedCombo}Sfx`];
    this.playExclusiveSfx(comboSfx);
  }

  playBGMSound() {
    if (!this.sound || !this.sound.get("bgm")) return false;
    if (!this.bgmSfx) return false;
    if (this.bgmSfx.isPlaying) return true;
    if (this.bgmSfx.isPaused) {
      this.bgmSfx.resume();
      return true;
    }
    return this.bgmSfx.play();
  }

  startAudioOnFirstInteraction() {
    if (this.hasStartedBgm) {
      return;
    }

    this.ensureAudioContextRunning();
    this.sound.mute = false;

    this.hasStartedBgm = this.playBGMSound() || false;
  }
}
