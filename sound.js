/**
 * Web Audio API orqali yog'och shashka tovushlari (tashqi audio fayl kerak emas).
 */
window.SoundFX = (function () {
  let ctx = null;
  let enabled = true;

  try {
    const saved = localStorage.getItem("shashka_sound");
    if (saved === "0") enabled = false;
  } catch (e) {}

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, endFreq, duration, type, gainValue, delay) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainValue, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playWoodClick(pitch, gain, delay) {
    playTone(pitch, pitch * 0.42, 0.075, "triangle", gain, delay);
    playTone(pitch * 2.1, pitch * 0.9, 0.032, "sine", gain * 0.35, delay);
  }

  return {
    isEnabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      try {
        localStorage.setItem("shashka_sound", enabled ? "1" : "0");
      } catch (e) {}
      if (enabled) playWoodClick(420, 0.12, 0);
      return enabled;
    },
    select() {
      playWoodClick(540, 0.08, 0);
    },
    move() {
      playWoodClick(290, 0.16, 0);
    },
    capture() {
      playWoodClick(230, 0.2, 0);
      playWoodClick(380, 0.14, 0.06);
    },
    promote() {
      playTone(523.25, 523.25, 0.16, "triangle", 0.12, 0);
      playTone(659.25, 659.25, 0.18, "triangle", 0.12, 0.08);
      playTone(783.99, 783.99, 0.28, "sine", 0.14, 0.16);
    },
    win() {
      playTone(523.25, 523.25, 0.2, "triangle", 0.12, 0);
      playTone(659.25, 659.25, 0.2, "triangle", 0.12, 0.11);
      playTone(783.99, 783.99, 0.22, "triangle", 0.13, 0.22);
      playTone(1046.5, 1046.5, 0.45, "sine", 0.15, 0.34);
    },
    lose() {
      playTone(392, 340, 0.22, "triangle", 0.1, 0);
      playTone(330, 260, 0.32, "triangle", 0.1, 0.16);
    },
    tap() {
      playWoodClick(480, 0.06, 0);
    }
  };
})();
