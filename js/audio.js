/**
 * UZ CHESS GAMES — Protsedurali Web Audio API Ovoz va Musiqa Dvigateli
 */

class SoundManager {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true;
    this.musicEnabled = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setPreferences({ soundEnabled, musicEnabled }) {
    if (typeof soundEnabled === 'boolean') this.soundEnabled = soundEnabled;
    if (typeof musicEnabled === 'boolean') {
      this.musicEnabled = musicEnabled;
      if (musicEnabled) this.startMusic();
      else this.stopMusic();
    }
  }

  playTone(freq, duration = 0.1, type = 'sine', volume = 0.14, delay = 0) {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(540, 0.05, 'triangle', 0.08);
  }

  playMove() {
    this.playTone(220, 0.07, 'triangle', 0.16);
    this.playTone(165, 0.08, 'sine', 0.12, 0.02);
  }

  playCapture() {
    this.playTone(320, 0.08, 'sawtooth', 0.12);
    this.playTone(130, 0.14, 'triangle', 0.18, 0.03);
  }

  playCheck() {
    this.playTone(620, 0.12, 'triangle', 0.16);
    this.playTone(880, 0.18, 'sine', 0.14, 0.09);
  }

  playCheckmate() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.28, 'triangle', 0.16, idx * 0.1);
    });
  }

  playSuccess() {
    this.playTone(587.33, 0.12, 'sine', 0.14, 0);
    this.playTone(880, 0.22, 'sine', 0.16, 0.1);
  }

  playError() {
    this.playTone(195, 0.14, 'sawtooth', 0.09, 0);
    this.playTone(155, 0.18, 'sawtooth', 0.09, 0.09);
  }

  startMusic() {
    if (!this.musicEnabled || this.musicTimer) return;
    const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 349.23];
    const playStep = () => {
      if (!this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.035, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.9);
    };
    playStep();
    this.musicTimer = window.setInterval(playStep, 900);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundManager = new SoundManager();
