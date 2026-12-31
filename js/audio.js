/* ==========================================================================
   SOUND — plays the sound files in assets/audio/ (effects via playClip,
   looping background track via startMusic) and owns the mute setting.
   The Web Audio synth functions below are older stand-ins that the game no
   longer calls.
   ========================================================================== */

const Sound = (() => {
  let ctx = null;
  let masterGain = null;
  let ambientStarted = false;
  let ambientTimer = null;
  let melodyIndex = 0;

  // Simple major-scale music-box phrase, repeats and drifts in octave a bit
  // to avoid feeling too mechanical.
  const MELODY = [784, 659, 587, 523, 587, 659, 784, 880, 784, 659, 523, 440];

  function ensureContext() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = ctx.createGain();
    masterGain.gain.value = 1;
    masterGain.connect(ctx.destination);
    return ctx;
  }

  function resume() {
    const c = ensureContext();
    if (c.state === "suspended") c.resume();
    return c;
  }

  function tone({ freq, start, duration, type = "sine", gain = 0.2 }) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playHover() {
    const c = resume();
    const t = c.currentTime;
    tone({ freq: 880, start: t, duration: 0.06, type: "sine", gain: 0.05 });
  }

  function playSuccess() {
    const c = resume();
    const t = c.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5 — cheerful little arpeggio
    notes.forEach((f, i) => tone({ freq: f, start: t + i * 0.06, duration: 0.16, type: "triangle", gain: 0.16 }));
  }

  function playFail() {
    const c = resume();
    const t = c.currentTime;
    tone({ freq: 165, start: t, duration: 0.14, type: "square", gain: 0.1 });
    tone({ freq: 110, start: t + 0.08, duration: 0.18, type: "square", gain: 0.09 });
  }

  function scheduleAmbientNote() {
    const t = ctx.currentTime + 0.05;
    const freq = MELODY[melodyIndex % MELODY.length];
    melodyIndex++;
    tone({ freq, start: t, duration: 0.55, type: "sine", gain: 0.03 });
    tone({ freq: freq / 2, start: t, duration: 0.9, type: "sine", gain: 0.018 }); // soft pad underneath
  }

  function startAmbient() {
    if (ambientStarted) return;
    ambientStarted = true;
    resume();
    scheduleAmbientNote();
    ambientTimer = setInterval(scheduleAmbientNote, 650);
  }

  function stopAmbient() {
    if (ambientTimer) clearInterval(ambientTimer);
    ambientTimer = null;
    ambientStarted = false;
  }

  // Plain <audio> playback for sourced sound-file tests (everything else in
  // this module is synthesized). Deliberately keeps playing across screen
  // changes — those are just show/hide of divs, not page navigation — since
  // the whole point of this test is a sound that carries into the next
  // screen rather than cutting off.
  const clips = {};
  // One dial for every sourced clip: 0 = silent, 1 = files at their own level.
  // A clip's own `volume` option is applied on top of this.
  const CLIP_MASTER_VOLUME = 0.6;
  const MUSIC_SRC = "assets/audio/background.mp3";
  // Kept low so effects stay on top, and lower again while a level is played.
  const MUSIC_VOLUME = { menu: 0.2, game: 0.08 };
  let musicVolume = MUSIC_VOLUME.menu;
  const MUTE_KEY = "fairmatch-muted";
  let music = null;
  let muted = false;
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    // Storage can be blocked (private windows); sound just defaults to on.
  }

  function playClip(src, { volume = 1 } = {}) {
    if (muted) return null;
    let clip = clips[src];
    if (!clip) {
      clip = new Audio(src);
      clips[src] = clip;
    }
    clip.volume = Math.min(1, volume * CLIP_MASTER_VOLUME);
    clip.currentTime = 0;
    clip.play().catch(() => {});
    return clip;
  }

  function stopClip(src) {
    if (clips[src]) clips[src].pause();
  }

  // Looping background track. Browsers block audio until the player has
  // interacted with the page, so app.js calls this on every click/key press;
  // it does nothing if the music is already playing.
  function startMusic() {
    if (muted || document.hidden) return;
    if (!music) {
      music = new Audio(MUSIC_SRC);
      music.loop = true;
      music.volume = musicVolume;
    }
    if (music.paused) music.play().catch(() => {});
  }

  // scene: "menu" or "game"
  function setMusicScene(scene) {
    musicVolume = MUSIC_VOLUME[scene];
    if (music) music.volume = musicVolume;
  }

  document.addEventListener("visibilitychange", () => {
    if (!music) return;
    if (document.hidden) music.pause();
    else startMusic();
  });

  function setMuted(value) {
    muted = value;
    try {
      localStorage.setItem(MUTE_KEY, value ? "1" : "0");
    } catch {
      // Not remembered between visits; still applies for this one.
    }
    if (muted) {
      if (music) music.pause();
      Object.values(clips).forEach((c) => c.pause());
    } else {
      startMusic();
    }
  }

  function isMuted() {
    return muted;
  }

  return {
    resume, playHover, playSuccess, playFail, startAmbient, stopAmbient,
    playClip, stopClip, startMusic, setMusicScene, setMuted, isMuted,
  };
})();
