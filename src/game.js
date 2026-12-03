(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Constants and tiny helpers
  // ---------------------------------------------------------------------------
  const W = 1080;
  const H = 1920;
  const CV = { width: W, height: H };
  const ROUND_SECONDS = 60;
  const INTRO_SECONDS = 10;
  const INTRO_SPEED = 0.78;
  const INTRO_FIRST_WAVE_MIN = 0.35;
  const INTRO_FIRST_WAVE_MAX = 0.85;
  const INTRO_WAVE_MIN = 1.9;
  const INTRO_WAVE_MAX = 2.8;
  const WAVE_COUNT_MIN = 3;
  const WAVE_COUNT_MAX = 5;
  const LAST_WARNING = 10;
  const COOLDOWN_MS = 180;
  const HAND_LOST_MS = 280;
  const AUTO_PAUSE_HAND_MS = 900;
  const HAND_FIST_ENTER = 0.56;
  const HAND_OPEN_EXIT = 0.72;

  // The four difficulty tracks all share the same +1 orange rule. They differ
  // in pacing, hazard ratio, combo pressure and the score penalty on a durian.
  const DIFFICULTIES = Object.freeze({
    beginner: {
      id: 'beginner', name: '初级', en: 'EASY', tagline: '先抓住节奏',
      description: '橘子更慢、榴莲更少，失误只扣 1 分。',
      waveMin: 1.35, waveMax: 2.25,
      speedStart: 0.92, speedEnd: 1.12,
      durianRatio: 20,
      comboWindow: 4.4, comboBoost: 0.012, comboMax: 0.06,
      penalty: 1, cameraAssist: 1.7
    },
    intermediate: {
      id: 'intermediate', name: '中级', en: 'NORMAL', tagline: '保持手感',
      description: '标准节奏，榴莲约三成，失误扣 3 分。',
      waveMin: 1.05, waveMax: 1.75,
      speedStart: 1.0, speedEnd: 1.3,
      durianRatio: 30,
      comboWindow: 3.2, comboBoost: 0.022, comboMax: 0.12,
      penalty: 3, cameraAssist: 1.52
    },
    advanced: {
      id: 'advanced', name: '高级', en: 'HARD', tagline: '手眼拉满',
      description: '水果更快，榴莲约四成，失误扣 5 分。',
      waveMin: 0.9, waveMax: 1.5,
      speedStart: 1.06, speedEnd: 1.45,
      durianRatio: 40,
      comboWindow: 2.4, comboBoost: 0.032, comboMax: 0.18,
      penalty: 5, cameraAssist: 1.32
    },
    hell: {
      id: 'hell', name: '地狱级', en: 'HELL', tagline: '一直抓，别停',
      description: '快速随机成波，榴莲一半，失误扣 8 分。',
      waveMin: 0.75, waveMax: 1.25,
      speedStart: 1.15, speedEnd: 1.56,
      durianRatio: 50,
      comboWindow: 1.7, comboBoost: 0.045, comboMax: 0.24,
      penalty: 8, cameraAssist: 1.12
    }
  });
  const DIFFICULTY_ORDER = ['beginner', 'intermediate', 'advanced', 'hell'];
  const DEFAULT_DIFFICULTY = 'beginner';

  const STORAGE = {
    leaderboard: 'niejuzi.leaderboard.v1',
    best: 'niejuzi.best.v1',
    settings: 'niejuzi.settings.v1',
    player: 'niejuzi.player.v1',
    tutorial: 'niejuzi.tutorial.v1'
  };

  const AUDIO_URLS = {
    bgm: 'assets/audio/bgm.mp3',
    failure: 'assets/audio/failure.mp3',
    cheer: 'assets/audio/victory-cheer.mp3',
    orangeBurst: 'assets/audio/orange-burst.mp3'
  };

  const FONT = '"Fusion Pixel", "PingFang SC", monospace';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const lerp = (a, b, t) => a + (b - a) * t;
  const now = () => performance.now();
  const uid = () => {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return `run_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  };
  const codepoints = (str) => Array.from(String(str));

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn('NieJuzi storage failed:', key, err);
      return false;
    }
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  }
  function fmtDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return `${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  function safeNumber(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  function haptic(pattern) {
    if (settings.reduceMotion) return;
    try {
      if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch (err) { /* unsupported */ }
  }
  function difficultyConfig(id = settings.difficulty) {
    return DIFFICULTIES[id] || DIFFICULTIES[DEFAULT_DIFFICULTY];
  }

  // ---------------------------------------------------------------------------
  // Persistent state
  // ---------------------------------------------------------------------------
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const savedSettings = readJSON(STORAGE.settings, {});
  const settings = {
    music: savedSettings.music !== false,
    sfx: savedSettings.sfx !== false,
    reduceMotion: typeof savedSettings.reduceMotion === 'boolean' ? savedSettings.reduceMotion : prefersReducedMotion,
    cameraPreview: savedSettings.cameraPreview !== false,
    cameraBackground: savedSettings.cameraBackground === true,
    difficulty: DIFFICULTIES[savedSettings.difficulty] ? savedSettings.difficulty : DEFAULT_DIFFICULTY
  };
  const savedPlayer = readJSON(STORAGE.player, {});
  const player = {
    playerId: typeof savedPlayer.playerId === 'string' && savedPlayer.playerId ? savedPlayer.playerId : uid(),
    nickname: normalizeNickname(savedPlayer.nickname || '橘子玩家')
  };
  if (!savedPlayer.playerId) writeJSON(STORAGE.player, player);

  const bestRecord = normalizeBest(readJSON(STORAGE.best, null));
  const store = {
    records: normalizeRecords(readJSON(STORAGE.leaderboard, [])),
    best: bestRecord,
    tutorialSeen: (() => {
      try { return localStorage.getItem(STORAGE.tutorial) === '1'; } catch (err) { return false; }
    })()
  };

  function normalizeNickname(value) {
    const clean = String(value || '').replace(/[\r\n\t]/g, ' ').trim();
    const chars = codepoints(clean).slice(0, 12).join('').trim();
    return chars || '橘子玩家';
  }

  function normalizeRecords(input) {
    if (!Array.isArray(input)) return [];
    return input
      .filter((r) => r && typeof r === 'object' && typeof r.runId === 'string')
      .map((r) => ({
        runId: r.runId,
        nickname: normalizeNickname(r.nickname || '橘子玩家'),
        score: Math.max(0, Math.floor(safeNumber(r.score, 0))),
        reason: r.reason === 'durian' ? 'durian' : 'time',
        mode: r.mode === 'camera' ? 'camera' : 'screen',
        difficulty: DIFFICULTIES[r.difficulty] ? r.difficulty : DEFAULT_DIFFICULTY,
        endedAt: Number.isFinite(new Date(r.endedAt).getTime()) ? r.endedAt : new Date().toISOString()
      }))
      .sort(sortRecords)
      .slice(0, 20);
  }
  function normalizeBest(input) {
    if (!input || typeof input !== 'object') return null;
    const score = Math.max(0, Math.floor(safeNumber(input.score, -1)));
    if (score < 0) return null;
    return {
      runId: typeof input.runId === 'string' ? input.runId : '',
      score,
      endedAt: Number.isFinite(new Date(input.endedAt).getTime()) ? input.endedAt : new Date().toISOString()
    };
  }
  function sortRecords(a, b) {
    return b.score - a.score || new Date(a.endedAt).getTime() - new Date(b.endedAt).getTime();
  }

  // ---------------------------------------------------------------------------
  // Assets
  // ---------------------------------------------------------------------------
  const spriteSources = {
    orange: 'assets/orange.png',
    durian: 'assets/durian.png',
    burst: 'assets/orange-burst-vivid.png',
    splashOrange: 'assets/splat-orange.png'
  };
  const sprites = {};
  function preloadSprites() {
    Object.entries(spriteSources).forEach(([key, src]) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { sprites[key] = img; };
      img.onerror = () => { console.warn('NieJuzi asset failed:', src); };
      img.src = src;
    });
  }

  // ---------------------------------------------------------------------------
  // Sound: embedded background/failure/cheer/burst samples plus synthesized feedback.
  // ---------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.muted = false;
      this.musicEnabled = settings.music;
      this.sfxEnabled = settings.sfx;
      this.musicPlaying = false;
      this.scheduler = null;
      this.step = 0;
      this.nextNoteTime = 0;
      this.noiseBuffer = null;
      this.musicLevel = 0.48;
      this.buffers = { bgm: null, failure: null, cheer: null, orangeBurst: null };
      this.bgmBuffer = null;
      this.failureBuffer = null;
      this.cheerBuffer = null;
      this.orangeBurstBuffer = null;
      this.orangeBurstSource = null;
      this.lastOrangeBurstAt = -1;
      this.orangeBurstPlays = 0;
      this.assetPromise = null;
      this.assetsFailed = false;
      this.musicWanted = false;
      this.bgmSource = null;
      this.bgmStartAt = 0;
      this.bgmStartOffset = 0;
      this.bgmOffset = 0;
      this.failSource = null;
      this.cheerSource = null;
      this.pressFlip = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try {
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.88;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.0001;
        this.musicGain.connect(this.master);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.92;
        this.sfxGain.connect(this.master);
        this.makeNoiseBuffer();
        this.loadAudioAssets();
      } catch (err) {
        this.ctx = null;
      }
    }

    makeNoiseBuffer() {
      const length = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }

    ensure() { this.init(); }

    decodeAsset(data) {
      return new Promise((resolve, reject) => {
        let settled = false;
        const done = (buffer) => { if (!settled) { settled = true; resolve(buffer); } };
        const fail = (err) => { if (!settled) { settled = true; reject(err); } };
        try {
          const result = this.ctx.decodeAudioData(data, done, fail);
          if (result && typeof result.then === 'function') result.then(done, fail);
        } catch (err) {
          fail(err);
        }
      });
    }

    loadAudioAssets() {
      if (!this.ctx) return null;
      if (this.assetPromise) return this.assetPromise;
      const load = (url, label) => fetch(url).then((response) => {
        if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
        return response.arrayBuffer();
      }).then((data) => this.decodeAsset(data)).catch((err) => {
        console.warn(`NieJuzi ${label} audio unavailable; using synthesized fallback.`, err);
        return null;
      });
      this.assetPromise = Promise.all([
        load(AUDIO_URLS.bgm, 'background'),
        load(AUDIO_URLS.failure, 'failure'),
        load(AUDIO_URLS.cheer, 'cheer'),
        load(AUDIO_URLS.orangeBurst, 'orange burst')
      ]).then(([bgm, failure, cheer, orangeBurst]) => {
        this.buffers = { bgm, failure, cheer, orangeBurst };
        this.bgmBuffer = bgm;
        this.failureBuffer = failure;
        this.cheerBuffer = cheer;
        this.orangeBurstBuffer = orangeBurst;
        this.assetsFailed = !bgm;
        if (this.musicWanted && this.musicEnabled) this.startMusic();
      });
      return this.assetPromise;
    }

    _fadeMusic(level, duration = 0.18) {
      if (!this.ctx || !this.musicGain) return;
      const t = this.ctx.currentTime;
      const gain = this.musicGain.gain;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(Math.max(0.0001, gain.value), t);
      gain.exponentialRampToValueAtTime(Math.max(0.0001, level), t + duration);
    }

    setMuted(value) {
      this.muted = Boolean(value);
      if (this.master && this.ctx) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.88, this.ctx.currentTime, 0.02);
      }
    }

    setMusicEnabled(value) {
      this.musicEnabled = Boolean(value);
      if (!this.musicEnabled) {
        this.stopMusic();
      } else if (this.musicWanted && this.ctx) {
        this.startMusic();
      }
    }

    setSfxEnabled(value) { this.sfxEnabled = Boolean(value); }

    _tone(freq, when, dur, gain, type, destination, endFreq) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(30, freq), when);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), when + dur);
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), when + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(env);
      env.connect(destination || this.sfxGain);
      osc.start(when);
      osc.stop(when + dur + 0.03);
    }

    _noise(when, dur, gain, frequency, q) {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      src.buffer = this.noiseBuffer;
      filter.type = 'bandpass';
      filter.frequency.value = frequency || 1500;
      filter.Q.value = q || 1.2;
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), when + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      src.start(when);
      src.stop(when + dur + 0.02);
    }

    _noiseSweep(when, dur, gain, startFreq, endFreq, q = 1.2, type = 'bandpass') {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      src.buffer = this.noiseBuffer;
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(Math.max(40, startFreq), when);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), when + dur);
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), when + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      src.start(when);
      src.stop(when + dur + 0.02);
    }

    _pluck(freq, when, dur = 0.46, gain = 0.065, destination = this.sfxGain) {
      if (!this.ctx) return;
      this._tone(freq, when, dur, gain, 'sine', destination);
      this._tone(freq * 2.01, when, dur * 0.62, gain * 0.2, 'triangle', destination);
      this._noise(when, 0.035, gain * 0.16, 2400, 0.8);
    }

    _sfxGuard() { return this.ctx && this.sfxEnabled && !this.muted; }

    button() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(520, t, 0.055, 0.038, 'triangle', this.sfxGain, 340);
      this._noise(t, 0.035, 0.024, 1900, 1.4);
    }

    press() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      const variant = (this.pressFlip = !this.pressFlip);
      const base = variant ? 340 : 294;
      // A light rubbery squeeze: airy squish + springy upstroke.
      this._noiseSweep(t, 0.058, 0.024, 760, 1550, 1.6);
      this._tone(base, t, 0.078, 0.022, 'sine', this.sfxGain, base * 1.52);
      this._tone(base * 0.5, t + 0.006, 0.055, 0.010, 'triangle', this.sfxGain, base * 0.38);
      this._noise(t + 0.012, 0.022, 0.006, 3000, 1.8);
      this._noiseSweep(t + 0.018, 0.052, 0.015, 1800, 620, 2.2);
    }

    empty() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(210, t, 0.095, 0.014, 'sine', this.sfxGain, 165);
      this._noise(t, 0.05, 0.009, 820, 1.2);
    }

    hit(count = 1) {
      if (!this._sfxGuard()) return;
      // 12ms after the squeeze: close enough to feel simultaneous with the
      // particles, while still leaving the press sound a tiny head start.
      const t = this.ctx.currentTime + 0.012;
      const amount = clamp(count, 1, 4);
      const notes = [523.25, 659.25, 783.99, 1046.5];
      // One provided juice sample per successful grab, even when several
      // oranges pop together. Stacking many copies would phase and clip.
      const canPlaySample = this.orangeBurstBuffer && t - this.lastOrangeBurstAt >= 0.06;
      if (canPlaySample) {
        this.stopOrangeBurst();
        const source = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        const buffer = this.orangeBurstBuffer;
        const volume = 0.56 + Math.min(amount - 1, 3) * 0.025;
        source.buffer = buffer;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
        gain.gain.setValueAtTime(volume, t + Math.max(0.18, buffer.duration - 0.18));
        gain.gain.exponentialRampToValueAtTime(0.0001, t + buffer.duration);
        source.connect(gain);
        gain.connect(this.sfxGain);
        source.start(t);
        this.orangeBurstSource = source;
        this.lastOrangeBurstAt = t;
        this.orangeBurstPlays += 1;
        source.onended = () => {
          if (this.orangeBurstSource === source) this.orangeBurstSource = null;
        };
      } else if (!this.orangeBurstBuffer) {
        // Fallback if the provided sample cannot be loaded.
        this._noiseSweep(t, 0.16, 0.095, 3800, 360, 0.8);
        this._noiseSweep(t + 0.006, 0.095, 0.045, 1500, 520, 1.1);
        this._tone(172, t, 0.16, 0.056, 'sine', this.sfxGain, 54);
        this._noise(t + 0.012, 0.05, 0.028, 2500, 1.2);
        const drops = [740, 988, 1244, 1568, 1976];
        for (let i = 0; i < 4 + amount; i += 1) {
          const when = t + 0.042 + i * 0.018;
          const freq = drops[(i + amount) % drops.length];
          this._tone(freq, when, 0.045, 0.009, 'triangle', this.sfxGain, freq * 0.72);
          if (i % 2 === 0) this._noise(when, 0.018, 0.005, 3200, 1.8);
        }
      }
      // Musical score feedback is intentionally separate from the wet burst.
      for (let i = 0; i < amount; i += 1) {
        this._pluck(notes[Math.min(i, notes.length - 1)], t + 0.022 + i * 0.04, 0.42, 0.064 - i * 0.006);
      }
      if (count > 1) {
        this._pluck(1046.5, t + 0.16, 0.32, 0.03);
        this._pluck(1318.5, t + 0.22, 0.35, 0.024);
      }
    }

    stopOrangeBurst(resetGate = false) {
      if (this.orangeBurstSource) {
        try { this.orangeBurstSource.stop(); } catch (err) { /* already stopped */ }
        this.orangeBurstSource = null;
      }
      if (resetGate) this.lastOrangeBurstAt = -1;
    }

    failure() {
      if (!this._sfxGuard()) return;
      this.stopFailure();
      const t = this.ctx.currentTime + 0.01;
      if (!this.failureBuffer) {
        this.durian();
        return;
      }
      const source = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      source.buffer = this.failureBuffer;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.65, t + 0.018);
      gain.gain.setValueAtTime(0.65, t + Math.max(0.2, this.failureBuffer.duration - 0.32));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + this.failureBuffer.duration);
      source.connect(gain);
      gain.connect(this.sfxGain);
      source.start(t);
      this.failSource = source;
      source.onended = () => {
        if (this.failSource === source) this.failSource = null;
      };
      // A short sub-thump anchors the on-screen impact without masking the clip.
      this._tone(66, t, 0.28, 0.026, 'sine', this.sfxGain, 28);
    }

    stopFailure() {
      if (!this.failSource) return;
      try { this.failSource.stop(); } catch (err) { /* already stopped */ }
      this.failSource = null;
    }

    victory() {
      if (!this._sfxGuard()) return;
      this.stopCelebration();
      const t = this.ctx.currentTime + 0.02;
      // Real crowd cheer from the supplied sound library, gently tucked under the fanfare.
      if (this.cheerBuffer) {
        const source = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        source.buffer = this.cheerBuffer;
        const dur = this.cheerBuffer.duration;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.9, t + 0.08);
        gain.gain.setValueAtTime(0.9, t + Math.max(0.25, dur - 0.42));
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        source.connect(gain);
        gain.connect(this.sfxGain);
        source.start(t);
        this.cheerSource = source;
        source.onended = () => {
          if (this.cheerSource === source) this.cheerSource = null;
        };
      } else {
        this.crowdSwell(t, 1.7, 0.028);
      }
      // Bright marimba/kalimba fanfare.
      this._tone(130.81, t, 0.9, 0.026, 'sine', this.sfxGain, 196);
      const motif = [
        [523.25, 0, 0.52, 0.057],
        [659.25, 0.10, 0.52, 0.054],
        [783.99, 0.20, 0.56, 0.050],
        [1046.5, 0.34, 0.72, 0.045]
      ];
      motif.forEach(([freq, offset, dur, gain]) => this._pluck(freq, t + offset, dur, gain));
      [523.25, 659.25, 783.99].forEach((freq, i) => this._pluck(freq, t + 0.48 + i * 0.012, 0.46, 0.028));
      this._pluck(1567.98, t + 0.60, 0.5, 0.022);
      this._noiseSweep(t + 0.01, 0.14, 0.015, 1600, 4600, 0.9);
      this._noise(t + 0.52, 0.08, 0.013, 3400, 1.3);
    }

    stopCelebration() {
      if (this.cheerSource) {
        try { this.cheerSource.stop(); } catch (err) { /* already stopped */ }
        this.cheerSource = null;
      }
    }

    crowdSwell(when, dur, gainValue) {
      if (!this.ctx || !this.noiseBuffer) return;
      const source = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(700, when);
      filter.frequency.linearRampToValueAtTime(1200, when + dur * 0.4);
      filter.frequency.linearRampToValueAtTime(900, when + dur);
      filter.Q.value = 0.7;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(gainValue, when + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      source.start(when);
      source.stop(when + dur + 0.03);
    }

    pain(when) {
      if (!this.ctx) return;
      const start = when + 0.17;
      const osc = this.ctx.createOscillator();
      const formantA = this.ctx.createBiquadFilter();
      const formantB = this.ctx.createBiquadFilter();
      const gainA = this.ctx.createGain();
      const gainB = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(185, start);
      osc.frequency.exponentialRampToValueAtTime(92, start + 0.48);
      formantA.type = 'bandpass';
      formantA.frequency.value = 680;
      formantA.Q.value = 4.2;
      formantB.type = 'bandpass';
      formantB.frequency.value = 1120;
      formantB.Q.value = 6;
      gainA.gain.setValueAtTime(0.0001, start);
      gainA.gain.exponentialRampToValueAtTime(0.052, start + 0.025);
      gainA.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      gainB.gain.setValueAtTime(0.0001, start);
      gainB.gain.exponentialRampToValueAtTime(0.028, start + 0.03);
      gainB.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(formantA);
      osc.connect(formantB);
      formantA.connect(gainA);
      formantB.connect(gainB);
      gainA.connect(this.sfxGain);
      gainB.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.56);
      this._noise(start + 0.02, 0.13, 0.022, 560, 0.7);
    }

    durian() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      // Explosion: sub boom, torn noise, high crack, then a short pained groan.
      this._tone(86, t, 0.9, 0.2, 'sine', this.sfxGain, 26);
      this._tone(154, t + 0.012, 0.32, 0.085, 'triangle', this.sfxGain, 54);
      this._noiseSweep(t, 0.62, 0.19, 1500, 110, 0.7, 'lowpass');
      this._noise(t, 0.06, 0.1, 3600, 1.1);
      this._noise(t + 0.18, 0.3, 0.045, 900, 0.6);
      this.pain(t);
    }

    countdown(tick = 3) {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      const freq = ({ 3: 440, 2: 494, 1: 554 })[tick] || 440;
      this._tone(freq, t, 0.065, 0.052, 'sine', this.sfxGain);
      this._noise(t, 0.026, 0.024, 1800, 1.4);
    }

    go() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._pluck(523.25, t, 0.32, 0.06);
      this._pluck(659.25, t + 0.09, 0.38, 0.05);
      this._pluck(783.99, t + 0.18, 0.5, 0.038);
    }

    warn(second) {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(second <= 3 ? 166 : 138, t, 0.1, second <= 3 ? 0.065 : 0.04, 'sine', this.sfxGain);
      this._noise(t, 0.035, 0.016, 440, 0.9);
    }

    newRecord() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => this._pluck(freq, t + i * 0.11, 0.55, 0.055 - i * 0.004));
      this._noise(t + 0.36, 0.2, 0.02, 2400, 1);
    }

    resultTone(fail) {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      if (fail) {
        this._tone(196, t, 0.28, 0.035, 'sine', this.sfxGain);
        this._tone(164, t + 0.11, 0.4, 0.03, 'sine', this.sfxGain);
      } else {
        this._pluck(392, t, 0.4, 0.03);
        this._pluck(523.25, t + 0.14, 0.6, 0.032);
      }
    }

    error() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(330, t, 0.11, 0.035, 'triangle', this.sfxGain, 280);
      this._tone(260, t + 0.12, 0.16, 0.03, 'triangle', this.sfxGain, 230);
    }

    cameraLost() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(300, t, 0.14, 0.03, 'sine', this.sfxGain, 260);
      this._tone(240, t + 0.13, 0.2, 0.025, 'sine', this.sfxGain, 200);
    }

    startMusic() {
      this.musicWanted = true;
      if (!this.ctx || !this.musicEnabled) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.bgmBuffer) {
        this.startBgm();
      } else if (this.assetsFailed) {
        this.startSynthMusic();
      }
      // Otherwise the asset loader will start the provided background when ready.
    }

    startBgm() {
      if (!this.ctx || !this.musicEnabled || !this.bgmBuffer) return;
      this.stopSynthMusic();
      this._fadeMusic(this.musicLevel, 0.35);
      if (this.bgmSource) return;
      if (this.bgmOffset >= this.bgmBuffer.duration - 0.15) this.bgmOffset = 0;
      const source = this.ctx.createBufferSource();
      source.buffer = this.bgmBuffer;
      source.connect(this.musicGain);
      const startAt = this.ctx.currentTime + 0.03;
      source.start(startAt, this.bgmOffset);
      this.bgmStartAt = startAt;
      this.bgmStartOffset = this.bgmOffset;
      this.bgmSource = source;
      source.onended = () => {
        if (this.bgmSource !== source) return;
        this.bgmSource = null;
        this.bgmOffset = this.bgmBuffer.duration;
      };
    }

    pauseMusic() {
      this.musicWanted = false;
      if (!this.ctx) return;
      if (this.bgmSource) {
        const source = this.bgmSource;
        const now = this.ctx.currentTime;
        this.bgmOffset = clamp(this.bgmStartOffset + Math.max(0, now - this.bgmStartAt), 0, this.bgmBuffer.duration);
        this.bgmSource = null;
        source.onended = null;
        try { source.stop(now + 0.07); } catch (err) { /* already stopped */ }
      }
      this.stopSynthMusic();
      this._fadeMusic(0.0001, 0.07);
    }

    stopMusic() {
      this.musicWanted = false;
      if (this.ctx) {
        if (this.bgmSource) {
          const source = this.bgmSource;
          this.bgmSource = null;
          source.onended = null;
          try { source.stop(this.ctx.currentTime + 0.1); } catch (err) { /* already stopped */ }
        }
        this.bgmOffset = 0;
        this._fadeMusic(0.0001, 0.12);
      }
      this.stopSynthMusic();
    }

    duckMusic(level = 0.2) {
      this._fadeMusic(level, 0.12);
    }

    prepareRound() {
      this.stopFailure();
      this.stopCelebration();
      this.stopOrangeBurst(true);
      this.stopMusic();
    }

    startSynthMusic() {
      if (!this.ctx || !this.musicEnabled || this.musicPlaying) return;
      this.musicPlaying = true;
      this.step = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.1;
      this._fadeMusic(this.musicLevel, 0.3);
      this.scheduler = window.setInterval(() => this.scheduleMusic(), 260);
      this.scheduleMusic();
    }

    scheduleMusic() {
      if (!this.ctx || !this.musicPlaying) return;
      const stepDuration = 60 / 78 / 2;
      const melody = [392, null, 523.25, null, 440, null, 392, 329.63, 293.66, null, 392, null, 523.25, 440, null, null];
      while (this.nextNoteTime < this.ctx.currentTime + 0.85) {
        const freq = melody[this.step % melody.length];
        if (freq) this._pluck(freq, this.nextNoteTime, 0.62, 0.036, this.musicGain);
        if (this.step % 8 === 0) {
          this._tone(130.81, this.nextNoteTime, 1.75, 0.028, 'sine', this.musicGain);
        }
        if (this.step === 0) this._noise(this.nextNoteTime, 0.12, 0.008, 3200, 1.4);
        this.nextNoteTime += stepDuration;
        this.step += 1;
      }
    }

    stopSynthMusic() {
      this.musicPlaying = false;
      if (this.scheduler) {
        clearInterval(this.scheduler);
        this.scheduler = null;
      }
    }

  }

  const audio = new SoundEngine();

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------
  const stage = $('#stage');
  const canvas = $('#game-canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  ctx.imageSmoothingEnabled = false;
  const screens = $$('.screen');
  const els = {
    hud: $('#hud'),
    hudScore: $('#hud-score'),
    hudTime: $('#hud-time'),
    timePanel: $('#time-panel'),
    playStatus: $('#play-status'),
    modeLabel: $('#mode-label'),
    inputState: $('#input-state'),
    homeNickname: $('#home-nickname'),
    homeDifficulty: $('#home-difficulty'),
    homeRules: $('#home-rules'),
    difficultyList: $('#difficulty-list'),
    comboBadge: $('#combo-badge'),
    comboCount: $('#combo-count'),
    camBgLayer: $('#cam-bg-layer'),
    camBackground: $('#cam-background'),
    resultCombo: $('#result-combo'),
    pointer: $('#pointer-cursor'),
    handsLayer: $('#hands-layer'),
    countdown: $('#countdown'),
    countdownReady: $('#countdown-ready'),
    countdownNumber: $('#countdown-number'),
    countdownHint: $('#countdown-hint'),
    toast: $('#toast'),
    confetti: $('#confetti'),
    flash: $('#stage-flash'),
    stageSplatter: $('#stage-splatter'),
    resultBlood: $('#result-blood'),
    resultPlayer: $('#result-player'),
    resultRank: $('#result-rank'),
    overlayPause: $('#overlay-pause'),
    pauseReason: $('#pause-reason'),
    overlayConfirm: $('#overlay-confirm'),
    confirmTitle: $('#confirm-title'),
    confirmBody: $('#confirm-body'),
    confirmOk: $('#btn-confirm-ok'),
    confirmCancel: $('#btn-confirm-cancel'),
    overlayCamera: $('#overlay-camera'),
    cameraTitle: $('#camera-title'),
    cameraBody: $('#camera-body'),
    cameraStatus: $('#camera-status'),
    cameraEnable: $('#btn-camera-enable'),
    cameraEnableLabel: $('#btn-camera-enable-label'),
    camPreview: $('#cam-preview'),
    camVideo: $('#cam-video'),
    boardList: $('#board-list'),
    boardEmpty: $('#board-empty'),
    sideList: $('#side-list'),
    sideEmpty: $('#side-empty'),
    sideBest: $('#side-best'),
    mobileBest: $('#mobile-best'),
    nicknameInput: $('#nickname-input'),
    tutorialLede: $('#tutorial-lede'),
    tutorialStep1Title: $('#tutorial-step1-title'),
    tutorialStep2Title: $('#tutorial-step2-title'),
    tutorialSteps: $('.tutorial-steps'),
    tutorialStep1: $('#tutorial-step1'),
    tutorialStep2: $('#tutorial-step2'),
    tutorialSkip: $('#btn-tutorial-skip'),
    tutorialStart: $('#btn-tutorial-start'),
    nicknameField: $('.nickname-field')
  };

  // ---------------------------------------------------------------------------
  // App state
  // ---------------------------------------------------------------------------
  const app = {
    mode: 'screen',
    screen: 'home',
    difficulty: settings.difficulty,
    returnFromLeaderboard: 'home',
    tutorialPendingStart: false,
    confirmAction: null,
    confirmCancelAction: null,
    cameraPendingStart: false,
    lastResultRecord: null,
    resultSaved: false,
    pointerVisible: false,
    lastFocused: null
  };

  const run = {
    phase: 'idle',
    score: 0,
    elapsed: 0,
    timeLeft: ROUND_SECONDS,
    countdownLeft: 0,
    countdownKind: 'start',
    countdownShown: 0,
    lastTimerSecond: null,
    lastWarningShown: null,
    endReason: null,
    endingLeft: 0,
    runId: null,
    record: null,
    recordSaved: false,
    newRecord: false,
    previousBest: null,
    bag: [],
    introDone: false,
    waveTimer: 0,
    combo: 0,
    comboLeft: 0,
    maxCombo: 0,
    penaltyTaken: 0,
    fruits: [],
    particles: [],
    floaters: [],
    bursts: [],
    rings: [],
    splats: [],
    splashes: [],
    shakeTimeout: null,
    flashTimeout: null,
    joltTimeout: null,
    pointerDown: false
  };

  const camera = {
    active: false,
    ready: false,
    starting: false,
    cancelRequested: false,
    stream: null,
    landmarker: null,
    visionModule: null,
    fileset: null,
    forceCpu: false,
    switchingToCpu: false,
    cpuFallbackTried: false,
    loopId: 0,
    lastVideoTime: -1,
    hands: new Map(),
    handSeenAt: 0,
    noHandSince: 0,
    autoPauseArmedAt: 0,
    trackEnded: false,
    cursors: []
  };

  const fruitSeq = { value: 0 };
  const input = {
    activePointerId: null,
    pointerHideTimer: 0
  };

  // ---------------------------------------------------------------------------
  // UI helpers
  // ---------------------------------------------------------------------------
  let toastTimer = 0;
  function toast(message, duration = 2400) {
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.hidden = false;
    toastTimer = window.setTimeout(() => { els.toast.hidden = true; }, duration);
  }

  function setHidden(element, hidden) {
    if (!element) return;
    element.hidden = Boolean(hidden);
  }

  function hideAllScreens() {
    screens.forEach((screen) => { screen.hidden = true; });
  }

  function showScreen(name, options = {}) {
    const target = screens.find((s) => s.dataset.screen === name);
    if (!target) return;
    hideAllScreens();
    if (name !== 'result') clearConfetti();
    target.hidden = false;
    target.scrollTop = 0;
    app.screen = name;
    setHudVisible(false);
    hidePointer();
    hideHandCursors();
    if (name === 'home') {
      updateHomeUI();
      renderAllBoards();
      setStagePlayingClass(false);
      clearArena();
    }
    if (name === 'settings') syncSettingsUI();
    if (name === 'difficulty') renderDifficultyList();
    if (name === 'leaderboard') {
      app.returnFromLeaderboard = options.from || (app.screen === 'result' ? 'result' : app.returnFromLeaderboard || 'home');
      renderLeaderboard(options.currentRunId || (app.lastResultRecord && app.lastResultRecord.runId));
    }
    if (name === 'tutorial') configureTutorial(options.pendingStart === true);
    updateCameraBackground();
    setOverlayOpenState();
  }

  function goHome() {
    cancelPendingCountdown();
    hideAllOverlays();
    audio.stopFailure();
    audio.stopCelebration();
    audio.stopOrangeBurst(true);
    audio.stopMusic();
    clearArena();
    run.phase = 'idle';
    run.score = 0;
    run.elapsed = 0;
    run.timeLeft = ROUND_SECONDS;
    run.fruits = [];
    run.particles = [];
    run.floaters = [];
    run.bursts = [];
    run.rings = [];
    run.splats = [];
    run.splashes = [];
    hideStageSplatter();
    app.lastResultRecord = null;
    app.resultSaved = false;
    resetCursors();
    releaseCamera();
    setHudVisible(false);
    setStagePlayingClass(false);
    showScreen('home');
    updateCameraBackground();
    updateBrowserTitle('捏橘子 · NIE JUZI');
  }

  function updateHomeUI() {
    els.homeNickname.textContent = player.nickname;
    const chip = els.homeNickname.closest('.player-chip');
    if (chip) chip.setAttribute('aria-label', `修改玩家昵称，当前是 ${player.nickname}`);
    const cfg = difficultyConfig(app.difficulty);
    if (els.homeDifficulty) els.homeDifficulty.textContent = cfg.name;
    if (els.homeRules) els.homeRules.textContent = `${cfg.name} · 60 秒 · 榴莲结束并 -${cfg.penalty} 分`;
    $$('.mode-card').forEach((card) => {
      const active = card.dataset.mode === app.mode;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    renderAllBoards();
  }

  function setDifficulty(id) {
    if (!DIFFICULTIES[id]) return;
    settings.difficulty = id;
    app.difficulty = id;
    saveSettings();
    updateHomeUI();
    renderDifficultyList();
    audio.button();
    showScreen('home');
    toast(`难度已设为 ${DIFFICULTIES[id].name}`);
  }

  function renderDifficultyList() {
    if (!els.difficultyList) return;
    els.difficultyList.replaceChildren();
    DIFFICULTY_ORDER.forEach((id) => {
      const cfg = DIFFICULTIES[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `difficulty-card${app.difficulty === id ? ' is-selected' : ''}`;
      card.dataset.difficulty = id;
      card.setAttribute('aria-pressed', app.difficulty === id ? 'true' : 'false');

      const top = document.createElement('div');
      top.className = 'dc-top';
      const name = document.createElement('span');
      name.className = 'dc-name';
      name.textContent = cfg.name;
      const en = document.createElement('span');
      en.className = 'dc-en';
      en.textContent = cfg.en;
      const tag = document.createElement('span');
      tag.className = 'dc-tag';
      tag.textContent = cfg.tagline;
      top.append(name, en, tag);

      const check = document.createElement('span');
      check.className = 'dc-check';
      check.setAttribute('aria-hidden', 'true');
      check.textContent = '✓';

      const desc = document.createElement('p');
      desc.className = 'dc-desc';
      desc.textContent = cfg.description;

      const stats = document.createElement('div');
      stats.className = 'dc-stats';
      const statValues = [
        [`${cfg.speedStart.toFixed(2)}–${cfg.speedEnd.toFixed(2)}×`, '速度'],
        [`${cfg.waveMin.toFixed(2)}–${cfg.waveMax.toFixed(2)}s`, '随机波次'],
        [`${WAVE_COUNT_MIN}–${WAVE_COUNT_MAX} 颗`, '每波'],
        [`${cfg.durianRatio}%`, '榴莲概率'],
        [`${cfg.comboWindow.toFixed(1)}s`, '连击压力'],
        [`−${cfg.penalty} 分`, '失误']
      ];
      statValues.forEach(([value, label]) => {
        const chip = document.createElement('span');
        chip.className = 'dc-stat';
        const strong = document.createElement('b');
        strong.textContent = value;
        chip.append(strong, document.createTextNode(` ${label}`));
        stats.append(chip);
      });

      card.append(top, desc, stats, check);
      card.addEventListener('click', () => setDifficulty(id));
      els.difficultyList.append(card);
    });
  }

  function selectMode(mode) {
    if (!['camera', 'screen'].includes(mode)) return;
    if (app.mode === 'screen' && mode === 'camera') {
      // Keeping the swap symmetrical: no camera is started until the user begins.
    }
    if (app.mode !== mode) audio.button();
    app.mode = mode;
    updateHomeUI();
    if (mode === 'screen' && camera.active) releaseCamera();
    if (mode === 'screen') hideHandCursors();
  }

  function setHudVisible(visible) {
    setHidden(els.hud, !visible);
    setHidden(els.playStatus, !visible);
  }

  function updateHud(force = false) {
    const displayScore = String(run.score).padStart(2, '0');
    if (force || els.hudScore.textContent !== displayScore) els.hudScore.textContent = displayScore;
    const clock = fmtClock(run.timeLeft);
    if (force || els.hudTime.textContent !== clock) els.hudTime.textContent = clock;
    const warning = run.timeLeft <= LAST_WARNING && run.timeLeft > 0 && run.phase !== 'idle';
    els.timePanel.classList.toggle('is-warning', warning);
    els.modeLabel.textContent = `${app.mode === 'camera' ? '摄像头' : '屏幕'} · ${difficultyConfig(app.difficulty).name}`;
    const inIntro = run.phase === 'playing' && run.elapsed < INTRO_SECONDS;
    if (app.mode === 'camera') {
      const found = camera.handSeenAt && now() - camera.handSeenAt < 500;
      els.inputState.textContent = inIntro ? '热身 · 摊开手掌' : (found ? '握拳抓取' : '正在寻找手…');
      els.inputState.classList.toggle('is-alert', !found && !inIntro);
    } else {
      els.inputState.textContent = inIntro ? '热身 · 慢慢抓' : (run.phase === 'playing' ? '点击抓取' : '准备');
      els.inputState.classList.remove('is-alert');
    }
  }

  function updateComboUi(animate = false) {
    if (!els.comboBadge || !els.comboCount) return;
    const active = run.combo > 0;
    els.comboBadge.hidden = !active;
    if (active) {
      els.comboCount.textContent = String(run.combo);
      els.comboBadge.style.setProperty('--combo-left', '1');
      els.comboBadge.classList.toggle('is-cooling', run.comboLeft <= 1.1);
      if (animate) {
        els.comboBadge.style.animation = 'none';
        void els.comboBadge.offsetWidth;
        els.comboBadge.style.animation = '';
      }
    }
  }

  function bumpScoreHud() {
    els.hudScore.classList.remove('is-bumping');
    void els.hudScore.offsetWidth;
    els.hudScore.classList.add('is-bumping');
    window.setTimeout(() => els.hudScore.classList.remove('is-bumping'), 150);
  }

  function setStagePlayingClass(playing) {
    stage.classList.toggle('is-playing', Boolean(playing));
  }

  function updateBrowserTitle(text) {
    document.title = text;
  }

  // ---------------------------------------------------------------------------
  // Screen transitions
  // ---------------------------------------------------------------------------
  function openLeaderboard(from = null) {
    const source = from || (app.screen === 'result' ? 'result' : 'home');
    app.returnFromLeaderboard = source;
    showScreen('leaderboard', { from: source, currentRunId: app.lastResultRecord ? app.lastResultRecord.runId : null });
  }

  function closeLeaderboard() {
    if (app.returnFromLeaderboard === 'result' && app.lastResultRecord) {
      showScreen('result');
      fillResultScreen();
    } else {
      showScreen('home');
    }
  }

  function openSettings() {
    app.returnFromLeaderboard = app.screen === 'result' ? 'result' : 'home';
    showScreen('settings');
    window.setTimeout(() => {
      els.nicknameInput.focus();
      els.nicknameInput.select();
    }, 80);
  }

  function closeSettings() {
    commitNickname();
    if (app.returnFromLeaderboard === 'result' && app.lastResultRecord) {
      showScreen('result');
      fillResultScreen();
    } else {
      showScreen('home');
    }
  }

  function configureTutorial(pendingStart) {
    app.tutorialPendingStart = Boolean(pendingStart);
    const cameraMode = app.mode === 'camera';
    if (els.tutorialSteps) els.tutorialSteps.dataset.mode = cameraMode ? 'camera' : 'screen';
    els.tutorialLede.textContent = cameraMode
      ? '手掌进入画面，张开再握拳，就能抓住橘子。'
      : '这次用鼠标或触控。光标就是你的手，点击即抓取。';
    if (els.tutorialStep1Title) els.tutorialStep1Title.textContent = cameraMode ? '把手掌放进画面' : '把光标对准橘子';
    if (els.tutorialStep2Title) els.tutorialStep2Title.textContent = cameraMode ? '张开，再握拳' : '点击，抓取';
    els.tutorialStep1.textContent = cameraMode
      ? '手部光标跟着掌心移动，不用去对准指尖。把手掌完整放进取景框。'
      : '移动鼠标或手指，让光标对准橘子。不需要拖动，也不需要长按。';
    els.tutorialStep2.textContent = cameraMode
      ? '手掌张开后握拳，抓取判定在拳头闭合的一瞬间触发。松开手掌后可再次抓取。'
      : '鼠标左键或单指按下一次即可抓取。按住不会重复计分，松开后才能再次点击。';
    els.tutorialStart.innerHTML = `${pendingStart ? '开始游戏' : '开始游戏'} <svg><use href="#i-arrow"></use></svg>`;
    els.tutorialSkip.textContent = pendingStart ? '跳过' : '返回首页';
    if (!store.tutorialSeen) {
      store.tutorialSeen = true;
      try { localStorage.setItem(STORAGE.tutorial, '1'); } catch (err) { /* non-fatal */ }
    }
  }

  function tutorialPrimary() {
    audio.button();
    const pending = app.tutorialPendingStart;
    app.tutorialPendingStart = false;
    if (!pending) {
      startRequested();
      return;
    }
    requestStart({ fromTutorial: true });
  }

  function tutorialSkip() {
    audio.button();
    const pending = app.tutorialPendingStart;
    app.tutorialPendingStart = false;
    if (pending) requestStart({ fromTutorial: true, skipTutorial: true });
    else showScreen('home');
  }

  // ---------------------------------------------------------------------------
  // Startup
  // ---------------------------------------------------------------------------
  preloadSprites();
  bindEvents();
  applySettingsUI();
  updateHomeUI();
  renderAllBoards();
  updateHud(true);
  showScreen('home');
  requestAnimationFrame(loop);

  // A small public hook is useful for exhibition QA and for automated previews.
  // It cannot change rules or write leaderboard entries by itself.
  window.NJ = {
    get phase() { return run.phase; },
    get score() { return run.score; },
    get mode() { return app.mode; },
    preview(screen) {
      if (['home', 'tutorial', 'leaderboard', 'settings'].includes(screen)) {
        goHome();
        showScreen(screen);
      }
    },
    finish(reason = 'time') {
      if (run.phase === 'playing') endRound(reason === 'durian' ? 'durian' : 'time');
    },
    start() { startRequested(); },
    pause() { pauseGame('manual'); },
    hydrateBoard() { renderAllBoards(); }
  };

  if (new URLSearchParams(window.location.search).has('qa')) {
    window.NJ.qa = {
      state() {
        return {
          phase: run.phase, score: run.score, elapsed: run.elapsed,
          difficulty: app.difficulty, combo: run.combo, maxCombo: run.maxCombo,
          waveTimer: Math.round(run.waveTimer * 1000) / 1000,
          fruits: run.fruits.map((f) => ({ id: f.id, type: f.type, x: Math.round(f.x), y: Math.round(f.y), age: Math.round(f.age * 1000) / 1000, hittable: f.hittable }))
        };
      },
      addScore(n) { run.score = Math.max(0, run.score + Number(n || 0)); updateHud(true); },
      setElapsed(seconds) { run.elapsed = clamp(Number(seconds || 0), 0, ROUND_SECONDS); run.timeLeft = Math.max(0, ROUND_SECONDS - run.elapsed); updateHud(true); },
      grab(x, y) { resolveGrab(Number(x), Number(y), 'screen'); },
      spawnWave(count = 4, durianChance = 0.5, intro = false) { return spawnWave({ count, durianChance, intro: Boolean(intro) }); },
      feedHands(hands) { processHands(hands || []); },
      handOpenness(hands) { return hands && hands.length ? handOpenness(hands[0]) : 0; },
      spawnOrange() { spawnFruit('orange'); },
      spawnDurian() { spawnFruit('durian'); },
      spawnAt(type, x, y) {
        const isDurian = type === 'durian';
        run.fruits.push({
          id: ++fruitSeq.value, type: isDurian ? 'durian' : 'orange',
          startX: Number(x), endX: Number(x), startY: Number(y),
          x: Number(x), y: Number(y), h: 0, T: 999, age: 0,
          r: isDurian ? 108 : 96, hitScale: isDurian ? 0.92 : 1.12,
          wobble: 0, active: true, hittable: true, opacity: 1, intro: false
        });
      },
      finish(reason = 'time') { if (run.phase === 'playing') endRound(reason === 'durian' ? 'durian' : 'time'); },
      hideCountdown() { hideCountdown(); beginPlaying(); },
      audioState() {
        const bufferInfo = (buffer) => buffer ? { duration: Math.round(buffer.duration * 1000) / 1000, channels: buffer.numberOfChannels } : null;
        return {
          context: audio.ctx ? audio.ctx.state : null,
          musicEnabled: audio.musicEnabled,
          musicWanted: audio.musicWanted,
          bgmPlaying: Boolean(audio.bgmSource),
          bgmOffset: Math.round(audio.bgmOffset * 1000) / 1000,
          musicGain: audio.musicGain ? Math.round(audio.musicGain.gain.value * 1000) / 1000 : null,
          buffers: {
            bgm: bufferInfo(audio.bgmBuffer),
            failure: bufferInfo(audio.failureBuffer),
            cheer: bufferInfo(audio.cheerBuffer),
            orangeBurst: bufferInfo(audio.orangeBurstBuffer)
          },
          failurePlaying: Boolean(audio.failSource),
          cheerPlaying: Boolean(audio.cheerSource),
          orangeBurstPlaying: Boolean(audio.orangeBurstSource),
          orangeBurstPlays: audio.orangeBurstPlays,
          muted: audio.muted
        };
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Settings, nickname and leaderboard persistence
  // ---------------------------------------------------------------------------
  function saveSettings() {
    writeJSON(STORAGE.settings, settings);
  }

  function savePlayer() {
    writeJSON(STORAGE.player, player);
  }

  function applySettingsUI() {
    document.body.classList.toggle('reduce-motion', settings.reduceMotion);
    $$('.switch[data-setting]').forEach((button) => {
      const key = button.dataset.setting;
      const enabled = Boolean(settings[key]);
      button.setAttribute('aria-checked', enabled ? 'true' : 'false');
    });
    if (els.nicknameInput) els.nicknameInput.value = player.nickname;
    els.camPreview.classList.toggle('is-preview-off', !settings.cameraPreview);
    updateCameraBackground();
    syncSoundUI();
  }

  function syncSettingsUI() {
    $$('.switch[data-setting]').forEach((button) => {
      const key = button.dataset.setting;
      button.setAttribute('aria-checked', settings[key] ? 'true' : 'false');
    });
    els.nicknameInput.value = player.nickname;
    els.camPreview.classList.toggle('is-preview-off', !settings.cameraPreview);
  }

  function setNickname(value, announce = false) {
    const next = normalizeNickname(value);
    const changed = next !== player.nickname;
    player.nickname = next;
    if (changed) savePlayer();
    els.homeNickname.textContent = player.nickname;
    if (els.nicknameInput) els.nicknameInput.value = player.nickname;
    if (announce && changed) toast('昵称已更新');
    return changed;
  }

  function commitNickname() {
    const typed = els.nicknameInput ? els.nicknameInput.value : player.nickname;
    const normalized = normalizeNickname(typed);
    if (codepoints(String(typed).trim()).length === 0) toast('昵称不能为空，已恢复为“橘子玩家”');
    setNickname(normalized);
  }

  function toggleSetting(key) {
    if (!(key in settings)) return;
    settings[key] = !settings[key];
    saveSettings();
    applySettingsUI();
    if (key === 'music') audio.setMusicEnabled(settings.music);
    if (key === 'sfx') audio.setSfxEnabled(settings.sfx);
    if (key === 'reduceMotion') document.body.classList.toggle('reduce-motion', settings.reduceMotion);
    if (key === 'cameraPreview') {
      els.camPreview.classList.toggle('is-preview-off', !settings.cameraPreview);
      if (!settings.cameraPreview) toast('摄像头预览已关闭，手部识别仍会工作');
    }
    if (key === 'cameraBackground') {
      updateCameraBackground();
      if (settings.cameraBackground && !camera.active) toast('开启摄像头模式后，实时背景会在游戏中显示');
    }
    audio.button();
    syncSettingsUI();
  }

  function syncSoundUI() {
    const button = $('#btn-sound');
    if (!button) return;
    const use = $('use', button);
    if (use) use.setAttribute('href', audio.muted ? '#i-muted' : '#i-sound');
    button.setAttribute('aria-label', audio.muted ? '开启声音' : '关闭声音');
    button.title = audio.muted ? '开启声音' : '关闭声音';
  }

  function toggleMuted() {
    audio.ensure();
    audio.setMuted(!audio.muted);
    syncSoundUI();
    if (!audio.muted) {
      audio.button();
      if (run.phase === 'playing') {
        audio.startMusic();
      }
    }
    toast(audio.muted ? '声音已关闭' : '声音已开启');
  }

  function renderAllBoards() {
    renderSideBoard();
    if (app.screen === 'leaderboard') renderLeaderboard();
  }

  function renderSideBoard() {
    if (!els.sideList) return;
    els.sideList.replaceChildren();
    const top = store.records.slice(0, 5);
    top.forEach((record, i) => {
      const li = document.createElement('li');
      li.className = `side-row${i === 0 ? ' is-first' : ''}`;
      const rank = document.createElement('span');
      rank.className = 'side-rank';
      rank.textContent = pad2(i + 1);
      const name = document.createElement('span');
      name.className = 'side-name';
      name.textContent = record.nickname;
      const score = document.createElement('strong');
      score.className = 'side-score';
      score.textContent = String(record.score);
      li.append(rank, name, score);
      els.sideList.append(li);
    });
    els.sideEmpty.hidden = top.length > 0;
    els.sideList.hidden = top.length === 0;
    els.sideBest.textContent = store.best ? String(store.best.score) : '暂无';
    els.sideBest.classList.toggle('is-empty', !store.best);
    if (els.mobileBest) els.mobileBest.textContent = store.best ? String(store.best.score) : '暂无';
  }

  function renderLeaderboard(currentRunId = null) {
    if (!els.boardList) return;
    els.boardList.replaceChildren();
    const records = store.records.slice(0, 20);
    const highlightId = currentRunId || (app.lastResultRecord ? app.lastResultRecord.runId : null);
    if (records.length === 0) {
      els.boardEmpty.hidden = false;
      els.boardList.hidden = true;
      return;
    }
    els.boardEmpty.hidden = true;
    els.boardList.hidden = false;
    records.forEach((record, i) => {
      const li = document.createElement('li');
      li.className = `board-row${i < 3 ? ' is-top' : ''}${record.runId === highlightId ? ' is-current' : ''}`;
      const rank = document.createElement('span');
      rank.className = 'board-rank';
      if (i < 3) {
        const medal = document.createElement('i');
        medal.className = 'medal';
        medal.setAttribute('aria-hidden', 'true');
        rank.append(medal);
      }
      rank.append(document.createTextNode(pad2(i + 1)));
      const playerCell = document.createElement('div');
      playerCell.className = 'board-player';
      const name = document.createElement('span');
      name.className = 'board-name';
      name.textContent = record.nickname;
      const meta = document.createElement('span');
      meta.className = 'board-meta';
      const difficulty = document.createElement('span');
      difficulty.className = 'board-difficulty';
      difficulty.textContent = difficultyConfig(record.difficulty).name;
      const mode = document.createElement('span');
      mode.textContent = record.mode === 'camera' ? '摄像头' : '屏幕';
      const dot = document.createElement('span');
      dot.textContent = '·';
      const reason = document.createElement('span');
      reason.className = record.reason === 'durian' ? 'is-durian' : '';
      reason.textContent = record.reason === 'durian' ? '榴莲结束' : '时间到';
      const date = document.createElement('span');
      date.textContent = fmtDate(record.endedAt);
      meta.append(difficulty, mode, dot, reason, date);
      if (record.runId === highlightId) {
        const tag = document.createElement('span');
        tag.className = 'board-current-tag';
        tag.textContent = '本局';
        meta.append(tag);
      }
      playerCell.append(name, meta);
      const score = document.createElement('strong');
      score.className = 'board-score';
      score.textContent = String(record.score);
      li.append(rank, playerCell, score);
      els.boardList.append(li);
    });
  }

  function saveRecord(record) {
    try {
      const existing = normalizeRecords(readJSON(STORAGE.leaderboard, []));
      const alreadyStored = existing.some((item) => item.runId === record.runId);
      let merged;
      if (!alreadyStored) {
        merged = existing.concat(record).sort(sortRecords).slice(0, 20);
        const wroteBoard = writeJSON(STORAGE.leaderboard, merged);
        if (!wroteBoard) return false;
        store.records = merged;
      } else {
        store.records = existing;
      }
      const currentBest = normalizeBest(readJSON(STORAGE.best, null)) || store.best;
      if (!currentBest || record.score > currentBest.score) {
        const nextBest = { runId: record.runId, score: record.score, endedAt: record.endedAt };
        const wroteBest = writeJSON(STORAGE.best, nextBest);
        if (!wroteBest) return false;
        store.best = nextBest;
      }
      renderAllBoards();
      return true;
    } catch (err) {
      console.warn('NieJuzi save failed:', err);
      return false;
    }
  }

  function clearLeaderboard() {
    try {
      localStorage.removeItem(STORAGE.leaderboard);
      localStorage.removeItem(STORAGE.best);
    } catch (err) { /* storage may be unavailable */ }
    store.records = [];
    store.best = null;
    renderAllBoards();
    renderSideBoard();
    if (app.screen === 'leaderboard') renderLeaderboard();
    toast('本机排行榜已清空');
  }

  // ---------------------------------------------------------------------------
  // Start, countdown and pause
  // ---------------------------------------------------------------------------
  function startRequested() {
    audio.ensure();
    audio.button();
    if (!store.tutorialSeen && app.screen === 'home') {
      showScreen('tutorial', { pendingStart: true });
      return;
    }
    requestStart();
  }

  function requestStart(options = {}) {
    if (!options.skipTutorial && !store.tutorialSeen) {
      showScreen('tutorial', { pendingStart: true });
      return;
    }
    if (app.mode === 'camera' && !camera.ready) {
      openCameraOverlay(true);
      return;
    }
    beginRound();
  }

  function beginRound() {
    hideAllOverlays();
    hideAllScreens();
    app.screen = null;
    app.difficulty = settings.difficulty;
    audio.prepareRound();
    cancelPendingCountdown();
    clearConfetti();
    clearArena();
    resetCursors();
    run.score = 0;
    run.elapsed = 0;
    run.timeLeft = ROUND_SECONDS;
    run.countdownKind = 'start';
    run.countdownLeft = 3;
    run.countdownShown = 3;
    run.lastTimerSecond = null;
    run.lastWarningShown = null;
    run.endReason = null;
    run.endingLeft = 0;
    run.runId = uid();
    run.record = null;
    run.recordSaved = false;
    run.newRecord = false;
    run.previousBest = store.best ? store.best.score : null;
    run.introDone = false;
    run.waveTimer = rand(INTRO_FIRST_WAVE_MIN, INTRO_FIRST_WAVE_MAX);
    run.combo = 0;
    run.comboLeft = 0;
    run.maxCombo = 0;
    run.penaltyTaken = 0;
    run.fruits = [];
    run.particles = [];
    run.floaters = [];
    run.bursts = [];
    run.rings = [];
    run.splats = [];
    run.splashes = [];
    hideStageSplatter();
    run.phase = 'countdown';
    run.pointerDown = false;
    app.resultSaved = false;
    app.lastResultRecord = null;
    input.activePointerId = null;
    setHudVisible(true);
    setStagePlayingClass(false);
    updateHud(true);
    updateComboUi();
    setCountdownVisible('start', 3);
    updateCameraBackground();
    updateBrowserTitle('捏橘子 · 进行中');
    audio.ensure();
    audio.setMusicEnabled(settings.music);
    audio.setSfxEnabled(settings.sfx);
    audio.countdown(3);
    if (camera.ready) resetCameraGestures();
  }

  function setCountdownVisible(kind, number) {
    els.countdown.hidden = false;
    els.countdownReady.textContent = kind === 'resume' ? '继续' : '准备';
    els.countdownHint.textContent = kind === 'resume'
      ? '回到刚才的位置'
      : (app.mode === 'camera' ? '摊开手掌，等橘子靠近' : '对准橘子，按下抓取');
    setCountdownNumber(number);
  }

  function setCountdownNumber(number) {
    els.countdownNumber.textContent = String(number);
    els.countdownNumber.style.animation = 'none';
    void els.countdownNumber.offsetWidth;
    els.countdownNumber.style.animation = '';
  }

  function hideCountdown() {
    els.countdown.hidden = true;
  }

  function beginPlaying() {
    run.phase = 'playing';
    hideCountdown();
    setStagePlayingClass(true);
    updateHud(true);
    hidePointer();
    resetCameraGestures();
    camera.autoPauseArmedAt = now();
    audio.startMusic();
    audio.go();
    updateCameraBackground();
    updateBrowserTitle('捏橘子 · 进行中');
  }

  function updateCountdown(dt) {
    run.countdownLeft -= dt;
    if (run.countdownLeft <= 0) {
      beginPlaying();
      return;
    }
    const num = Math.ceil(run.countdownLeft);
    if (num !== run.countdownShown && num >= 1) {
      run.countdownShown = num;
      setCountdownNumber(num);
      audio.countdown(num);
    }
  }

  function cancelPendingCountdown() {
    hideCountdown();
  }

  function pauseGame(reason = 'manual') {
    if (run.phase !== 'playing') return;
    run.phase = 'paused';
    setStagePlayingClass(false);
    hidePointer();
    hideHandCursors();
    els.pauseReason.textContent = ({
      manual: '你暂停了游戏。',
      hands: '未检测到手。',
      camera: '摄像头连接中断。',
      focus: '页面失去焦点，已自动暂停。'
    })[reason] || '你暂停了游戏。';
    openOverlay(els.overlayPause, $('#btn-resume'));
    audio.pauseMusic();
    updateCameraBackground();
    if (reason === 'hands' || reason === 'camera') audio.cameraLost();
    else audio.button();
    updateHud(true);
  }

  function resumeGame() {
    if (run.phase !== 'paused') return;
    closeOverlay(els.overlayPause);
    run.phase = 'countdown';
    run.countdownKind = 'resume';
    run.countdownLeft = 3;
    run.countdownShown = 3;
    setCountdownVisible('resume', 3);
    setStagePlayingClass(false);
    updateCameraBackground();
    audio.countdown(3);
    updateHud(true);
  }

  function openRestartConfirm(fromPaused = false) {
    if (run.phase === 'playing') {
      run.phase = 'paused';
      setStagePlayingClass(false);
      hidePointer();
      hideHandCursors();
      audio.pauseMusic();
    }
    if (fromPaused) setHidden(els.overlayPause, true);
    app.confirmAction = () => { beginRound(); };
    app.confirmCancelAction = () => {
      if (fromPaused) {
        openOverlay(els.overlayPause, $('#btn-resume'));
      } else if (run.phase === 'paused') {
        resumeGame();
      }
    };
    els.confirmTitle.textContent = '重新开始？';
    els.confirmBody.textContent = fromPaused
      ? '当前得分和场上水果会被清空，重新从 3 秒倒计时开始。'
      : '当前得分和场上水果会被清空，重新从 3 秒倒计时开始。';
    els.confirmOk.textContent = '确认重开';
    els.confirmOk.className = 'btn btn-danger';
    openOverlay(els.overlayConfirm, els.confirmCancel);
  }

  function openExitConfirm() {
    if (run.phase !== 'paused' && run.phase !== 'playing') return;
    if (run.phase === 'playing') {
      run.phase = 'paused';
      setStagePlayingClass(false);
      hidePointer();
    }
    setHidden(els.overlayPause, true);
    app.confirmAction = () => { goHome(); };
    app.confirmCancelAction = () => { openOverlay(els.overlayPause, $('#btn-resume')); };
    els.confirmTitle.textContent = '退出本局？';
    els.confirmBody.textContent = '本局成绩不会写入排行榜。';
    els.confirmOk.textContent = '退出本局';
    els.confirmOk.className = 'btn btn-danger';
    openOverlay(els.overlayConfirm, els.confirmCancel);
  }

  function openClearBoardConfirm() {
    app.confirmAction = () => { clearLeaderboard(); };
    app.confirmCancelAction = () => {};
    els.confirmTitle.textContent = '清空本机记录？';
    els.confirmBody.textContent = '排行榜和个人最佳会一起删除，无法恢复。设置与昵称不受影响。';
    els.confirmOk.textContent = '清空记录';
    els.confirmOk.className = 'btn btn-danger';
    openOverlay(els.overlayConfirm, els.confirmCancel);
  }

  function confirmYes() {
    const action = app.confirmAction;
    closeOverlay(els.overlayConfirm);
    if (action) action();
    app.confirmAction = null;
    app.confirmCancelAction = null;
  }

  function confirmNo() {
    closeOverlay(els.overlayConfirm);
    const action = app.confirmCancelAction;
    app.confirmAction = null;
    app.confirmCancelAction = null;
    if (action) action();
  }

  // ---------------------------------------------------------------------------
  // Overlay helpers
  // ---------------------------------------------------------------------------
  function openOverlay(overlay, focusTarget) {
    if (!overlay) return;
    app.lastFocused = document.activeElement;
    overlay.hidden = false;
    setOverlayOpenState();
    if (focusTarget) window.setTimeout(() => focusTarget.focus({ preventScroll: true }), 30);
  }

  function closeOverlay(overlay) {
    if (!overlay) return;
    overlay.hidden = true;
    if (app.lastFocused && document.contains(app.lastFocused) && typeof app.lastFocused.focus === 'function') {
      try { app.lastFocused.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
    setOverlayOpenState();
  }

  function hideAllOverlays() {
    setHidden(els.overlayPause, true);
    setHidden(els.overlayConfirm, true);
    setHidden(els.overlayCamera, true);
    setOverlayOpenState();
  }

  function anyOverlayOpen() {
    return !els.overlayPause.hidden || !els.overlayConfirm.hidden || !els.overlayCamera.hidden;
  }

  function setOverlayOpenState() {
    stage.classList.toggle('has-overlay', anyOverlayOpen());
  }

  // ---------------------------------------------------------------------------
  // Camera mode
  // ---------------------------------------------------------------------------
  function openCameraOverlay(pendingStart) {
    camera.cancelRequested = false;
    app.cameraPendingStart = Boolean(pendingStart);
    els.cameraTitle.textContent = '摊开手，再握拳抓';
    els.cameraBody.textContent = '摄像头会跟踪你的掌心，张开手后握拳就能抓取。画面只在本地处理，不会上传、不会录制。';
    els.cameraStatus.textContent = '尚未开启摄像头';
    els.cameraStatus.className = 'camera-status';
    els.cameraEnable.disabled = false;
    els.cameraEnableLabel.textContent = '开启摄像头';
    openOverlay(els.overlayCamera, els.cameraEnable);
  }

  function closeCameraOverlay() {
    camera.cancelRequested = true;
    closeOverlay(els.overlayCamera);
    app.cameraPendingStart = false;
    if (!run.runId) showScreen('home');
  }

  async function enableCamera() {
    if (camera.starting) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraStatusError('当前浏览器不支持摄像头。请改用屏幕模式。');
      return;
    }
    camera.starting = true;
    els.cameraEnable.disabled = true;
    els.cameraEnableLabel.textContent = '正在开启…';
    els.cameraStatus.textContent = '正在请求摄像头权限…';
    els.cameraStatus.className = 'camera-status is-loading';
    audio.ensure();
    try {
      if (!camera.stream) {
        camera.stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }
        });
        els.camVideo.srcObject = camera.stream;
        camera.active = true;
        camera.trackEnded = false;
        camera.stream.getVideoTracks().forEach((track) => {
          track.addEventListener('ended', () => {
            camera.trackEnded = true;
            camera.active = false;
            camera.ready = false;
            stopCameraLoop();
            clearHandCursors();
            updateCameraBackground();
            if (run.phase === 'playing') pauseGame('camera');
            toast('摄像头连接中断');
          });
        });
      }
      await els.camVideo.play();
      if (els.camBackground) {
        els.camBackground.srcObject = camera.stream;
        const bgPlay = els.camBackground.play();
        if (bgPlay && typeof bgPlay.catch === 'function') bgPlay.catch(() => {});
      }
      els.cameraStatus.textContent = '正在加载手部识别…';
      await ensureHandLandmarker();
      if (camera.cancelRequested) {
        releaseCamera();
        return;
      }
      camera.ready = true;
      camera.noHandSince = 0;
      camera.handSeenAt = 0;
      startCameraLoop();
      setCameraPreviewVisible(true);
      updateCameraBackground();
      els.cameraStatus.textContent = '摄像头已就绪。摊开手掌，再握拳抓取。';
      els.cameraStatus.className = 'camera-status';
      els.cameraEnable.disabled = false;
      els.cameraEnableLabel.textContent = '开始游戏';
      audio.button();
      window.setTimeout(() => {
        if (!els.overlayCamera.hidden) {
          closeOverlay(els.overlayCamera);
          const shouldStart = app.cameraPendingStart;
          app.cameraPendingStart = false;
          if (shouldStart) beginRound();
        }
      }, 500);
    } catch (err) {
      console.warn('NieJuzi camera failed:', err);
      stopCameraStream();
      if (err && err.name === 'NotAllowedError') {
        cameraStatusError('未获得摄像头权限。请允许浏览器访问摄像头，或改用屏幕模式。');
      } else if (err && err.name === 'NotFoundError') {
        cameraStatusError('未检测到摄像头。连接摄像头后重试，或改用屏幕模式。');
      } else if (err && err.name === 'NotReadableError') {
        cameraStatusError('摄像头可能被其他程序占用。关闭占用后重试，或改用屏幕模式。');
      } else {
        cameraStatusError('手部识别组件未能加载。请检查网络后重试，或改用屏幕模式。');
      }
      audio.error();
    } finally {
      camera.starting = false;
      els.cameraEnable.disabled = false;
      if (camera.ready) els.cameraEnableLabel.textContent = '开始游戏';
      else els.cameraEnableLabel.textContent = '重试';
    }
  }

  function cameraStatusError(message) {
    els.cameraStatus.textContent = message;
    els.cameraStatus.className = 'camera-status is-error';
    els.cameraEnable.disabled = false;
    els.cameraEnableLabel.textContent = '重试';
  }

  async function ensureHandLandmarker() {
    if (camera.landmarker) return;
    const version = '0.10.14';
    if (!camera.visionModule) {
      const moduleUrl = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/+esm`;
      const wasmUrl = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/wasm`;
      camera.visionModule = await import(/* webpackIgnore: true */ moduleUrl);
      camera.fileset = await camera.visionModule.FilesetResolver.forVisionTasks(wasmUrl);
    }
    camera.landmarker = await createHandLandmarker(camera.forceCpu ? 'CPU' : 'GPU', camera.forceCpu);
  }

  async function createHandLandmarker(delegate, alreadyFellBack = false) {
    const modelUrl = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
    const options = {
      baseOptions: { modelAssetPath: modelUrl, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55
    };
    try {
      return await camera.visionModule.HandLandmarker.createFromOptions(camera.fileset, options);
    } catch (err) {
      if (delegate === 'GPU' && !alreadyFellBack) {
        camera.forceCpu = true;
        options.baseOptions.delegate = 'CPU';
        return camera.visionModule.HandLandmarker.createFromOptions(camera.fileset, options);
      }
      throw err;
    }
  }

  async function fallbackCameraToCpu() {
    if (camera.switchingToCpu || camera.cpuFallbackTried || !camera.visionModule) return;
    camera.switchingToCpu = true;
    camera.cpuFallbackTried = true;
    try {
      const previous = camera.landmarker;
      camera.landmarker = null;
      if (previous && typeof previous.close === 'function') {
        try { previous.close(); } catch (err) { /* ignore */ }
      }
      camera.forceCpu = true;
      camera.landmarker = await createHandLandmarker('CPU', true);
      console.info('NieJuzi hand tracking switched to CPU fallback.');
    } catch (err) {
      console.warn('NieJuzi CPU hand tracking failed:', err);
      toast('手部识别未能启动，请改用屏幕模式');
      if (run.phase === 'playing') pauseGame('camera');
    } finally {
      camera.switchingToCpu = false;
    }
  }

  function startCameraLoop() {
    if (!camera.landmarker || camera.loopId) return;
    const tick = () => {
      if (!camera.active || !camera.landmarker) {
        camera.loopId = 0;
        return;
      }
      if (camera.switchingToCpu) return;
      camera.loopId = requestAnimationFrame(tick);
      if (document.hidden) return;
      const video = els.camVideo;
      if (video.readyState < 2 || !video.videoWidth) return;
      if (video.currentTime === camera.lastVideoTime) return;
      camera.lastVideoTime = video.currentTime;
      try {
        const result = camera.landmarker.detectForVideo(video, performance.now());
        processHands(result ? result.landmarks : []);
      } catch (err) {
        if (!camera.forceCpu && !camera.switchingToCpu) {
          fallbackCameraToCpu();
        } else {
          console.warn('NieJuzi hand detection failed:', err);
        }
      }
    };
    camera.loopId = requestAnimationFrame(tick);
  }

  function stopCameraLoop() {
    if (camera.loopId) cancelAnimationFrame(camera.loopId);
    camera.loopId = 0;
  }

  function stopCameraStream() {
    stopCameraLoop();
    if (camera.stream) camera.stream.getTracks().forEach((track) => { try { track.stop(); } catch (err) { /* ignore */ } });
    camera.stream = null;
    camera.active = false;
    camera.ready = false;
    camera.handSeenAt = 0;
    if (els.camVideo) els.camVideo.srcObject = null;
    if (els.camBackground) els.camBackground.srcObject = null;
    setCameraPreviewVisible(false);
    updateCameraBackground();
    clearHandCursors();
  }

  function releaseCamera() {
    stopCameraStream();
    camera.hands.clear();
    if (camera.landmarker && typeof camera.landmarker.close === 'function') {
      try { camera.landmarker.close(); } catch (err) { /* ignore */ }
    }
    camera.landmarker = null;
  }

  function setCameraPreviewVisible(visible) {
    if (!els.camPreview) return;
    els.camPreview.hidden = !visible;
    els.camPreview.classList.toggle('is-preview-off', !settings.cameraPreview);
    updateCameraBackground();
  }

  function updateCameraBackground() {
    if (!els.camBgLayer) return;
    const inRound = app.screen === null && ['countdown', 'playing', 'paused', 'roundOver'].includes(run.phase);
    const show = Boolean(settings.cameraBackground && camera.active && inRound);
    els.camBgLayer.hidden = !show;
    if (!show || !els.camBackground) return;
    if (els.camBackground.srcObject !== camera.stream) els.camBackground.srcObject = camera.stream;
    const playing = els.camBackground.play();
    if (playing && typeof playing.catch === 'function') playing.catch(() => {});
  }

  function resetCameraGestures() {
    camera.hands.forEach((hand) => {
      hand.state = 'open';
      hand.closeFrames = 0;
      hand.openFrames = 0;
      hand.cooldownUntil = 0;
      hand.lastSeen = now();
      hand.hasTriggered = false;
    });
    camera.handSeenAt = now();
    camera.noHandSince = 0;
    camera.autoPauseArmedAt = now();
    updateHandCursorElements();
  }

  function handOpenness(marks) {
    const wrist = marks[0];
    const fingerSets = [
      { mcp: marks[5], pip: marks[6], tip: marks[8] },
      { mcp: marks[9], pip: marks[10], tip: marks[12] },
      { mcp: marks[13], pip: marks[14], tip: marks[16] },
      { mcp: marks[17], pip: marks[18], tip: marks[20] }
    ];
    let score = 0;
    for (const finger of fingerSets) {
      const mcpDist = Math.hypot(finger.mcp.x - wrist.x, finger.mcp.y - wrist.y);
      const tipDist = Math.hypot(finger.tip.x - wrist.x, finger.tip.y - wrist.y);
      const ratio = tipDist / Math.max(mcpDist, 0.035);
      const distanceOpen = clamp((ratio - 1.06) / 0.58, 0, 1);
      const ax = finger.pip.x - finger.mcp.x;
      const ay = finger.pip.y - finger.mcp.y;
      const bx = finger.tip.x - finger.pip.x;
      const by = finger.tip.y - finger.pip.y;
      const len = Math.hypot(ax, ay) * Math.hypot(bx, by);
      const bend = len > 0.00001 ? Math.acos(clamp((ax * bx + ay * by) / len, -1, 1)) : 1.2;
      const angleOpen = clamp((0.78 - bend) / 0.62, 0, 1);
      score += distanceOpen * 0.62 + angleOpen * 0.38;
    }
    return clamp(score / fingerSets.length, 0, 1);
  }

  function palmPoint(marks) {
    const indices = [0, 5, 9, 13, 17];
    let x = 0;
    let y = 0;
    for (const index of indices) {
      x += marks[index].x;
      y += marks[index].y;
    }
    return { x: x / indices.length, y: y / indices.length };
  }

  function processHands(landmarksList) {
    const nowMs = now();
    if (!landmarksList || landmarksList.length === 0) {
      if (!camera.noHandSince) camera.noHandSince = nowMs;
      if (camera.handSeenAt && nowMs - camera.handSeenAt > HAND_LOST_MS) hideHandCursors();
      if (run.phase === 'playing' && camera.noHandSince && nowMs - camera.noHandSince > AUTO_PAUSE_HAND_MS && nowMs - camera.autoPauseArmedAt > 1200) {
        pauseGame('hands');
      }
      return;
    }
    camera.noHandSince = 0;
    camera.handSeenAt = nowMs;
    const maxHands = Math.min(landmarksList.length, 2);
    for (let index = 0; index < maxHands; index += 1) {
      const marks = landmarksList[index];
      if (!marks || marks.length < 21) continue;
      const openness = handOpenness(marks);
      const palm = palmPoint(marks);
      const mapped = mapCameraPoint(palm.x, palm.y);
      let hand = camera.hands.get(index);
      if (!hand) {
        hand = {
          state: openness <= HAND_FIST_ENTER ? 'closed' : 'open',
          closeFrames: 0,
          openFrames: 0,
          cooldownUntil: 0,
          x: mapped.x,
          y: mapped.y,
          lastSeen: nowMs
        };
        camera.hands.set(index, hand);
      }
      hand.x = lerp(hand.x, mapped.x, 0.5);
      hand.y = lerp(hand.y, mapped.y, 0.5);
      hand.lastSeen = nowMs;
      hand.openness = openness;
      if (run.phase === 'playing' && !anyOverlayOpen() && app.screen === null) {
        if (openness <= HAND_FIST_ENTER) {
          hand.closeFrames += 1;
          hand.openFrames = 0;
          if (hand.closeFrames >= 2 && hand.state !== 'closed' && nowMs >= hand.cooldownUntil) {
            hand.state = 'closed';
            triggerCameraGrab(hand.x, hand.y);
          }
        } else if (openness >= HAND_OPEN_EXIT) {
          hand.openFrames += 1;
          hand.closeFrames = 0;
          if (hand.openFrames >= 2 && hand.state === 'closed') {
            hand.state = 'open';
            hand.cooldownUntil = nowMs + COOLDOWN_MS;
          }
        }
      } else {
        hand.closeFrames = 0;
        hand.openFrames = 0;
        if (openness >= HAND_OPEN_EXIT) hand.state = 'open';
      }
    }
    camera.hands.forEach((hand) => {
      if (nowMs - hand.lastSeen > HAND_LOST_MS) {
        hand.state = 'open';
      }
    });
    updateHandCursorElements();
  }

  function mapCameraPoint(x, y) {
    const u = 1 - x;
    const mappedX = clamp(0.5 + (u - 0.5) * 1.06, 0.04, 0.96) * W;
    const mappedY = clamp(0.5 + (y - 0.5) * 1.06, 0.04, 0.96) * H;
    return { x: mappedX, y: mappedY };
  }

  function ensureHandCursorElements() {
    if (camera.cursors.length) return;
    for (let i = 0; i < 2; i += 1) {
      const cursor = document.createElement('div');
      cursor.className = 'hand-cursor';
      const dot = document.createElement('span');
      cursor.append(dot);
      els.handsLayer.append(cursor);
      camera.cursors.push(cursor);
    }
  }

  function updateHandCursorElements() {
    ensureHandCursorElements();
    const nowMs = now();
    camera.cursors.forEach((cursor, index) => {
      const hand = camera.hands.get(index);
      const visible = ['countdown', 'playing'].includes(run.phase) && hand && nowMs - hand.lastSeen <= HAND_LOST_MS && !anyOverlayOpen();
      cursor.classList.toggle('is-visible', Boolean(visible));
      cursor.classList.toggle('is-grabbing', Boolean(hand && hand.state === 'closed'));
      cursor.classList.toggle('is-pinching', Boolean(hand && hand.state === 'closed'));
      if (visible) {
        cursor.style.left = `${(hand.x / W) * 100}%`;
        cursor.style.top = `${(hand.y / H) * 100}%`;
      }
    });
  }

  function hideHandCursors() {
    camera.cursors.forEach((cursor) => cursor.classList.remove('is-visible'));
  }

  function clearHandCursors() {
    camera.cursors.forEach((cursor) => {
      cursor.classList.remove('is-visible', 'is-pinching', 'is-grabbing');
    });
  }

  function triggerCameraGrab(x, y) {
    resolveGrab(x, y, 'camera');
  }

  // ---------------------------------------------------------------------------
  // Round flow
  // ---------------------------------------------------------------------------
  function updateGame(dt) {
    run.elapsed += dt;
    run._lastDt = dt;
    run.timeLeft = Math.max(0, ROUND_SECONDS - run.elapsed);
    updateTimerUi();
    if (run.timeLeft <= 0) {
      endRound('time');
      return;
    }
    if (run.combo > 0) {
      run.comboLeft -= dt;
      if (els.comboBadge && !els.comboBadge.hidden) {
        const cfg = currentConfig();
        const ratio = clamp(run.comboLeft / cfg.comboWindow, 0, 1);
        els.comboBadge.style.setProperty('--combo-left', String(ratio));
        els.comboBadge.classList.toggle('is-cooling', run.comboLeft <= 1.1);
      }
      if (run.comboLeft <= 0) {
        run.combo = 0;
        run.comboLeft = 0;
        updateComboUi();
      }
    }
    updateSpawns(dt);
    updateFruits(dt);
    updateEffects(dt);
    updateCameraAutoPause();
  }

  function updateTimerUi() {
    const seconds = Math.ceil(run.timeLeft);
    if (seconds !== run.lastTimerSecond) {
      run.lastTimerSecond = seconds;
      updateHud();
      if (seconds <= LAST_WARNING && seconds >= 1 && run.lastWarningShown !== seconds) {
        run.lastWarningShown = seconds;
        audio.warn(seconds);
      }
    }
  }

  function updateCameraAutoPause() {
    if (app.mode !== 'camera' || !camera.active) return;
    const t = now();
    if (!camera.noHandSince) return;
    if (t - camera.noHandSince > AUTO_PAUSE_HAND_MS && t - camera.autoPauseArmedAt > 1200) {
      pauseGame('hands');
    }
  }

  function currentConfig() {
    return difficultyConfig(app.difficulty);
  }

  function spawnWave(options = {}) {
    const cfg = currentConfig();
    const intro = Boolean(options.intro);
    const wanted = Number.isFinite(options.count) ? options.count : randInt(WAVE_COUNT_MIN, WAVE_COUNT_MAX);
    const count = clamp(Math.round(wanted), WAVE_COUNT_MIN, WAVE_COUNT_MAX);
    const durianChance = intro ? 0 : clamp(Number.isFinite(options.durianChance) ? options.durianChance : cfg.durianRatio / 100, 0, 1);
    // Every wave is independent: 3-5 fruits, each fruit's type rolled separately.
    for (let i = 0; i < count; i += 1) {
      const type = Math.random() < durianChance ? 'durian' : 'orange';
      spawnFruit(type, { intro });
    }
    return count;
  }

  function updateSpawns(dt) {
    const cfg = currentConfig();
    if (run.elapsed < INTRO_SECONDS) {
      // The first ten seconds remain the safe, slow orange-only warm-up, but
      // its waves, counts and positions are now random instead of scheduled.
      run.waveTimer -= dt;
      if (run.waveTimer <= 0) {
        spawnWave({ intro: true, count: randInt(WAVE_COUNT_MIN, WAVE_COUNT_MAX) });
        run.waveTimer = rand(INTRO_WAVE_MIN, INTRO_WAVE_MAX);
      }
      return;
    }
    if (!run.introDone) {
      run.introDone = true;
      run.waveTimer = rand(0.05, 0.35);
      toast('热身结束 · 水果随机成波出现', 1700);
      audio.warn(10);
    }
    run.waveTimer -= dt;
    if (run.waveTimer <= 0) {
      spawnWave({ intro: false, count: randInt(WAVE_COUNT_MIN, WAVE_COUNT_MAX), durianChance: cfg.durianRatio / 100 });
      run.waveTimer = rand(cfg.waveMin, cfg.waveMax);
    }
  }

  function currentSpeedMultiplier() {
    const cfg = currentConfig();
    if (run.elapsed < INTRO_SECONDS) return INTRO_SPEED;
    const progress = clamp((run.elapsed - INTRO_SECONDS) / Math.max(1, ROUND_SECONDS - INTRO_SECONDS), 0, 1);
    const base = lerp(cfg.speedStart, cfg.speedEnd, progress);
    const comboBoost = clamp(run.combo * cfg.comboBoost, 0, cfg.comboMax);
    return base * (1 + comboBoost);
  }

  function spanSafeX() {
    return { min: 176, max: 904 };
  }

  function spawnFruit(type, options = {}) {
    const intro = Boolean(options.intro);
    const S = currentSpeedMultiplier();
    const { min, max } = spanSafeX();
    const startX = rand(min, max);
    let dir = Math.random() < 0.5 ? -1 : 1;
    const driftAmount = intro ? rand(90, 240) : rand(130, type === 'durian' ? 300 : 380);
    let drift = driftAmount * dir;
    let endX = clamp(startX + drift, min, max);
    if (Math.abs(endX - startX) < (intro ? 80 : 130)) {
      endX = clamp(startX - drift, min, max);
      if (Math.abs(endX - startX) < (intro ? 80 : 130)) {
        endX = startX < 540 ? startX + (intro ? 110 : 170) : startX - (intro ? 110 : 170);
      }
    }
    const isDurian = type === 'durian';
    const T0 = intro ? rand(1.85, 2.05) : (isDurian ? rand(1.75, 2.0) : rand(1.6, 1.85));
    const T = clamp(T0 / S, 1.08, intro ? 2.6 : (isDurian ? 2.5 : 2.2));
    const h = intro ? rand(780, 980) : (isDurian ? rand(930, 1150) : rand(860, 1100));
    const fruit = {
      id: ++fruitSeq.value,
      type: isDurian ? 'durian' : 'orange',
      startX,
      endX,
      startY: 1720,
      x: startX,
      y: 1720,
      h,
      T,
      age: 0,
      r: isDurian ? 108 : 96,
      hitScale: isDurian ? 0.92 : 1.12,
      wobble: rand(0, Math.PI * 2),
      active: true,
      hittable: false,
      opacity: 1,
      intro
    };
    run.fruits.push(fruit);
    return true;
  }

  function updateFruits(dt) {
    const alive = [];
    for (const fruit of run.fruits) {
      fruit.age += dt;
      const t = clamp(fruit.age / fruit.T, 0, 1.25);
      const p = Math.min(t, 1);
      fruit.x = lerp(fruit.startX, fruit.endX, p);
      fruit.y = fruit.startY - 4 * fruit.h * p * (1 - p);
      if (fruit.age <= fruit.T) {
        fruit.hittable = true;
        fruit.opacity = 1;
      } else {
        fruit.hittable = false;
        fruit.opacity = Math.max(0, 1 - (fruit.age - fruit.T) / 0.15);
      }
      if (fruit.age <= fruit.T + 0.16) alive.push(fruit);
    }
    run.fruits = alive;
  }

  function updateEffects(dt) {
    for (const particle of run.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += particle.gravity * dt;
      particle.rot += particle.vr * dt;
    }
    run.particles = run.particles.filter((p) => p.age < p.life);
    for (const burst of run.bursts) burst.age += dt;
    run.bursts = run.bursts.filter((b) => b.age < b.life);
    for (const ring of run.rings) ring.age += dt;
    run.rings = run.rings.filter((r) => r.age < r.life);
    for (const splat of run.splats) splat.age += dt;
    run.splats = run.splats.filter((s) => s.age < s.life);
    for (const splash of run.splashes) splash.age += dt;
    run.splashes = run.splashes.filter((s) => s.age < s.life);
    if (run.particles.length > 140) run.particles.splice(0, run.particles.length - 140);
    for (const floater of run.floaters) {
      floater.age += dt;
      floater.y -= 58 * dt;
    }
    run.floaters = run.floaters.filter((f) => f.age < f.life);
  }

  function resolveGrab(x, y, source = 'screen') {
    if (run.phase !== 'playing' || anyOverlayOpen() || app.screen !== null) return;
    const cfg = currentConfig();
    if (source === 'screen') {
      addPointerPinch(x, y);
    }
    audio.press();
    const intro = run.elapsed < INTRO_SECONDS;
    const cameraScale = cfg.cameraAssist * (intro ? 1.22 : 1);
    const candidates = run.fruits.filter((fruit) => {
      if (!fruit.hittable) return false;
      let radius;
      if (source === 'camera') {
        radius = fruit.type === 'durian'
          ? fruit.r * Math.min(1.35, cameraScale * 0.78)
          : fruit.r * cameraScale;
      } else {
        radius = fruit.r * (fruit.type === 'durian' ? 0.98 : 1.18);
      }
      fruit._grabRadius = radius;
      return Math.hypot(fruit.x - x, fruit.y - y) <= radius;
    });
    if (candidates.length === 0) {
      addEmptyRipple(x, y);
      audio.empty();
      if (source === 'screen') addPointerShake();
      return;
    }
    const groups = groupCandidates(candidates);
    let gained = 0;
    let failure = false;
    const scored = [];
    for (const group of groups) {
      if (group.some((fruit) => fruit.type === 'durian')) {
        failure = true;
        continue;
      }
      for (const fruit of group) {
        if (fruit.type !== 'orange') continue;
        fruit.hittable = false;
        gained += 1;
        scored.push(fruit);
        addOrangeSplash(fruit.x, fruit.y);
      }
    }
    if (gained > 0) {
      run.score += gained;
      run.combo += gained;
      run.comboLeft = cfg.comboWindow;
      run.maxCombo = Math.max(run.maxCombo, run.combo);
      updateHud();
      updateComboUi(true);
      bumpScoreHud();
      addFloater(x, y - 38, `+${gained}`, gained > 1 ? 132 : 104);
      if (!failure) audio.hit(gained);
    }
    if (scored.length) {
      const ids = new Set(scored.map((fruit) => fruit.id));
      run.fruits = run.fruits.filter((fruit) => !ids.has(fruit.id));
    }
    if (failure) {
      const durian = candidates.find((fruit) => fruit.type === 'durian');
      const actualPenalty = Math.min(run.score, cfg.penalty);
      if (actualPenalty > 0) {
        run.score -= actualPenalty;
        updateHud();
      }
      run.penaltyTaken = actualPenalty;
      run.combo = 0;
      run.comboLeft = 0;
      updateComboUi();
      if (durian) {
        addDurianImpact(durian.x, durian.y);
        if (actualPenalty > 0) addFloater(durian.x, durian.y - 80, `-${actualPenalty}`, 116, '#8d2e27');
      }
      endRound('durian');
    }
  }

  function groupCandidates(candidates) {
    const parent = candidates.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const union = (a, b) => { const ra = find(a); const rb = find(b); if (ra !== rb) parent[rb] = ra; };
    for (let i = 0; i < candidates.length; i += 1) {
      for (let j = i + 1; j < candidates.length; j += 1) {
        const a = candidates[i];
        const b = candidates[j];
        const ra = a._grabRadius || a.r * a.hitScale;
        const rb = b._grabRadius || b.r * b.hitScale;
        if (Math.hypot(a.x - b.x, a.y - b.y) <= ra + rb) union(i, j);
      }
    }
    const groups = new Map();
    candidates.forEach((candidate, i) => {
      const root = find(i);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(candidate);
    });
    return Array.from(groups.values());
  }

  function addSplat(x, y, options = {}) {
    const count = options.count || 7;
    const radius = options.radius || 90;
    const colors = options.colors || ['#e2873d', '#f4b266', '#b95b25'];
    const blobs = [];
    for (let i = 0; i < count; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const distance = rand(radius * 0.08, radius * 0.92);
      blobs.push({
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance * rand(0.55, 1.15),
        r: rand(radius * 0.06, radius * 0.3),
        color: colors[randInt(0, colors.length - 1)]
      });
    }
    run.splats.push({
      x,
      y,
      blobs,
      age: 0,
      life: options.life || 0.82,
      front: Boolean(options.front),
      alpha: options.alpha || 0.8
    });
    if (run.splats.length > 24) run.splats.splice(0, run.splats.length - 24);
  }

  function addOrangeSplash(x, y) {
    const reduced = settings.reduceMotion;
    const juiceCount = reduced ? 7 : 36;
    const colors = ['#e2671c', '#f08a22', '#ffb52e', '#d94a1e', '#c96f2d', '#ffd27a', '#f7d8b6'];
    for (let i = 0; i < juiceCount; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(180, reduced ? 390 : 820);
      const size = rand(7, 25);
      run.particles.push({
        x: x + rand(-22, 22),
        y: y + rand(-18, 18),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(20, 190),
        gravity: 1080,
        size,
        w: size * rand(0.75, 2.4),
        h: size,
        color: colors[randInt(0, colors.length - 1)],
        age: 0,
        life: rand(0.34, 0.92),
        rot: angle,
        vr: rand(-8, 8)
      });
    }
    const chunks = reduced ? 2 : 7;
    for (let i = 0; i < chunks; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const size = rand(16, 34);
      run.particles.push({
        x: x + rand(-16, 16), y: y + rand(-12, 12),
        vx: Math.cos(angle) * rand(130, 380), vy: Math.sin(angle) * rand(120, 330) - 120,
        gravity: 1050, size, w: size * rand(0.8, 1.6), h: size * rand(0.45, 1.15),
        color: ['#b95b25', '#c96f2d', '#7c895d'][randInt(0, 2)],
        age: 0, life: rand(0.48, 0.9), rot: rand(0, Math.PI * 2), vr: rand(-10, 10)
      });
    }
    for (let i = 0; i < (reduced ? 2 : 7); i += 1) {
      const angle = rand(0, Math.PI * 2);
      run.particles.push({
        x: x + rand(-6, 6), y: y + rand(-6, 6),
        vx: Math.cos(angle) * rand(50, 230), vy: Math.sin(angle) * rand(50, 230) - 80,
        gravity: 520, size: rand(3, 8), w: rand(3, 8), h: rand(3, 8),
        color: '#f7d8b6', age: 0, life: rand(0.22, 0.55), rot: rand(0, 6), vr: rand(-4, 4)
      });
    }
    for (let i = 0; i < (reduced ? 2 : 7); i += 1) {
      const angle = rand(0, Math.PI * 2);
      const size = rand(24, 46);
      run.particles.push({
        x: x + rand(-12, 12), y: y + rand(-12, 12),
        vx: Math.cos(angle) * rand(240, 680), vy: Math.sin(angle) * rand(210, 620) - 150,
        gravity: 1050, size, w: size * rand(1.05, 2.7), h: size * rand(0.7, 1.35),
        color: ['#e2671c', '#f08a22', '#d94a1e', '#ffb52e'][randInt(0, 3)],
        age: 0, life: rand(0.55, 0.98), rot: angle, vr: rand(-7, 7)
      });
    }
    for (let i = 0; i < (reduced ? 2 : 6); i += 1) {
      const angle = rand(0, Math.PI * 2);
      run.particles.push({
        x: x + rand(-8, 8), y: y + rand(-8, 8),
        vx: Math.cos(angle) * rand(530, 940), vy: Math.sin(angle) * rand(470, 900) - 90,
        gravity: 700, size: 6, w: rand(46, 130), h: rand(4, 9),
        color: ['#f08a22', '#ffd27a', '#e2671c'][randInt(0, 2)],
        age: 0, life: rand(0.24, 0.5), rot: angle, vr: 0
      });
    }
    run.splashes.push({ x, y, age: 0, life: reduced ? 0.22 : 0.36, size: reduced ? 300 : 720, rot: rand(-0.22, 0.22) });
    if (run.splashes.length > 8) run.splashes.splice(0, run.splashes.length - 8);
    run.rings.push({ x, y, age: 0, life: 0.5, startR: 22, endR: 190, color: 'rgba(255, 220, 172, 0.78)', width: 7 });
    run.rings.push({ x, y, age: 0.035, life: 0.44, startR: 16, endR: 260, color: 'rgba(185, 91, 37, 0.48)', width: 3 });
    run.bursts.push({ x, y, age: 0, life: 0.46, size: reduced ? 250 : 470, rotation: rand(-0.18, 0.18) });
    addSplat(x, y, { count: reduced ? 3 : 11, radius: reduced ? 56 : 132, colors, life: 0.95, alpha: 0.95 });
    document.documentElement.style.setProperty('--fx-x', `${(x / W) * 100}%`);
    document.documentElement.style.setProperty('--fx-y', `${(y / H) * 100}%`);
    els.flash.classList.add('is-hit');
    clearTimeout(run.flashTimeout);
    run.flashTimeout = setTimeout(() => els.flash.classList.remove('is-hit'), 110);
    if (!reduced) {
      stage.classList.remove('is-jolted');
      void stage.offsetWidth;
      stage.classList.add('is-jolted');
      clearTimeout(run.joltTimeout);
      run.joltTimeout = setTimeout(() => stage.classList.remove('is-jolted'), 160);
    }
    haptic([10, 18]);
  }

  function addDurianImpact(x, y) {
    const reduced = settings.reduceMotion;
    const bloodColors = ['#7e2424', '#9b2f2c', '#b23a2c', '#c24b36', '#642122'];
    for (let i = 0; i < (reduced ? 10 : 48); i += 1) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(160, reduced ? 420 : 880);
      const size = rand(8, reduced ? 20 : 34);
      run.particles.push({
        x: x + rand(-50, 50), y: y + rand(-35, 35),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - rand(40, 210),
        gravity: reduced ? 700 : 1060, size, w: size * rand(.75, 2.6), h: size,
        color: bloodColors[randInt(0, bloodColors.length - 1)],
        age: 0, life: rand(0.45, reduced ? 1.0 : 1.55),
        rot: angle, vr: rand(-9, 9)
      });
    }
    addSplat(x, y, { count: reduced ? 7 : 24, radius: 260, colors: bloodColors, life: 2.2, alpha: 0.82, front: true });
    addSplat(W * 0.19, H * 0.26, { count: 9, radius: 165, colors: bloodColors, life: 2.5, alpha: 0.5, front: true });
    addSplat(W * 0.83, H * 0.7, { count: 8, radius: 190, colors: bloodColors, life: 2.5, alpha: 0.48, front: true });
    run.rings.push({ x, y, age: 0, life: 0.9, startR: 40, endR: 480, color: 'rgba(185, 58, 45, 0.74)', width: 12 });
    run.rings.push({ x, y, age: 0.06, life: 0.8, startR: 20, endR: 320, color: 'rgba(58, 52, 46, 0.25)', width: 4 });
    showStageSplatter();
    els.flash.classList.add('is-danger');
    stage.classList.remove('is-shaking');
    void stage.offsetWidth;
    stage.classList.add('is-shaking');
    clearTimeout(run.shakeTimeout);
    run.shakeTimeout = setTimeout(() => {
      stage.classList.remove('is-shaking');
      els.flash.classList.remove('is-danger');
    }, reduced ? 180 : 760);
    haptic([35, 30, 80, 35, 150]);
  }

  function showStageSplatter() {
    if (!els.stageSplatter) return;
    els.stageSplatter.hidden = false;
    els.stageSplatter.classList.remove('is-active');
    void els.stageSplatter.offsetWidth;
    els.stageSplatter.classList.add('is-active');
  }

  function hideStageSplatter() {
    if (!els.stageSplatter) return;
    els.stageSplatter.hidden = true;
    els.stageSplatter.classList.remove('is-active');
  }

  function addEmptyRipple(x, y) {
    run.rings.push({ x, y, age: 0, life: 0.34, startR: 18, endR: 92, color: 'rgba(185, 91, 37, 0.3)', width: 3 });
    if (settings.reduceMotion) return;
    for (let i = 0; i < 3; i += 1) {
      run.particles.push({ x, y, vx: rand(-50, 50), vy: rand(-90, -30), gravity: 260, size: rand(4, 8), color: 'rgba(185, 91, 37, .35)', age: 0, life: rand(.2, .35), rot: 0, vr: 0 });
    }
  }

  function addFloater(x, y, text, size = 60, color = '#a94920') {
    run.floaters.push({ x, y, text, size, color, age: 0, life: 0.9, rotation: rand(-0.04, 0.04) });
  }

  function endRound(reason) {
    if (run.phase !== 'playing') return;
    run.phase = 'roundOver';
    run.endReason = reason === 'durian' ? 'durian' : 'time';
    run.timeLeft = Math.max(0, ROUND_SECONDS - run.elapsed);
    run.endingLeft = reason === 'durian' ? 1.45 : 0.62;
    setStagePlayingClass(false);
    hidePointer();
    hideHandCursors();
    setHidden(els.playStatus, true);
    updateHud(true);
    audio.stopMusic();
    audio.stopOrangeBurst();
    if (reason === 'durian') {
      audio.failure();
      if (!settings.reduceMotion) stage.classList.add('is-shaking');
    } else {
      audio.victory();
    }
    updateBrowserTitle('捏橘子 · 本局结束');
  }

  function finishRound() {
    run.phase = 'result';
    app.screen = 'result';
    setHudVisible(false);
    hideCountdown();
    stage.classList.remove('is-shaking', 'is-jolted');
    els.flash.classList.remove('is-danger', 'is-hit');
    hideStageSplatter();
    app.screen = 'result';
    updateCameraBackground();
    createResultRecord();
    saveResultIfNeeded();
    hideAllScreens();
    const target = screens.find((s) => s.dataset.screen === 'result');
    if (target) target.hidden = false;
    fillResultScreen({ playSound: true });
    setOverlayOpenState();
    renderAllBoards();
    updateBrowserTitle('捏橘子 · 本局结算');
  }

  function createResultRecord() {
    if (run.record) return run.record;
    run.record = {
      runId: run.runId,
      nickname: player.nickname,
      score: run.score,
      reason: run.endReason === 'durian' ? 'durian' : 'time',
      mode: app.mode,
      difficulty: app.difficulty,
      endedAt: new Date().toISOString()
    };
    return run.record;
  }

  function saveResultIfNeeded() {
    if (app.resultSaved) return true;
    const record = createResultRecord();
    const previousBest = store.best ? store.best.score : null;
    const saved = saveRecord(record);
    app.resultSaved = saved;
    app.lastResultRecord = record;
    run.recordSaved = saved;
    run.newRecord = saved && (previousBest === null || record.score > previousBest);
    renderResultSaveState();
    return saved;
  }

  function renderResultSaveState() {
    const errorBox = $('#result-save-error');
    if (!errorBox) return;
    errorBox.hidden = app.resultSaved;
  }

  function retrySave() {
    if (!run.record) return;
    const previousBest = store.best ? store.best.score : null;
    const saved = saveRecord(run.record);
    app.resultSaved = saved;
    run.recordSaved = saved;
    run.newRecord = saved && (previousBest === null || run.record.score > previousBest);
    renderResultSaveState();
    if (saved) {
      fillResultScreen({ playSound: true });
      renderAllBoards();
      toast('成绩已保存');
      audio.button();
    } else {
      toast('仍然无法保存，请检查浏览器存储权限');
      audio.error();
    }
  }

  function fillResultScreen(options = {}) {
    if (!run.record) return;
    const record = run.record;
    const fail = record.reason === 'durian';
    const stamp = $('#result-stamp');
    stamp.textContent = fail ? 'GAME OVER' : 'TIME UP';
    stamp.classList.toggle('is-fail', fail);
    const cfg = difficultyConfig(record.difficulty || app.difficulty);
    $('#result-headline').textContent = fail ? '抓到榴莲了！' : '时间到！';
    if (fail) {
      $('#result-desc').textContent = run.penaltyTaken > 0
        ? `榴莲爆炸，本局结束。难度惩罚 −${run.penaltyTaken} 分。`
        : '榴莲爆炸，本局结束。';
    } else {
      $('#result-desc').textContent = '你坚持完了 60 秒。';
    }
    $('#result-mode').textContent = `${cfg.name} · ${record.mode === 'camera' ? '摄像头模式' : '屏幕模式'}`;
    $('#result-reason-label').textContent = fail
      ? (run.penaltyTaken > 0 ? `榴莲 · −${run.penaltyTaken}` : '榴莲结束')
      : '60 秒完成';
    if (els.resultCombo) els.resultCombo.textContent = `最高连击 ×${run.maxCombo}`;
    $('#result-art-burst').hidden = fail;
    $('#result-art-durian').hidden = !fail;
    const bestScore = store.best ? store.best.score : (run.previousBest === null ? null : run.previousBest);
    $('#result-best').textContent = bestScore === null ? '暂无' : String(bestScore);
    $('#result-best').classList.toggle('is-empty', bestScore === null);
    if (els.resultBlood) els.resultBlood.hidden = !fail;
    if (els.resultPlayer) els.resultPlayer.textContent = record.nickname;
    if (els.resultRank) {
      if (!app.resultSaved) {
        els.resultRank.textContent = '成绩待保存';
      } else {
        const rankIndex = store.records.findIndex((item) => item.runId === record.runId);
        els.resultRank.textContent = rankIndex >= 0 ? `本机第 ${rankIndex + 1} 名` : '未进本机前 20';
      }
    }
    const isNew = app.resultSaved && run.newRecord;
    const tag = $('#result-new-record');
    tag.hidden = !isNew;
    if (isNew) {
      // Restart the label animation after each result.
      tag.style.animation = 'none';
      void tag.offsetWidth;
      tag.style.animation = '';
    }
    animateResultScore(record.score);
    renderResultSaveState();
    if (options.playSound && !fail && isNew && !settings.reduceMotion) {
      spawnConfetti();
    }
  }

  function animateResultScore(finalScore) {
    const el = $('#result-score');
    if (!el) return;
    if (settings.reduceMotion) {
      el.textContent = String(finalScore);
      return;
    }
    const start = now();
    const duration = 700;
    const from = 0;
    const tick = () => {
      const t = clamp((now() - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(lerp(from, finalScore, eased)));
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = String(finalScore);
    };
    requestAnimationFrame(tick);
  }

  function spawnConfetti() {
    clearConfetti();
    const colors = ['#e2873d', '#f4b266', '#f7d8b6', '#7c895d', '#b95b25'];
    const count = 24;
    for (let i = 0; i < count; i += 1) {
      const piece = document.createElement('i');
      piece.style.left = `${rand(4, 96)}%`;
      piece.style.setProperty('--bit-color', colors[i % colors.length]);
      piece.style.setProperty('--fall-duration', `${rand(2.1, 3.2)}s`);
      piece.style.setProperty('--fall-delay', `${rand(0, .5)}s`);
      piece.style.setProperty('--fall-drift', `${rand(-40, 40)}px`);
      piece.style.setProperty('--fall-rotate', `${rand(180, 620)}deg`);
      if (i % 3 === 0) {
        piece.style.width = '5px';
        piece.style.height = '5px';
      }
      els.confetti.append(piece);
    }
    window.setTimeout(clearConfetti, 3800);
  }

  function clearConfetti() {
    if (els.confetti) els.confetti.replaceChildren();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  function stagePointFromEvent(event) {
    const rect = stage.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1) * W,
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1) * H
    };
  }

  function isUiTarget(target) {
    return Boolean(target && target.closest && target.closest('.hud, button, input, a, .screen, .overlay, .modal-card'));
  }

  function updatePointerPosition(point) {
    if (!els.pointer) return;
    els.pointer.style.left = `${(point.x / W) * 100}%`;
    els.pointer.style.top = `${(point.y / H) * 100}%`;
  }

  function showPointer(point) {
    if (!els.pointer) return;
    updatePointerPosition(point);
    els.pointer.classList.add('is-visible');
  }

  function hidePointer() {
    if (els.pointer) els.pointer.classList.remove('is-visible', 'is-pinching');
  }

  function resetCursors() {
    input.activePointerId = null;
    run.pointerDown = false;
    hidePointer();
    clearHandCursors();
    camera.hands.forEach((hand) => {
      hand.state = 'open';
      hand.closeFrames = 0;
      hand.openFrames = 0;
      hand.cooldownUntil = 0;
      hand.hasTriggered = false;
    });
  }

  function addPointerShake() {
    if (!els.pointer) return;
    els.pointer.classList.remove('is-pinching');
    void els.pointer.offsetWidth;
    els.pointer.classList.add('is-pinching');
    window.setTimeout(() => els.pointer.classList.remove('is-pinching'), 100);
  }

  function addPointerPinch(x, y) {
    if (!els.pointer) return;
    updatePointerPosition({ x, y });
    els.pointer.classList.add('is-visible', 'is-pinching');
    window.setTimeout(() => els.pointer.classList.remove('is-pinching'), 150);
  }

  function handlePointerMove(event) {
    if (app.screen !== null || run.phase !== 'playing') return;
    if (event.pointerType === 'touch') return;
    if (isUiTarget(event.target)) {
      hidePointer();
      return;
    }
    showPointer(stagePointFromEvent(event));
  }

  function handlePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (run.phase !== 'playing' || app.screen !== null) return;
    if (isUiTarget(event.target)) return;
    if (input.activePointerId !== null) return;
    const point = stagePointFromEvent(event);
    input.activePointerId = event.pointerId;
    run.pointerDown = true;
    showPointer(point);
    els.pointer.classList.add('is-pinching');
    audio.ensure();
    resolveGrab(point.x, point.y, 'screen');
    try { stage.setPointerCapture(event.pointerId); } catch (err) { /* Safari */ }
    event.preventDefault();
  }

  function handlePointerUp(event) {
    if (input.activePointerId !== null && event.pointerId !== input.activePointerId) return;
    input.activePointerId = null;
    run.pointerDown = false;
    els.pointer.classList.remove('is-pinching');
    if (event.pointerType === 'touch') {
      clearTimeout(input.pointerHideTimer);
      input.pointerHideTimer = window.setTimeout(() => hidePointer(), 450);
    }
  }

  function handlePointerCancel() {
    input.activePointerId = null;
    run.pointerDown = false;
    els.pointer.classList.remove('is-pinching');
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  let lastFrame = now();
  function loop(frameNow) {
    const dt = Math.min(0.05, Math.max(0, (frameNow - lastFrame) / 1000));
    lastFrame = frameNow;
    if (run.phase === 'countdown') {
      if (run.countdownKind === 'start' || run.countdownKind === 'resume') {
        if (run.countdownKind === 'resume') {
          // Resuming uses the same visual countdown, but does not advance gameplay.
          run.countdownLeft -= dt;
          if (run.countdownLeft <= 0) {
            run.phase = 'playing';
            hideCountdown();
            setStagePlayingClass(true);
            updateHud(true);
            resetCameraGestures();
            camera.autoPauseArmedAt = now();
            audio.startMusic();
            audio.go();
          } else {
            const num = Math.ceil(run.countdownLeft);
            if (num !== run.countdownShown && num >= 1) {
              run.countdownShown = num;
              setCountdownNumber(num);
              audio.countdown(num);
            }
          }
        } else {
          updateCountdown(dt);
        }
      }
    } else if (run.phase === 'playing') {
      updateGame(dt);
    } else if (run.phase === 'roundOver') {
      updateEffects(dt);
      run.endingLeft -= dt;
      if (run.endingLeft <= 0) finishRound();
    }
    if (app.mode === 'camera' && run.phase === 'playing') updateHandCursorElements();
    render();
    requestAnimationFrame(loop);
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    if (!['countdown', 'playing', 'paused', 'roundOver'].includes(run.phase)) return;
    drawGameBackgroundDetails();
    drawSplats(false);
    drawShadows();
    const oranges = run.fruits.filter((fruit) => fruit.type === 'orange');
    const durians = run.fruits.filter((fruit) => fruit.type === 'durian');
    for (const fruit of oranges) drawOrange(fruit);
    for (const fruit of durians) drawDurian(fruit);
    drawSplats(true);
    drawSplashes();
    drawBursts();
    drawRings();
    drawParticles();
    drawFloaters();
  }

  function drawGameBackgroundDetails() {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = 'rgba(185, 91, 37, 0.15)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const y = 1630 + i * 54;
      ctx.beginPath();
      ctx.ellipse(W / 2, y, 260 + i * 76, 22 + i * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawShadows() {
    ctx.save();
    for (const fruit of run.fruits) {
      if (fruit.type === 'orange') {
        const height = clamp(fruit.y, 500, 1720);
        const near = 1 - (1710 - height) / 1220;
        const alpha = clamp(0.035 + near * 0.075, 0.02, 0.13);
        const width = 210 * (0.55 + near * 0.45);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#4c433b';
        ctx.beginPath();
        ctx.ellipse(fruit.x, 1730, width / 2, 24, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const alpha = 0.055;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#4c433b';
        ctx.beginPath();
        ctx.ellipse(clamp(fruit.x, 100, W - 100), 1705, 76, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawOrange(fruit) {
    const bob = Math.sin(fruit.age * 6 + fruit.wobble) * 2.5;
    ctx.save();
    ctx.globalAlpha = fruit.opacity;
    if (sprites.orange) {
      const size = 220;
      ctx.drawImage(sprites.orange, fruit.x - size / 2, fruit.y - size / 2 + bob, size, size);
    } else {
      ctx.fillStyle = '#e2873d';
      ctx.beginPath();
      ctx.arc(fruit.x, fruit.y, 95, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDurian(fruit) {
    const jitterX = Math.sin(fruit.age * 19 + fruit.wobble) * 2;
    const jitterY = Math.cos(fruit.age * 17 + fruit.wobble) * 1.8;
    ctx.save();
    ctx.globalAlpha = fruit.opacity;
    if (sprites.durian) {
      const width = 236;
      const height = width * (sprites.durian.naturalHeight / sprites.durian.naturalWidth || 1);
      ctx.drawImage(sprites.durian, fruit.x - width / 2 + jitterX, fruit.y - height / 2 + jitterY, width, height);
    } else {
      ctx.fillStyle = '#6e7748';
      ctx.beginPath();
      ctx.arc(fruit.x, fruit.y, 110, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSplats(front) {
    for (const splat of run.splats) {
      if (splat.front !== front) continue;
      const t = clamp(splat.age / splat.life, 0, 1);
      const alpha = (1 - t) * (splat.alpha || 0.8);
      ctx.save();
      ctx.globalAlpha = alpha;
      for (const blob of splat.blobs) {
        ctx.fillStyle = blob.color;
        ctx.beginPath();
        ctx.arc(splat.x + blob.dx, splat.y + blob.dy, blob.r * (0.9 + t * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSplashes() {
    if (!sprites.splashOrange) return;
    for (const splash of run.splashes) {
      const t = clamp(splash.age / splash.life, 0, 1);
      const scale = lerp(0.58, 1.28, 1 - Math.pow(1 - t, 2));
      const alpha = Math.max(0, 1 - t) * 0.9;
      const size = splash.size * scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(splash.x, splash.y);
      ctx.rotate(splash.rot);
      ctx.drawImage(sprites.splashOrange, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }

  function drawBursts() {
    if (!sprites.burst) return;
    for (const burst of run.bursts) {
      const t = clamp(burst.age / burst.life, 0, 1);
      const scale = lerp(0.62, 1.42, 1 - Math.pow(1 - t, 3));
      const alpha = Math.max(0, 1 - t * 0.9);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(burst.x, burst.y);
      ctx.rotate(burst.rotation || 0);
      const size = burst.size * scale;
      ctx.drawImage(sprites.burst, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }

  function drawRings() {
    for (const ring of run.rings) {
      const t = clamp(ring.age / ring.life, 0, 1);
      const eased = 1 - Math.pow(1 - t, 2);
      const radius = lerp(ring.startR, ring.endR, eased);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const particle of run.particles) {
      const t = particle.age / particle.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rot);
      ctx.fillStyle = particle.color;
      const pw = particle.w || particle.size;
      const ph = particle.h || particle.size;
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx.restore();
    }
  }

  function drawFloaters() {
    for (const floater of run.floaters) {
      const t = floater.age / floater.life;
      const alpha = t < 0.72 ? 1 : (1 - t) / 0.28;
      const pop = 1 + Math.max(0, 1 - t * 5) * 0.32;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(floater.x, floater.y);
      ctx.rotate(floater.rotation || 0);
      ctx.scale(pop, pop);
      ctx.font = `400 ${floater.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(255, 249, 239, 0.94)';
      ctx.strokeText(floater.text, 0, 0);
      ctx.fillStyle = floater.color || '#a94920';
      ctx.fillText(floater.text, 0, 0);
      ctx.restore();
    }
  }

  function clearArena() {
    run.fruits = [];
    run.particles = [];
    run.floaters = [];
    run.bursts = [];
    run.rings = [];
    run.splats = [];
    run.splashes = [];
    hideStageSplatter();
    ctx.clearRect(0, 0, W, H);
    hidePointer();
    hideHandCursors();
    setHidden(els.playStatus, true);
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------
  function bindEvents() {
    $$('.mode-card').forEach((card) => {
      card.addEventListener('click', () => selectMode(card.dataset.mode));
    });
    $('#btn-start').addEventListener('click', startRequested);
    $('#btn-tutorial-start').addEventListener('click', tutorialPrimary);
    $('#btn-tutorial-skip').addEventListener('click', tutorialSkip);
    $('#btn-again').addEventListener('click', () => { audio.button(); startRequested(); });

    $('#btn-sound').addEventListener('click', toggleMuted);
    $('#btn-pause').addEventListener('click', () => { audio.button(); pauseGame('manual'); });
    $('#btn-restart').addEventListener('click', () => { audio.button(); openRestartConfirm(false); });
    $('#btn-resume').addEventListener('click', () => { audio.button(); resumeGame(); });
    $('#btn-pause-restart').addEventListener('click', () => { audio.button(); openRestartConfirm(true); });
    $('#btn-exit').addEventListener('click', () => { audio.button(); openExitConfirm(); });
    $('#btn-confirm-cancel').addEventListener('click', () => { audio.button(); confirmNo(); });
    $('#btn-confirm-ok').addEventListener('click', () => { audio.button(); confirmYes(); });
    $('#btn-clear-board').addEventListener('click', () => { audio.button(); openClearBoardConfirm(); });
    $('#btn-settings-done').addEventListener('click', () => { audio.button(); closeSettings(); });
    $('#result-save-retry') && $('#result-save-retry').addEventListener('click', retrySave);

    $('#btn-camera-enable').addEventListener('click', enableCamera);
    $('#btn-camera-screen').addEventListener('click', () => {
      audio.button();
      camera.cancelRequested = true;
      const pending = app.cameraPendingStart;
      app.cameraPendingStart = false;
      closeOverlay(els.overlayCamera);
      selectMode('screen');
      if (pending) beginRound();
      else showScreen('home');
    });

    $$('.switch[data-setting]').forEach((button) => {
      button.addEventListener('click', () => toggleSetting(button.dataset.setting));
    });
    els.nicknameInput.addEventListener('change', commitNickname);
    els.nicknameInput.addEventListener('blur', commitNickname);
    els.nicknameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        commitNickname();
        closeSettings();
      }
    });

    document.addEventListener('click', (event) => {
      const open = event.target.closest('[data-open]');
      if (open) {
        const kind = open.dataset.open;
        audio.button();
        if (kind === 'leaderboard') {
          openLeaderboard(open.dataset.from === 'result' ? 'result' : (app.screen === 'result' ? 'result' : 'home'));
        } else if (kind === 'settings') {
          openSettings();
        } else if (kind === 'tutorial') {
          showScreen('tutorial', { pendingStart: false });
        } else if (kind === 'difficulty') {
          showScreen('difficulty');
        }
        return;
      }
      const close = event.target.closest('[data-close]');
      if (close) {
        audio.button();
        const what = close.dataset.close;
        if (what === 'tutorial') showScreen('home');
        else if (what === 'leaderboard') closeLeaderboard();
        else if (what === 'settings') closeSettings();
        else if (what === 'difficulty') showScreen('home');
        else if (what === 'camera') closeCameraOverlay();
        return;
      }
      const go = event.target.closest('[data-go]');
      if (go) {
        audio.button();
        goHome();
      }
    });

    // Clicking the dark area around a confirm or camera panel cancels it.
    [els.overlayConfirm, els.overlayCamera].forEach((overlay) => {
      overlay.addEventListener('click', (event) => {
        if (event.target !== overlay) return;
        if (overlay === els.overlayConfirm) confirmNo();
        else closeCameraOverlay();
      });
    });

    stage.addEventListener('pointermove', handlePointerMove);
    stage.addEventListener('pointerdown', handlePointerDown);
    stage.addEventListener('pointerup', handlePointerUp);
    stage.addEventListener('pointercancel', handlePointerCancel);
    stage.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse' && input.activePointerId === null) hidePointer();
    });
    stage.addEventListener('contextmenu', (event) => {
      if (run.phase === 'playing') event.preventDefault();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && run.phase === 'playing') pauseGame('focus');
    });
    window.addEventListener('blur', () => {
      if (run.phase === 'playing') pauseGame('focus');
    });
    window.addEventListener('resize', () => {
      if (run.phase === 'playing') updateHud();
    });
    window.addEventListener('beforeunload', () => {
      releaseCamera();
    });

    document.addEventListener('keydown', handleKeyDown);
  }

  function handleKeyDown(event) {
    const isTyping = event.target && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
    if (event.key === 'Tab' && trapOverlayFocus(event)) return;
    if (isTyping) {
      if (event.key === 'Escape') {
        event.target.blur();
      }
      return;
    }
    const key = event.key;
    if (key === 'Escape') {
      if (!els.overlayConfirm.hidden) { event.preventDefault(); confirmNo(); return; }
      if (!els.overlayCamera.hidden) { event.preventDefault(); closeCameraOverlay(); return; }
      if (!els.overlayPause.hidden) { event.preventDefault(); resumeGame(); return; }
      if (app.screen === 'leaderboard') { event.preventDefault(); audio.button(); closeLeaderboard(); return; }
      if (app.screen === 'settings') { event.preventDefault(); audio.button(); closeSettings(); return; }
      if (app.screen === 'tutorial') { event.preventDefault(); audio.button(); showScreen('home'); return; }
      if (app.screen === 'difficulty') { event.preventDefault(); audio.button(); showScreen('home'); return; }
      if (run.phase === 'playing') { event.preventDefault(); pauseGame('manual'); return; }
    }
    if (key === ' ' || key === 'Spacebar') {
      const active = document.activeElement;
      if (active && (active.tagName === 'BUTTON' || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
      if (app.screen === 'home' && run.phase === 'idle') {
        event.preventDefault();
        startRequested();
        return;
      }
      if (run.phase === 'playing') { event.preventDefault(); pauseGame('manual'); return; }
      if (run.phase === 'paused' && !els.overlayPause.hidden) { event.preventDefault(); resumeGame(); return; }
    }
    if ((key === 'm' || key === 'M') && !isTyping) {
      event.preventDefault();
      toggleMuted();
    }
  }


  function trapOverlayFocus(event) {
    const overlay = [els.overlayConfirm, els.overlayCamera, els.overlayPause].find((item) => item && !item.hidden);
    if (!overlay) return false;
    const focusables = Array.from(overlay.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
      .filter((element) => element.offsetParent !== null);
    if (focusables.length === 0) return false;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = document.activeElement;
    if (!overlay.contains(current)) {
      event.preventDefault();
      first.focus();
      return true;
    }
    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
      return true;
    }
    if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Small focus detail: keep the clicked target as a stable return point.
  // ---------------------------------------------------------------------------
  document.addEventListener('focusin', (event) => {
    if (!event.target.closest('.stage')) return;
  });

})();
