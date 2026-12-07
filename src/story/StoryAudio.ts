import { OFFLINE_ASSET_BY_ID } from '../config/assets';
import { assetPreloader } from '../game/assetPreloader';
import { computeMenuGrooveVolume } from '../game/audio';
import { StorySpeakerId } from './storyTypes';

export const STORY_SPEAKER_BLIP_RATES: Readonly<Record<StorySpeakerId, number>> = {
  landlord: 0.82,
  player: 1.05,
  benefactor: 0.96,
  uncle_ahmed: 0.88,
  salma: 1.15,
  abu_anas: 0.84,
};

export type StoryMusicTrackId =
  | 'silent'
  | 'music_afroto_kebda'
  | 'music_om_kolthom'
  | 'music_george_wasoof'
  | 'music_el_hob';

export interface StoryMusicTrackMeta {
  id: StoryMusicTrackId;
  title: string;
  artist: string;
}

export const STORY_MUSIC_TRACKS: readonly StoryMusicTrackMeta[] = [
  { id: 'music_afroto_kebda', title: 'كبدة على الصاج (مهرجان)', artist: 'عفروتو' },
  { id: 'music_om_kolthom', title: 'طرب أصيل — الحارة بالليل', artist: 'أم كلثوم' },
  { id: 'music_george_wasoof', title: 'سلطان الطرب — راديو العربية', artist: 'جورج وسوف' },
  { id: 'music_el_hob', title: 'أغاني الحب والطرب', artist: 'راديو الحارة' },
  { id: 'silent', title: 'صامت (بدون مزيكا)', artist: 'هدوء الشارع فقط' },
];

export interface StoryMusicState {
  trackId: StoryMusicTrackId;
  playing: boolean;
  volume: number;
}

export interface StreetAmbienceParams {
  outdoor: boolean;
  timeOfDayHours: number;
  nearestTukTukDist: number;
  paused: boolean;
}

/**
 * Isolated Story Mode Web Audio engine.
 * - Bulletproof Deltarune Voice Blips (`blip_1`, `blip_2`): decodes real MP3s into Web Audio
 *   with automatic `HTMLAudioElement` fallback (`crossOrigin = "anonymous"`), ZERO synth beeps!
 * - Living 100% offline procedural Cairo Street Ambience (city murmur, spatial Tuk-Tuk engine
 *   hum, distant street horns, night crickets, morning birds, muffled cleanly indoors).
 * - Built-in Phone Music & Radio Player streaming the game's real offline music tracks.
 */
export class StoryAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rawBlipBytes: [ArrayBuffer | null, ArrayBuffer | null] = [null, null];
  private blipBuffers: [AudioBuffer | null, AudioBuffer | null] = [null, null];
  private rawFetchPromise: Promise<void> | null = null;
  private blipDecodePromise: Promise<void> | null = null;

  // Automatic HTMLAudioElement fallback pool for real Deltarune MP3 voice blips
  private htmlBlipEls: [HTMLAudioElement | null, HTMLAudioElement | null] = [null, null];
  private activeHtmlBlipTimer: number | null = null;

  private activeBlipSource: AudioBufferSourceNode | null = null;
  private activeBlipGain: GainNode | null = null;
  private cricketTimers: number[] = [];

  private ambientSizzleSource: AudioBufferSourceNode | null = null;
  private ambientSizzleGain: GainNode | null = null;
  private waterSpraySource: AudioBufferSourceNode | null = null;
  private waterSprayGain: GainNode | null = null;
  private waterSprayFilter: BiquadFilterNode | null = null;

  // Living Cairo street ambience nodes
  private cityBedSource: AudioBufferSourceNode | null = null;
  private cityBedFilter: BiquadFilterNode | null = null;
  private cityBedGain: GainNode | null = null;
  private tuktukOsc: OscillatorNode | null = null;
  private tuktukLfo: OscillatorNode | null = null;
  private tuktukGain: GainNode | null = null;
  private nextAmbientEventAt = 0;

  // Phone Music & Radio Player
  private musicEl: HTMLAudioElement | null = null;
  private musicTrackId: StoryMusicTrackId = 'silent';
  private musicPlaying = false;
  private musicVolume = 0.55;

  // Soft looping Menu Groove while on Story Mode Select screen
  private menuMusicEl: HTMLAudioElement | null = null;
  private menuMusicActive = false;
  private menuMusicNeedsGesture = false;
  private menuMusicScale = 0.55;
  private menuMusicFailed = false;
  private menuMusicFadeTimer: number | null = null;

  // Incoming Call Ringtone loop
  private ringtoneTimer: number | null = null;

  private muted = false;
  private volume = 0.85;
  private disposed = false;

  constructor() {
    // Eagerly fetch the real MP3 voice blip bytes & prepare HTMLAudio fallback right away
    void this.prefetchRawVoiceBlips();
    this.initHtmlBlipFallback();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    this.syncMusicElementVolume();
    this.syncMenuMusicPlayback();
    if (muted) {
      this.stopVoiceBlip();
      this.stopNightCrickets();
      this.stopPhoneRingtone();
      this.updateAmbientSizzle(0);
      this.setWaterSprayActive(false);
    }
  }

  public setMenuMusicVolume(scale: number): void {
    this.menuMusicScale = Math.max(0, Math.min(1, scale));
    this.syncMenuMusicPlayback();
  }

  public setMenuMusicActive(active: boolean): void {
    const next = Boolean(active);
    if (this.menuMusicActive === next) {
      if (next && this.menuMusicNeedsGesture) {
        this.syncMenuMusicPlayback();
      }
      return;
    }
    this.menuMusicActive = next;
    this.syncMenuMusicPlayback();
  }

  private clearMenuMusicFade(): void {
    if (this.menuMusicFadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.menuMusicFadeTimer);
      this.menuMusicFadeTimer = null;
    }
  }

  private syncMenuMusicPlayback(): void {
    const targetVol = computeMenuGrooveVolume(this.muted, this.menuMusicScale);
    const shouldPlay =
      this.menuMusicActive && !this.menuMusicFailed && !this.musicPlaying && targetVol > 0;
    if (!shouldPlay) {
      const el = this.menuMusicEl;
      if (!el) return;
      if (this.menuMusicActive) {
        el.volume = targetVol;
        try {
          el.pause();
        } catch {
          // ignore
        }
        return;
      }
      this.clearMenuMusicFade();
      try {
        el.volume = 0;
        el.pause();
        el.currentTime = 0;
      } catch {
        // ignore
      }
      return;
    }

    if (this.disposed || typeof window === 'undefined' || typeof Audio === 'undefined') return;
    this.clearMenuMusicFade();
    if (!this.menuMusicEl) {
      const entry = OFFLINE_ASSET_BY_ID.menu_groove;
      const el = new Audio();
      el.preload = 'auto';
      el.loop = true;
      let triedRemote = false;
      el.onerror = () => {
        if (this.disposed) return;
        if (!triedRemote && entry?.remote && el.src !== entry.remote) {
          triedRemote = true;
          el.crossOrigin = 'anonymous';
          el.src = entry.remote;
          if (this.menuMusicActive && computeMenuGrooveVolume(this.muted, this.menuMusicScale) > 0) {
            void el.play().catch(() => {});
          }
          return;
        }
        this.menuMusicFailed = true;
      };
      const cachedBlob = assetPreloader.getCachedBlobUrl('menu_groove');
      el.src = cachedBlob || entry.local;
      this.menuMusicEl = el;
    }
    this.menuMusicEl.volume = targetVol;
    if (this.menuMusicEl.paused) {
      try {
        const p = this.menuMusicEl.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this.menuMusicNeedsGesture = false;
          }).catch(() => {
            this.menuMusicNeedsGesture = true;
          });
        }
      } catch {
        this.menuMusicNeedsGesture = true;
      }
    } else {
      this.menuMusicNeedsGesture = false;
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
    this.syncMusicElementVolume();
  }

  private getBlipCandidateUrls(id: 'blip_1' | 'blip_2'): string[] {
    const entry = OFFLINE_ASSET_BY_ID[id];
    const legacy = id === 'blip_1' ? './assets/audio/blips/blip_1.mp3' : './assets/audio/blips/blip_2.mp3';
    const urls: string[] = [];
    if (entry?.local) urls.push(entry.local);
    urls.push(legacy);
    if (entry?.remote) urls.push(entry.remote);
    return urls;
  }

  private initHtmlBlipFallback(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const ids: ['blip_1', 'blip_2'] = ['blip_1', 'blip_2'];
    ids.forEach((id, idx) => {
      const urls = this.getBlipCandidateUrls(id);
      if (urls.length === 0) return;
      const el = new Audio();
      el.crossOrigin = 'anonymous';
      el.preload = 'auto';
      let urlIdx = 0;
      const tryNext = () => {
        if (this.disposed || urlIdx >= urls.length) return;
        el.src = urls[urlIdx];
        urlIdx += 1;
      };
      el.addEventListener('error', tryNext);
      tryNext();
      this.htmlBlipEls[idx] = el;
    });
  }

  private async fetchSingleBlipBytes(id: 'blip_1' | 'blip_2'): Promise<ArrayBuffer | null> {
    try {
      const fromPreloader = await assetPreloader.loadArrayBuffer(id);
      if (fromPreloader && fromPreloader.byteLength > 0) {
        return fromPreloader;
      }
    } catch {
      // fall through to direct asset URLs
    }

    if (typeof fetch !== 'function') return null;

    for (const url of this.getBlipCandidateUrls(id)) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const buf = await res.arrayBuffer();
          if (buf.byteLength > 0) return buf;
        }
      } catch {
        // try next URL
      }
    }
    return null;
  }

  private prefetchRawVoiceBlips(): Promise<void> {
    if (this.disposed || typeof window === 'undefined') return Promise.resolve();
    if (this.rawBlipBytes[0] && this.rawBlipBytes[1]) return Promise.resolve();
    if (this.rawFetchPromise) return this.rawFetchPromise;

    const ids: ['blip_1', 'blip_2'] = ['blip_1', 'blip_2'];
    this.rawFetchPromise = Promise.all(
      ids.map(async (id, idx) => {
        if (this.rawBlipBytes[idx]) return;
        const bytes = await this.fetchSingleBlipBytes(id);
        if (bytes && !this.disposed) {
          this.rawBlipBytes[idx] = bytes;
        }
      }),
    )
      .then(() => undefined)
      .finally(() => {
        this.rawFetchPromise = null;
        if (this.ctx && !this.disposed) {
          void this.preloadVoiceBlips();
        }
      });

    return this.rawFetchPromise;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.disposed) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    void this.preloadVoiceBlips();
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    if (this.menuMusicActive) {
      this.syncMenuMusicPlayback();
    }
  }

  public preloadVoiceBlips(): Promise<void> {
    if (this.disposed || !this.ctx) return Promise.resolve();
    if (this.blipBuffers[0] && this.blipBuffers[1]) return Promise.resolve();
    if (this.blipDecodePromise) return this.blipDecodePromise;

    const ids: ['blip_1', 'blip_2'] = ['blip_1', 'blip_2'];
    this.blipDecodePromise = this.prefetchRawVoiceBlips()
      .then(async () => {
        if (this.disposed || !this.ctx) return;
        await Promise.all(
          ids.map(async (id, idx) => {
            if (this.blipBuffers[idx] || this.disposed || !this.ctx) return;
            const raw = this.rawBlipBytes[idx] ?? (await this.fetchSingleBlipBytes(id));
            if (!raw || this.disposed || !this.ctx) return;
            this.rawBlipBytes[idx] = raw;
            try {
              const decoded = await this.ctx.decodeAudioData(raw.slice(0));
              if (!this.disposed) {
                this.blipBuffers[idx] = decoded;
              }
            } catch {
              // ignore decode error
            }
          }),
        );
      })
      .finally(() => {
        this.blipDecodePromise = null;
      });

    return this.blipDecodePromise;
  }

  /**
   * Immediately stops and disconnects any active blip node (both Web Audio and HTMLAudio fallback)
   * so voice audio NEVER lingers after text completes, skips, or dialogue closes.
   */
  public stopVoiceBlip(): void {
    if (this.activeHtmlBlipTimer !== null) {
      window.clearTimeout(this.activeHtmlBlipTimer);
      this.activeHtmlBlipTimer = null;
    }
    for (let i = 0; i < this.htmlBlipEls.length; i += 1) {
      const el = this.htmlBlipEls[i];
      if (el && !el.paused) {
        try {
          el.pause();
        } catch {
          // ignore
        }
      }
    }
    if (this.activeBlipSource) {
      try {
        this.activeBlipSource.stop();
      } catch {
        // already stopped
      }
      try {
        this.activeBlipSource.disconnect();
      } catch {
        // ignore
      }
      this.activeBlipSource = null;
    }
    if (this.activeBlipGain) {
      try {
        this.activeBlipGain.disconnect();
      } catch {
        // ignore
      }
      this.activeBlipGain = null;
    }
  }

  public playVoiceBlip(speakerId: StorySpeakerId, charIndex: number): void {
    if (this.muted || this.volume <= 0.01 || this.disposed) {
      this.stopVoiceBlip();
      return;
    }
    this.stopVoiceBlip();

    const blipIdx: 0 | 1 =
      speakerId === 'landlord' || speakerId === 'uncle_ahmed' || speakerId === 'abu_anas' ? 0 : 1;
    const baseRate = STORY_SPEAKER_BLIP_RATES[speakerId] ?? 1.0;
    const jitter = ((charIndex % 5) - 2) * 0.022;
    const rate = Math.max(0.72, Math.min(1.28, baseRate + jitter));

    // Path A: Decoded Web Audio buffer (zero latency, crisp 72ms slice!)
    const ctx = this.ensureContext();
    const out = this.masterGain;
    const buffer = this.blipBuffers[blipIdx] ?? this.blipBuffers[0] ?? this.blipBuffers[1];
    if (ctx && out && ctx.state === 'running' && buffer) {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(rate, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.078);

      src.connect(gain);
      gain.connect(out);
      this.activeBlipSource = src;
      this.activeBlipGain = gain;

      const maxOffset = Math.max(0, buffer.duration - 0.14);
      const offset =
        blipIdx === 1 && maxOffset > 0.25 ? ((charIndex * 0.15) % Math.min(maxOffset, 1.4)) : 0;
      src.onended = () => {
        if (this.activeBlipSource === src) {
          this.activeBlipSource = null;
        }
        try {
          src.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      src.start(now, offset, 0.082);
      return;
    }

    // Path B: Automatic HTMLAudioElement pool fallback (still plays REAL Deltarune MP3, NEVER synth beeps!)
    void this.preloadVoiceBlips();
    const el = this.htmlBlipEls[blipIdx] ?? this.htmlBlipEls[0] ?? this.htmlBlipEls[1];
    if (el && el.readyState >= 2) {
      try {
        el.volume = Math.max(0, Math.min(1, 0.34 * this.volume));
        el.playbackRate = rate;
        const maxOff = Number.isFinite(el.duration) ? Math.max(0, el.duration - 0.15) : 0;
        el.currentTime = blipIdx === 1 && maxOff > 0.25 ? ((charIndex * 0.15) % Math.min(maxOff, 1.3)) : 0;
        void el.play().catch(() => {});
        this.activeHtmlBlipTimer = window.setTimeout(() => {
          this.activeHtmlBlipTimer = null;
          try {
            el.pause();
          } catch {
            // ignore
          }
        }, 78);
      } catch {
        // ignore playback restriction
      }
    }
  }

  /** Loud hollow wooden door knock (خبط.. خبط.. خبط!) for Chapter 1 wake-up */
  public playDoorKnock(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    const offsets = [0, 0.24, 0.48];
    const base = ctx.currentTime;
    offsets.forEach((offset, idx) => {
      const t = base + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const pitch = idx === 2 ? 128 : 112;
      osc.frequency.setValueAtTime(pitch, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.11);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.45, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  /** Surface-aware footstep SFX: crisp ceramic tap indoors vs. gritty asphalt step outdoors */
  public playFootstep(sprinting = false, surface: 'indoor' | 'outdoor' = 'outdoor'): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const variance = 0.92 + Math.random() * 0.16;

    if (surface === 'indoor') {
      // Crisp tile/ceramic tap
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = sprinting ? 235 : 195;
      osc.frequency.setValueAtTime(baseFreq * variance, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.045);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(sprinting ? 0.13 : 0.085, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.058);
      return;
    }

    // Gritty outdoor Cairo asphalt footstep (low thud + tiny gravel grit burst)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = sprinting ? 108 : 88;
    osc.frequency.setValueAtTime(baseFreq * variance, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.068);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(sprinting ? 0.14 : 0.095, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.082);

    // Subtle short gravel grit transient
    const gritSamples = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, gritSamples, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < gritSamples; i += 1) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / gritSamples);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400 * variance;
    bp.Q.value = 1.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(sprinting ? 0.045 : 0.028, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  /** Pleasant warm chime when collecting clothes / food */
  public playItemCollect(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /** Dull thud when trying to exit door before collecting items */
  public playLockedDoor(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** Night cricket chirps during Chapter 2 sleep transition */
  public playNightCrickets(): void {
    this.stopNightCrickets();
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    const chirpTimesMs = [140, 620, 1180];
    chirpTimesMs.forEach((delayMs) => {
      const id = window.setTimeout(() => {
        if (this.muted || this.disposed || !this.ctx || !this.masterGain) return;
        const t0 = this.ctx.currentTime;
        for (let pulse = 0; pulse < 3; pulse += 1) {
          const pt = t0 + pulse * 0.055;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(4250, pt);
          osc.frequency.linearRampToValueAtTime(4520, pt + 0.035);
          gain.gain.setValueAtTime(0.001, pt);
          gain.gain.linearRampToValueAtTime(0.055, pt + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.001, pt + 0.042);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(pt);
          osc.stop(pt + 0.048);
        }
      }, delayMs);
      this.cricketTimers.push(id);
    });
  }

  public stopNightCrickets(): void {
    this.cricketTimers.forEach((id) => window.clearTimeout(id));
    this.cricketTimers = [];
  }

  /** Warm sunrise chord when waking up to الأستاذ كريم */
  public playSunriseChord(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const freqs = [261.63, 329.63, 392.0, 523.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.05);
      gain.gain.setValueAtTime(0.001, now + idx * 0.05);
      gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.05 + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + idx * 0.05);
      osc.stop(now + 1.45);
    });
  }

  /** Funny Egyptian Tuk-Tuk double horn beep when player steps in front of a Tuk-Tuk */
  public playTukTukHorn(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.linearRampToValueAtTime(480, t + 0.11);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  /** Loud electric breaker trip SFX (تككك..) for Chapter 6 Power Outage */
  public playBreakerTrip(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.42);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  /** Warm celebratory firework burst + fanfare chime for Chapter 7 Wedding Finale */
  public playFireworkBurst(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  /** Sizzling griddle sound when dropping raw meat onto the hot 3D grill */
  public playSizzleBurst(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const dur = 0.34;
    const sampleCount = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.48));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2800;
    filter.Q.value = 1.1;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
  }

  /** Golden cash register cha-ching when delivering an order to a customer */
  public playCashRegister(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const freqs = [1174.66, 1567.98, 2093.0];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  /** Crisp wooden flip sound for Open/Close sign */
  public playSignFlip(isOpen: boolean): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isOpen ? 440 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(isOpen ? 680 : 220, now + 0.14);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Quick scoop / topping squeeze pop */
  public playScoop(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Low thud when discarding burnt meat or wrong sandwich in the trash bin */
  public playTrashDrop(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.15);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Wooden hinge creak SFX for apartment door and wardrobe doors */
  public playWoodCreak(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.linearRampToValueAtTime(255, now + 0.12);
    osc.frequency.linearRampToValueAtTime(195, now + 0.24);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 3.2;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Soft rubber magnetic seal pop when opening the apartment fridge door */
  public playFridgeDoor(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Continuous 3D distance-attenuated ambient griddle sizzle (0..1 gain) */
  public updateAmbientSizzle(gain01: number): void {
    const target = this.muted || this.disposed ? 0 : Math.max(0, Math.min(1, gain01)) * 0.085;
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return;
    }
    if (target <= 0.001 && !this.ambientSizzleGain) return;

    if (!this.ambientSizzleSource || !this.ambientSizzleGain) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * 1.4);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (0.75 + 0.25 * Math.sin(i * 0.02));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3100;
      bp.Q.value = 0.85;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      src.start();

      this.ambientSizzleSource = src;
      this.ambientSizzleGain = gain;
    }

    this.ambientSizzleGain.gain.setTargetAtTime(Math.max(0.0001, target), this.ctx.currentTime, 0.12);
  }

  /** Continuous 100% offline procedural pressurized water spray sound (stops immediately on release) */
  public setWaterSprayActive(active: boolean): void {
    const shouldPlay = active && !this.muted && !this.disposed;
    if (!shouldPlay) {
      if (this.waterSprayGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.waterSprayGain.gain.cancelScheduledValues(now);
        this.waterSprayGain.gain.setTargetAtTime(0.0001, now, 0.02);
      }
      return;
    }

    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    if (!this.waterSpraySource || !this.waterSprayGain || !this.waterSprayFilter) {
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (0.8 + 0.2 * Math.sin(i * 0.035));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      src.start();

      this.waterSpraySource = src;
      this.waterSprayFilter = bp;
      this.waterSprayGain = gain;
    }

    const now = ctx.currentTime;
    this.waterSprayGain.gain.cancelScheduledValues(now);
    this.waterSprayGain.gain.setTargetAtTime(0.16, now, 0.03);
  }

  /** Cheerful morning blessing chime when finishing the hose spraying ritual at 100% */
  public playMorningBlessingChime(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** Heavy satisfying wooden crate thud when restocking cart supplies */
  public playCrateThud(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.17);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** Crunchy double sandwich bite SFX when player eats their own kebda sandwich */
  public playCrunchBite(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const base = ctx.currentTime;
    [0, 0.18].forEach((offset) => {
      const t = base + offset;
      const samples = Math.floor(ctx.sampleRate * 0.11);
      const buf = ctx.createBuffer(1, samples, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < samples; i += 1) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (samples * 0.35));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1650 + offset * 600;
      bp.Q.value = 1.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      src.start(t);
    });
  }

  /** Refreshing drink sip + energetic rising sparkle chord */
  public playDrinkSip(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    [440, 587.33, 880].forEach((f, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.12);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  /** Soft double smartphone notification ping (WhatsApp-style) */
  public playPhonePing(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    [783.99, 1046.5].forEach((freq, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /** Crisp rag wipe swoosh + sparkle twinkle */
  public playWipeSparkle(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    [987.77, 1318.51, 1567.98].forEach((freq, idx) => {
      const t = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  /** Metallic spatula clink & sizzle toss when stirring kebda on the griddle */
  public playSpatulaFlip(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    [1380, 1920].forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.08);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.1);
    });
    this.playSizzleBurst();
  }

  /** Crisp subtle UI tap click inside the Smartphone OS */
  public playPhoneClick(): void {
    if (this.muted || this.disposed) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.032);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  /** Repeating melodic Egyptian smartphone ringtone for incoming milestone calls */
  public playPhoneRingtone(): void {
    this.stopPhoneRingtone();
    if (this.muted || this.disposed) return;
    const playRingPattern = () => {
      if (this.muted || this.disposed) return;
      const ctx = this.ensureContext();
      const out = this.masterGain;
      if (!ctx || !out || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const notes = [659.25, 783.99, 987.77, 783.99];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.14);
      });
    };
    playRingPattern();
    this.ringtoneTimer = window.setInterval(playRingPattern, 1650);
  }

  public stopPhoneRingtone(): void {
    if (this.ringtoneTimer !== null) {
      window.clearInterval(this.ringtoneTimer);
      this.ringtoneTimer = null;
    }
  }

  /**
   * Continuous 100% offline Cairo street ambience:
   * - Warm street murmur & breeze bed outdoors (low-passed/muffled indoors)
   * - Spatial distance-attenuated Tuk-Tuk putt-putt hum (< 24m)
   * - Periodic distant street horns, night crickets (>= 19:30), and morning birds (06:30..09:30)
   */
  public updateStreetAmbience(params: StreetAmbienceParams): void {
    if (this.disposed || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (!this.cityBedSource || !this.cityBedFilter || !this.cityBedGain) {
      const len = Math.floor(ctx.sampleRate * 2.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        // Soft warm pink-ish Cairo breeze & city bed
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 2.4;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      src.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      src.start();

      this.cityBedSource = src;
      this.cityBedFilter = lp;
      this.cityBedGain = gain;
    }

    if (!this.tuktukOsc || !this.tuktukLfo || !this.tuktukGain) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 64;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 220;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 14;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 12;
      lfo.connect(lfoDepth);
      lfoDepth.connect(osc.frequency);

      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.0001, now);

      osc.connect(lp);
      lp.connect(tGain);
      tGain.connect(this.masterGain);
      osc.start();
      lfo.start();

      this.tuktukOsc = osc;
      this.tuktukLfo = lfo;
      this.tuktukGain = tGain;
    }

    const bedGain = this.muted || params.paused ? 0.0001 : params.outdoor ? 0.042 : 0.011;
    const bedCutoff = params.outdoor ? 720 : 210;
    this.cityBedGain.gain.setTargetAtTime(bedGain, now, 0.25);
    this.cityBedFilter.frequency.setTargetAtTime(bedCutoff, now, 0.25);

    const ttProx =
      !this.muted && !params.paused && params.outdoor && params.nearestTukTukDist < 24
        ? Math.pow(1 - params.nearestTukTukDist / 24, 1.6) * 0.045
        : 0.0001;
    this.tuktukGain.gain.setTargetAtTime(Math.max(0.0001, ttProx), now, 0.16);

    // Periodic ambient micro-events outdoors (morning birds, distant Cairo horn, night crickets)
    if (!this.muted && !params.paused && params.outdoor && now >= this.nextAmbientEventAt) {
      this.nextAmbientEventAt = now + 7.5 + Math.random() * 8.5;
      const hr = params.timeOfDayHours;
      if (hr >= 19.5 || hr < 5.5) {
        // Soft distant night cricket pulse
        for (let p = 0; p < 2; p += 1) {
          const pt = now + p * 0.075;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(4200, pt);
          o.frequency.linearRampToValueAtTime(4450, pt + 0.04);
          g.gain.setValueAtTime(0.0001, pt);
          g.gain.linearRampToValueAtTime(0.022, pt + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, pt + 0.05);
          o.connect(g);
          g.connect(this.masterGain);
          o.start(pt);
          o.stop(pt + 0.055);
        }
      } else if (hr >= 6.5 && hr <= 9.5) {
        // Gentle Cairo morning bird chirp
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(2150, now);
        o.frequency.exponentialRampToValueAtTime(2950, now + 0.09);
        o.frequency.exponentialRampToValueAtTime(2300, now + 0.17);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.024, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        o.connect(g);
        g.connect(this.masterGain);
        o.start(now);
        o.stop(now + 0.2);
      } else if (Math.random() < 0.45) {
        // Soft distant Egyptian car/tuktuk beep
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 680;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(415, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.02, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        o.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        o.start(now);
        o.stop(now + 0.16);
      }
    }
  }

  // =========================================================================
  // PHONE MUSIC & RADIO PLAYER (Real Offline Game Tracks!)
  // =========================================================================
  private syncMusicElementVolume(): void {
    if (!this.musicEl) return;
    this.musicEl.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.musicVolume * this.volume));
  }

  public getMusicState(): StoryMusicState {
    return {
      trackId: this.musicTrackId,
      playing: this.musicPlaying,
      volume: this.musicVolume,
    };
  }

  public setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this.syncMusicElementVolume();
  }

  public playMusicTrack(trackId: StoryMusicTrackId): StoryMusicState {
    this.musicTrackId = trackId;
    if (trackId === 'silent') {
      this.musicPlaying = false;
      if (this.musicEl) {
        try {
          this.musicEl.pause();
        } catch {
          // ignore
        }
      }
      return this.getMusicState();
    }

    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      this.musicPlaying = true;
      return this.getMusicState();
    }

    const entry = OFFLINE_ASSET_BY_ID[trackId];
    if (!entry) return this.getMusicState();

    if (!this.musicEl) {
      this.musicEl = new Audio();
      this.musicEl.crossOrigin = 'anonymous';
      this.musicEl.loop = true;
    }

    const el = this.musicEl;
    const urls = [entry.local, entry.remote].filter(Boolean);
    let idx = 0;
    el.onerror = () => {
      if (this.disposed || idx >= urls.length) return;
      el.src = urls[idx];
      idx += 1;
      if (this.musicPlaying) {
        void el.play().catch(() => {});
      }
    };
    el.src = urls[0];
    idx = 1;
    this.musicPlaying = true;
    this.syncMenuMusicPlayback();
    this.syncMusicElementVolume();
    void el.play().catch(() => {});
    return this.getMusicState();
  }

  public toggleMusicPlay(): StoryMusicState {
    if (this.musicTrackId === 'silent') {
      return this.playMusicTrack('music_afroto_kebda');
    }
    if (!this.musicEl) {
      return this.playMusicTrack(this.musicTrackId);
    }
    if (this.musicPlaying) {
      this.musicPlaying = false;
      try {
        this.musicEl.pause();
      } catch {
        // ignore
      }
      this.syncMenuMusicPlayback();
    } else {
      this.musicPlaying = true;
      this.syncMenuMusicPlayback();
      this.syncMusicElementVolume();
      void this.musicEl.play().catch(() => {});
    }
    return this.getMusicState();
  }

  public nextMusicTrack(): StoryMusicState {
    const idx = STORY_MUSIC_TRACKS.findIndex((t) => t.id === this.musicTrackId);
    const next = STORY_MUSIC_TRACKS[(idx + 1) % STORY_MUSIC_TRACKS.length];
    return this.playMusicTrack(next.id);
  }

  public prevMusicTrack(): StoryMusicState {
    const idx = STORY_MUSIC_TRACKS.findIndex((t) => t.id === this.musicTrackId);
    const prev = STORY_MUSIC_TRACKS[(idx - 1 + STORY_MUSIC_TRACKS.length) % STORY_MUSIC_TRACKS.length];
    return this.playMusicTrack(prev.id);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopVoiceBlip();
    this.stopNightCrickets();
    this.stopPhoneRingtone();
    this.clearMenuMusicFade();
    if (this.menuMusicEl) {
      try {
        this.menuMusicEl.pause();
        this.menuMusicEl.onerror = null;
        this.menuMusicEl.removeAttribute('src');
      } catch {
        // ignore
      }
      this.menuMusicEl = null;
    }
    if (this.musicEl) {
      try {
        this.musicEl.pause();
        this.musicEl.src = '';
      } catch {
        // ignore
      }
      this.musicEl = null;
    }
    const stopNode = (n: AudioScheduledSourceNode | null) => {
      if (!n) return;
      try {
        n.stop();
        n.disconnect();
      } catch {
        // ignore
      }
    };
    stopNode(this.ambientSizzleSource);
    stopNode(this.waterSpraySource);
    stopNode(this.cityBedSource);
    stopNode(this.tuktukOsc);
    stopNode(this.tuktukLfo);
    this.ambientSizzleSource = null;
    this.waterSpraySource = null;
    this.cityBedSource = null;
    this.tuktukOsc = null;
    this.tuktukLfo = null;
    [
      this.ambientSizzleGain,
      this.waterSprayGain,
      this.waterSprayFilter,
      this.cityBedFilter,
      this.cityBedGain,
      this.tuktukGain,
    ].forEach((n) => {
      if (!n) return;
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.ambientSizzleGain = null;
    this.waterSprayGain = null;
    this.waterSprayFilter = null;
    this.cityBedFilter = null;
    this.cityBedGain = null;
    this.tuktukGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
  }
}
