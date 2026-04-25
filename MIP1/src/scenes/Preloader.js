import Phaser from "phaser";

import { Base64Manager } from "../utils/Base64Manager.js";
import { LoadBase64Audio } from "../utils/LoadBase64Audio.js";
import { LoadBase64Video } from "../utils/LoadBase64Video.js";
import { adReady } from "../networkPlugin";

import { bgmMP3 } from '../../media/audio_bgm.mp3.js';
import { endcardMP3 } from '../../media/audio_endcard.mp3.js';
import { WitchCombo1MP3 } from '../../media/audio_switch-combo-1.mp3.js';
import { WitchCombo2MP3 } from '../../media/audio_switch-combo-2.mp3.js';
import { WitchCombo3MP3 } from '../../media/audio_switch-combo-3.mp3.js';
import { WitchMP3 } from '../../media/audio_switch.mp3.js';
import { confetti1PNG } from '../../media/images_confetti1.png.js';
import { confetti2PNG } from '../../media/images_confetti2.png.js';
import { confetti3PNG } from '../../media/images_confetti3.png.js';
import { landCapeMP4 } from '../../media/images_endcard_landscape.mp4.js';
import { portraitMP4 } from '../../media/images_endcard_portrait.mp4.js';
import { Collect3BandtoadvancePNG } from '../../media/new_images_Collect 3 Bands to advance.png.js';
import { ctaPNGPNG } from '../../media/new_images_ctaPNG.png.js';
import { handCurUrWEBP } from '../../media/new_images_hand_cursur.webp.js';
import { Logo2PNG } from '../../media/new_images_Logo (2).png.js';
import { product1WEBP } from '../../media/new_images_product1.webp.js';
import { product1MiIngWEBP } from '../../media/new_images_product1_missing.webp.js';
import { product2WEBP } from '../../media/new_images_product2.webp.js';
import { product2MiIngWEBP } from '../../media/new_images_product2_missing.webp.js';
import { product3WEBP } from '../../media/new_images_product3.webp.js';
import { product3MiIngWEBP } from '../../media/new_images_product3_missing.webp.js';
import { Shape1PNG } from '../../media/new_images_Shape-1.png.js';
import { SummerSalePNG } from '../../media/new_images_Summer Sale.png.js';




export class Preloader extends Phaser.Scene {
  constructor() {
    super("Preload");
  }

  init() {
    console.log("%cSCENE::Preloader", "color: #fff; background: #f00;");
  }

  preload() {
    //  Invoke the Base64Manager - pass in the current scene reference and a callback to invoke when it's done
    Base64Manager(this, () => this.base64LoaderComplete());

    //  Images load normally as base64 encoded strings
    this.load.image("cta", ctaPNGPNG);
    this.load.image("logo", Logo2PNG);
    this.load.image("m1", product1WEBP);
    this.load.image("m2", product2WEBP);
    this.load.image("m3", product3WEBP);
    this.load.image("missing1", product1MiIngWEBP);
    this.load.image("missing2", product2MiIngWEBP);
    this.load.image("missing3", product3MiIngWEBP);
    this.load.image("topText", Collect3BandtoadvancePNG);
    this.load.image("summerSale", SummerSalePNG);
    this.load.image("shape1", Shape1PNG);
    this.load.image("handCursor", handCurUrWEBP);

    this.load.image("confetti1", confetti1PNG);
    this.load.image("confetti2", confetti2PNG);
    this.load.image("confetti3", confetti3PNG);

    // Endcard orientation videos (base64)
    LoadBase64Video(this, "endcardPortrait", portraitMP4, 'video/mp4');
    LoadBase64Video(this, "endcardLandscape", landCapeMP4, 'video/mp4');



    // Sfx
    LoadBase64Audio(this, [
      { key: "switch", data: WitchMP3 },
      { key: "bgm", data: bgmMP3 },
      { key: "endcard", data: endcardMP3 },
      { key: "switchCombo1", data: WitchCombo1MP3 },
      { key: "switchCombo2", data: WitchCombo2MP3 },
      { key: "switchCombo3", data: WitchCombo3MP3 },
    ]);
  }

  create() {
    //  This may run before the Loader has completed, so don't use in-flight assets here
  }

  base64LoaderComplete() {
    adReady();

    this.scene.start("Game");
  }
}