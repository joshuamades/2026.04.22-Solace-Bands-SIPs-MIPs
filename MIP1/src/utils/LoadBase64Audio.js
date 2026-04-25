import { SetPendingAudio } from "./Base64Manager.js";

// iOS WKWebView (AppLovin / MRAID) fails silently when Phaser's Loader does
// XHR against long data: or blob: audio URLs — decodeAudioData gets an empty
// buffer and sounds are never added to the cache. WebAudioSoundManager exposes
// `decodeAudio(entries)` which hands the base64 bytes straight to
// decodeAudioData, bypassing the Loader/XHR step entirely. Call at most once
// per scene with every audio file; calling it multiple times breaks the
// pending-audio handshake in Base64Manager.
export function LoadBase64Audio(scene, audioFiles) {
    const normalized = audioFiles.map(f => {
        let data = f.data;
        if (typeof data === 'string' && data.startsWith('data:audio/mp3')) {
            data = data.replace('data:audio/mp3', 'data:audio/mpeg');
        }
        return { key: f.key, data };
    });

    if (scene.sound && typeof scene.sound.decodeAudio === 'function') {
        SetPendingAudio();
        scene.sound.decodeAudio(normalized);
    } else {
        normalized.forEach(f => scene.load.audio(f.key, f.data));
    }
}
