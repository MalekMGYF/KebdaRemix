import { OFFLINE_ASSET_BY_ID, OfflineAssetId } from '../config/assets';
import { assetPreloader } from './assetPreloader';
import { RadioStation } from './types';

export type AudioSampleKey =
  | 'ambience'
  | 'sizzle_loop'
  | 'playDistantTukTukHorn'
  | 'playChaChing'
  | 'playRawSizzleBurst'
  | 'playKnifeSlice'
  | 'playBagRustle'
  | 'playLiquidPourTick'
  | 'playTahinaSquish'
  | 'playSodaPopFizz';

const SAMPLE_KEY_TO_ASSET_ID: Record<AudioSampleKey, OfflineAssetId> = {
  ambience: 'sfx_ambience',
  sizzle_loop: 'sfx_sizzle_loop',
  playDistantTukTukHorn: 'sfx_tuktuk_horn',
  playChaChing: 'sfx_cha_ching',
  playRawSizzleBurst: 'sfx_raw_sizzle_burst',
  playKnifeSlice: 'sfx_knife_slice',
  playBagRustle: 'sfx_bag_rustle',
  playLiquidPourTick: 'sfx_liquid_pour',
  playTahinaSquish: 'sfx_tahina_squish',
  playSodaPopFizz: 'sfx_soda_pop_fizz',
};

export const AUDIO_SAMPLE_URLS: Readonly<Record<AudioSampleKey, string>> = {
  ambience: OFFLINE_ASSET_BY_ID.sfx_ambience.remote,
  sizzle_loop: OFFLINE_ASSET_BY_ID.sfx_sizzle_loop.remote,
  playDistantTukTukHorn: OFFLINE_ASSET_BY_ID.sfx_tuktuk_horn.remote,
  playChaChing: OFFLINE_ASSET_BY_ID.sfx_cha_ching.remote,
  playRawSizzleBurst: OFFLINE_ASSET_BY_ID.sfx_raw_sizzle_burst.remote,
  playKnifeSlice: OFFLINE_ASSET_BY_ID.sfx_knife_slice.remote,
  playBagRustle: OFFLINE_ASSET_BY_ID.sfx_bag_rustle.remote,
  playLiquidPourTick: OFFLINE_ASSET_BY_ID.sfx_liquid_pour.remote,
  playTahinaSquish: OFFLINE_ASSET_BY_ID.sfx_tahina_squish.remote,
  playSodaPopFizz: OFFLINE_ASSET_BY_ID.sfx_soda_pop_fizz.remote,
};

export const VOICE_BLIP_URLS = Object.freeze({
  blip_1: OFFLINE_ASSET_BY_ID.blip_1.remote,
  blip_2: OFFLINE_ASSET_BY_ID.blip_2.remote,
});

export const KEBDA_RADIO_TRACK_URL = OFFLINE_ASSET_BY_ID.music_afroto_kebda.remote;

export type StreamedRadioStation = 'shaabi' | 'om_kolthom' | 'george_wasoof' | 'el_hob';

export const RADIO_STATION_TRACK_URLS: Readonly<Record<StreamedRadioStation, string>> = {
  shaabi: OFFLINE_ASSET_BY_ID.music_afroto_kebda.remote,
  om_kolthom: OFFLINE_ASSET_BY_ID.music_om_kolthom.remote,
  george_wasoof: OFFLINE_ASSET_BY_ID.music_george_wasoof.remote,
  el_hob: OFFLINE_ASSET_BY_ID.music_el_hob.remote,
};

const RADIO_STATION_ASSET_IDS: Readonly<Record<StreamedRadioStation, OfflineAssetId>> = {
  shaabi: 'music_afroto_kebda',
  om_kolthom: 'music_om_kolthom',
  george_wasoof: 'music_george_wasoof',
  el_hob: 'music_el_hob',
};

export const MENU_GROOVE_ASSET = OFFLINE_ASSET_BY_ID.menu_groove;
export const MENU_GROOVE_TRACK_URL = OFFLINE_ASSET_BY_ID.menu_groove.local;
export const MENU_GROOVE_REMOTE_URL = OFFLINE_ASSET_BY_ID.menu_groove.remote;
export const MENU_GROOVE_BASE_GAIN = 0.22;

/**
 * Computes the gentle background gain for the Main Menu soundtrack (~0.18-0.22 at
 * default/full volume), scaling smoothly down to 0 with the music slider or mute toggle.
 */
export function computeMenuGrooveVolume(muted: boolean, musicScale: number): number {
  if (muted || !Number.isFinite(musicScale) || musicScale <= 0.001) return 0;
  const clamped = Math.max(0, Math.min(1, musicScale));
  return Math.min(
    0.22,
    Math.max(0, Number((MENU_GROOVE_BASE_GAIN * Math.pow(clamped, 0.35)).toFixed(4))),
  );
}

export interface LoopBounds {
  loopStart: number;
  loopEnd: number;
}

export interface CustomMusicTrack {
  id: string;
  name: string;
  url: string;
}

export interface CustomMusicSnapshot {
  tracks: CustomMusicTrack[];
  currentIndex: number;
  isPlaying: boolean;
  volume: number;
}

export function stripAudioExtension(filename: string): string {
  const cleaned = filename.trim().replace(/\.(mp3|wav|m4a|ogg|aac|flac|opus|webm)$/i, '');
  return cleaned || 'أغنية مخصصة';
}

/**
 * Trims leading/trailing MP3 encoder padding silence so looped AudioBufferSourceNodes
 * wrap seamlessly without an audible gap.
 */
export function computeSeamlessLoopBounds(
  channelData: Float32Array,
  sampleRate: number,
  threshold = 0.004,
): LoopBounds {
  const totalSamples = channelData.length;
  const duration = totalSamples / Math.max(1, sampleRate);
  if (totalSamples === 0 || duration <= 0.15) {
    return { loopStart: 0, loopEnd: Math.max(0, duration) };
  }

  let firstActive = 0;
  while (firstActive < totalSamples && Math.abs(channelData[firstActive]) < threshold) {
    firstActive += 1;
  }

  let lastActive = totalSamples - 1;
  while (lastActive > firstActive && Math.abs(channelData[lastActive]) < threshold) {
    lastActive -= 1;
  }

  // Add a tiny 10ms inward margin past the attack/tail ramp for smoother wrap-around
  const padSamples = Math.floor(sampleRate * 0.01);
  const trimmedStart = Math.min(firstActive + padSamples, totalSamples - 1);
  const trimmedEnd = Math.max(trimmedStart + 1, lastActive - padSamples);

  const loopStart = trimmedStart / sampleRate;
  const loopEnd = trimmedEnd / sampleRate;

  // Guard against overly quiet files getting over-trimmed
  if (loopEnd - loopStart < Math.min(0.25, duration * 0.5)) {
    return { loopStart: 0, loopEnd: duration };
  }

  return { loopStart, loopEnd };
}

/**
 * Hybrid Real-Sample + Procedural Web Audio API Sound Engine for «ملك الكبدة».
 * Preloads and decodes real MP3 assets via Web Audio `decodeAudioData` for low-latency
 * mobile playback and seamless looping, while preserving all procedural synthesized sounds
 * as an automatic fallback whenever a sound has no MP3 or fails to load.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;

  private rawSampleBuffers = new Map<AudioSampleKey, ArrayBuffer>();
  private decodedSamples = new Map<AudioSampleKey, AudioBuffer>();
  private decodedLoopBounds = new Map<AudioSampleKey, LoopBounds>();
  private decodingSamples = new Set<AudioSampleKey>();
  private failedSamples = new Set<AudioSampleKey>();
  private preloadStarted = false;
  private disposed = false;

  private sfxMaster: GainNode | null = null;
  private ambienceMaster: GainNode | null = null;
  private radioMaster: GainNode | null = null;

  private sizzleSource: AudioBufferSourceNode | null = null;
  private sizzleFilter: BiquadFilterNode | null = null;
  private sizzleLfo: OscillatorNode | null = null;
  private sizzleGain: GainNode | null = null;
  private sizzleSampleSource: AudioBufferSourceNode | null = null;
  private sizzleSampleGain: GainNode | null = null;

  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceSampleSource: AudioBufferSourceNode | null = null;
  private ambienceSampleGain: GainNode | null = null;
  private ambienceTimerId: number | null = null;

  private pourLoopSource: AudioBufferSourceNode | null = null;
  private pourLoopGain: GainNode | null = null;
  private pourStopTimerId: number | null = null;

  private activeIngredientSfx = new Set<{
    category: 'pickle' | 'ingredient';
    sources: Array<Pick<AudioScheduledSourceNode, 'stop' | 'disconnect' | 'onended'>>;
    disconnectables: Array<{ disconnect?: () => void }>;
  }>();

  private radioStation: RadioStation = 'off';
  private radioTimerId: number | null = null;
  private radioStep = 0;
  private kebdaRadioAudio: HTMLAudioElement | null = null;
  private radioTrackAudios = new Map<StreamedRadioStation, HTMLAudioElement>();
  private failedRadioStations = new Set<StreamedRadioStation>();
  private kebdaTrackEnabled = true;
  private kebdaTrackFailed = false;

  // Adam 3omar's preloaded Voice Blip AudioBuffers + active node for instant hard-stop
  private voiceBlipBuffers: [AudioBuffer | null, AudioBuffer | null] = [null, null];
  private voiceBlipLoadPromise: Promise<void> | null = null;
  private activeVoiceBlipSource: AudioBufferSourceNode | null = null;
  private activeVoiceBlipOsc: OscillatorNode | null = null;
  private activeVoiceBlipGain: GainNode | null = null;

  private flyOsc: OscillatorNode | null = null;
  private flyGain: GainNode | null = null;

  private muted = false;
  private sfxVolume = 0.85;
  private ambienceVolume = 0.45;
  private radioVolume = 0.55;
  private customMusicVolume = 0.65;
  private sizzleActive = false;
  private ambienceActive = false;
  private lastTahinaTick = 0;
  private lastPourTick = 0;

  private customAudio: HTMLAudioElement | null = null;
  private customTracks: CustomMusicTrack[] = [];
  private customTrackIndex = 0;
  private customMusicPlaying = false;
  private customTrackSeq = 1;
  private customMusicListeners = new Set<(snap: CustomMusicSnapshot) => void>();
  private radioAutoPauseListener: (() => void) | null = null;

  private menuGrooveAudio: HTMLAudioElement | null = null;
  private menuMusicActive = false;
  private menuGrooveNeedsGesture = false;
  private menuGrooveFailed = false;
  private menuGrooveFadeTimerId: number | null = null;

  constructor(autoPreload = true) {
    if (autoPreload && typeof window !== 'undefined' && typeof fetch === 'function') {
      this.preloadSamples();
    }
  }

  public setOnRadioAutoPaused(cb: (() => void) | null): void {
    this.radioAutoPauseListener = cb;
  }

  public subscribeCustomMusic(listener: (snap: CustomMusicSnapshot) => void): () => void {
    this.customMusicListeners.add(listener);
    listener(this.getCustomMusicSnapshot());
    return () => {
      this.customMusicListeners.delete(listener);
    };
  }

  public getCustomMusicSnapshot(): CustomMusicSnapshot {
    return {
      tracks: this.customTracks.map((t) => ({ ...t })),
      currentIndex: this.customTracks.length > 0 ? this.customTrackIndex : -1,
      isPlaying: this.customMusicPlaying && this.customTracks.length > 0,
      volume: this.customMusicVolume,
    };
  }

  private emitCustomMusicState(): void {
    const snap = this.getCustomMusicSnapshot();
    this.customMusicListeners.forEach((fn) => fn(snap));
  }

  private ensureCustomAudioElement(): HTMLAudioElement | null {
    if (this.disposed || typeof Audio === 'undefined') return null;
    if (!this.customAudio) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.volume = this.muted ? 0 : this.customMusicVolume;
      audio.onended = () => {
        if (this.disposed || !this.customMusicPlaying || this.customTracks.length === 0) return;
        const nextIdx = (this.customTrackIndex + 1) % this.customTracks.length;
        this.playCustomTrack(nextIdx);
      };
      this.customAudio = audio;
    }
    return this.customAudio;
  }

  private syncCustomAudioVolume(): void {
    if (this.customAudio) {
      this.customAudio.volume = this.muted ? 0 : this.customMusicVolume;
    }
  }

  public addCustomTracks(items: Array<{ name: string; url: string }>, autoPlayIfIdle = true): void {
    if (items.length === 0 || this.disposed) return;
    const wasEmpty = this.customTracks.length === 0;
    const added: CustomMusicTrack[] = items.map((item) => ({
      id: `custom-track-${this.customTrackSeq++}`,
      name: stripAudioExtension(item.name),
      url: item.url,
    }));
    this.customTracks.push(...added);
    if (wasEmpty) {
      this.customTrackIndex = 0;
    }
    if (autoPlayIfIdle && !this.customMusicPlaying) {
      this.playCustomTrack(wasEmpty ? 0 : this.customTrackIndex);
    } else {
      this.emitCustomMusicState();
    }
  }

  public playCustomTrack(index: number): void {
    if (this.disposed || this.customTracks.length === 0) return;
    const safeIdx = ((index % this.customTracks.length) + this.customTracks.length) % this.customTracks.length;
    this.customTrackIndex = safeIdx;
    const track = this.customTracks[safeIdx];

    // Automatically pause built-in radio stations so custom music never clashes
    const hadRadioOn = this.radioStation !== 'off';
    if (hadRadioOn) {
      this.setRadioStation('off', false);
    }
    this.radioAutoPauseListener?.();

    const audio = this.ensureCustomAudioElement();
    if (audio) {
      if (audio.src !== track.url) {
        audio.src = track.url;
      } else {
        audio.currentTime = 0;
      }
      this.syncCustomAudioVolume();
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore browser autoplay rejection until user interacts
        });
      }
    }
    this.customMusicPlaying = true;
    this.syncMenuGroovePlayback();
    this.emitCustomMusicState();
  }

  public pauseCustomMusic(): void {
    if (this.customAudio) {
      try {
        this.customAudio.pause();
      } catch {
        // ignore
      }
    }
    if (this.customMusicPlaying) {
      this.customMusicPlaying = false;
      this.syncMenuGroovePlayback();
      this.emitCustomMusicState();
    }
  }

  public toggleCustomMusicPlay(): void {
    if (this.customTracks.length === 0) return;
    if (this.customMusicPlaying) {
      this.pauseCustomMusic();
      return;
    }
    const audio = this.ensureCustomAudioElement();
    const track = this.customTracks[this.customTrackIndex] ?? this.customTracks[0];
    if (!track) return;

    // Auto-pause built-in radio before resuming custom music
    if (this.radioStation !== 'off') {
      this.setRadioStation('off', false);
    }
    this.radioAutoPauseListener?.();

    if (audio) {
      if (!audio.src || audio.src !== track.url) {
        audio.src = track.url;
      }
      this.syncCustomAudioVolume();
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    }
    this.customMusicPlaying = true;
    this.syncMenuGroovePlayback();
    this.emitCustomMusicState();
  }

  public nextCustomTrack(): void {
    if (this.customTracks.length === 0) return;
    const nextIdx = (this.customTrackIndex + 1) % this.customTracks.length;
    this.playCustomTrack(nextIdx);
  }

  public removeCustomTrack(id: string): void {
    const idx = this.customTracks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const [removed] = this.customTracks.splice(idx, 1);
    if (removed.url.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(removed.url);
      } catch {
        // ignore
      }
    }

    if (this.customTracks.length === 0) {
      this.customTrackIndex = 0;
      this.customMusicPlaying = false;
      if (this.customAudio) {
        try {
          this.customAudio.pause();
          this.customAudio.removeAttribute('src');
          this.customAudio.load();
        } catch {
          // ignore
        }
      }
      this.syncMenuGroovePlayback();
      this.emitCustomMusicState();
      return;
    }

    if (idx < this.customTrackIndex) {
      this.customTrackIndex -= 1;
      this.emitCustomMusicState();
    } else if (idx === this.customTrackIndex) {
      const nextIdx = this.customTrackIndex % this.customTracks.length;
      if (this.customMusicPlaying) {
        this.playCustomTrack(nextIdx);
      } else {
        this.customTrackIndex = nextIdx;
        if (this.customAudio) {
          this.customAudio.src = this.customTracks[nextIdx].url;
        }
        this.emitCustomMusicState();
      }
    } else {
      this.emitCustomMusicState();
    }
  }

  public setCustomMusicVolume(volume: number): void {
    this.customMusicVolume = Math.max(0, Math.min(1, volume));
    this.syncCustomAudioVolume();
    this.emitCustomMusicState();
  }

  /**
   * Begins background fetching of all configured MP3 URLs immediately (safe before
   * user gesture), and decodes them into AudioBuffers as soon as an AudioContext exists.
   */
  public preloadSamples(): void {
    if (this.preloadStarted || this.disposed || typeof fetch !== 'function') return;
    this.preloadStarted = true;

    const entries = Object.entries(AUDIO_SAMPLE_URLS) as [AudioSampleKey, string][];
    for (const [key, url] of entries) {
      const assetId = SAMPLE_KEY_TO_ASSET_ID[key];
      const cached = assetPreloader.getCachedBuffer(assetId);
      if (cached) {
        this.rawSampleBuffers.set(key, cached);
        if (this.ctx) {
          this.decodeSample(key, cached);
        }
        continue;
      }

      fetch(url, { mode: 'cors' })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((buf) => {
          if (this.disposed) return;
          this.rawSampleBuffers.set(key, buf);
          if (this.ctx) {
            this.decodeSample(key, buf);
          }
        })
        .catch(() => {
          this.failedSamples.add(key);
        });
    }
  }

  /**
   * Fetches and decodes Adam 3omar's two Deltarune-style voice blip tracks into Web Audio
   * AudioBuffers (offline-first via AssetPreloader) for zero-latency typewriter speech.
   */
  public preloadVoiceBlips(): Promise<void> {
    if (this.disposed || !this.ctx) return Promise.resolve();
    if (this.voiceBlipBuffers[0] && this.voiceBlipBuffers[1]) return Promise.resolve();
    if (this.voiceBlipLoadPromise) return this.voiceBlipLoadPromise;

    const ids: ['blip_1', 'blip_2'] = ['blip_1', 'blip_2'];
    this.voiceBlipLoadPromise = Promise.all(
      ids.map(async (id, idx) => {
        try {
          const raw = await assetPreloader.loadArrayBuffer(id);
          if (!raw || this.disposed || !this.ctx) return;
          const decoded = await this.ctx.decodeAudioData(raw.slice(0));
          if (!this.disposed) {
            this.voiceBlipBuffers[idx] = decoded;
          }
        } catch {
          // Graceful fallback to short crisp procedural blip
        }
      }),
    )
      .then(() => undefined)
      .finally(() => {
        this.voiceBlipLoadPromise = null;
      });
    return this.voiceBlipLoadPromise;
  }

  /**
   * Immediately stops and disconnects any currently playing voice blip node so
   * dialogue audio NEVER lingers a millisecond after text finishes or bubble closes.
   */
  public stopVoiceBlip(): void {
    if (this.activeVoiceBlipSource) {
      try {
        this.activeVoiceBlipSource.stop();
      } catch {
        // already stopped
      }
      try {
        this.activeVoiceBlipSource.disconnect();
      } catch {
        // ignore
      }
      this.activeVoiceBlipSource = null;
    }
    if (this.activeVoiceBlipOsc) {
      try {
        this.activeVoiceBlipOsc.stop();
      } catch {
        // already stopped
      }
      try {
        this.activeVoiceBlipOsc.disconnect();
      } catch {
        // ignore
      }
      this.activeVoiceBlipOsc = null;
    }
    if (this.activeVoiceBlipGain) {
      try {
        this.activeVoiceBlipGain.disconnect();
      } catch {
        // ignore
      }
      this.activeVoiceBlipGain = null;
    }
  }

  /**
   * Plays a crisp, tightly-capped single-character voice blip synced with typewriter text.
   * Stops any prior blip before starting so syllables never overlap or drag past text end.
   */
  public playVoiceBlip(playbackRate = 1.0, blipIndex: 0 | 1 = 0): void {
    if (this.muted || this.sfxVolume <= 0.01 || this.disposed) {
      this.stopVoiceBlip();
      return;
    }
    const ctx = this.ensureContext();
    const out = this.sfxMaster;
    if (!ctx || !out || ctx.state !== 'running') return;

    // Hard-stop previous blip before starting the next syllable
    this.stopVoiceBlip();

    const rate = Math.max(0.85, Math.min(1.25, playbackRate));
    const buffer = this.voiceBlipBuffers[blipIndex] ?? this.voiceBlipBuffers[0] ?? this.voiceBlipBuffers[1];
    const now = ctx.currentTime;

    if (buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(rate, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);

      src.connect(gain);
      gain.connect(out);
      this.activeVoiceBlipSource = src;
      this.activeVoiceBlipGain = gain;

      // Sample a short clean 65ms slice (varies slightly inside multi-blip track)
      const maxOffset = Math.max(0, buffer.duration - 0.12);
      const offset = blipIndex === 1 && maxOffset > 0.2 ? Math.random() * Math.min(maxOffset, 1.4) : 0;
      src.onended = () => {
        if (this.activeVoiceBlipSource === src) {
          this.activeVoiceBlipSource = null;
        }
        try {
          src.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      src.start(now, offset, 0.072);
      return;
    }

    // Crisp short procedural voice blip fallback if audio files are still loading / offline
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340 * rate, now);
    osc.frequency.exponentialRampToValueAtTime(260 * rate, now + 0.048);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    osc.connect(gain);
    gain.connect(out);
    this.activeVoiceBlipOsc = osc;
    this.activeVoiceBlipGain = gain;
    osc.onended = () => {
      if (this.activeVoiceBlipOsc === osc) {
        this.activeVoiceBlipOsc = null;
      }
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + 0.055);
  }

  private decodeAllFetchedSamples(): void {
    if (!this.ctx || this.disposed) return;
    for (const [key, raw] of this.rawSampleBuffers.entries()) {
      if (
        !this.decodedSamples.has(key) &&
        !this.decodingSamples.has(key) &&
        !this.failedSamples.has(key)
      ) {
        this.decodeSample(key, raw);
      }
    }
  }

  private decodeSample(key: AudioSampleKey, raw: ArrayBuffer): void {
    const ctx = this.ctx;
    if (!ctx || this.disposed || this.decodingSamples.has(key) || this.decodedSamples.has(key)) {
      return;
    }
    this.decodingSamples.add(key);

    // Clone the ArrayBuffer because decodeAudioData detaches the passed buffer
    const copy = raw.slice(0);
    ctx
      .decodeAudioData(copy)
      .then((audioBuffer) => {
        this.decodingSamples.delete(key);
        if (this.disposed) return;
        this.decodedSamples.set(key, audioBuffer);
        if (key === 'ambience' || key === 'sizzle_loop' || key === 'playLiquidPourTick') {
          const bounds = computeSeamlessLoopBounds(
            audioBuffer.getChannelData(0),
            audioBuffer.sampleRate,
          );
          this.decodedLoopBounds.set(key, bounds);
        }
        this.onSampleDecoded(key);
      })
      .catch(() => {
        this.decodingSamples.delete(key);
        this.failedSamples.add(key);
      });
  }

  private onSampleDecoded(key: AudioSampleKey): void {
    if (this.disposed || !this.ctx) return;
    if (key === 'ambience' && this.ambienceActive && !this.muted && this.ambienceVolume > 0.01) {
      this.startAmbienceNodes();
    } else if (key === 'sizzle_loop' && this.sizzleActive && !this.muted && this.sfxVolume > 0.01) {
      this.setSizzleLoop(true);
    }
  }

  private registerIngredientSfx(
    category: 'pickle' | 'ingredient',
    sources: Array<Pick<AudioScheduledSourceNode, 'stop' | 'disconnect' | 'onended'>>,
    disconnectables: Array<{ disconnect?: () => void }>,
    primaryEndSource?: Pick<AudioScheduledSourceNode, 'stop' | 'disconnect' | 'onended'>,
  ): void {
    const entry = { category, sources, disconnectables };
    this.activeIngredientSfx.add(entry);
    const cleanup = () => {
      if (!this.activeIngredientSfx.has(entry)) return;
      this.activeIngredientSfx.delete(entry);
      for (const s of sources) {
        try {
          (s as { disconnect?: () => void }).disconnect?.();
        } catch {
          // ignore
        }
      }
      for (const n of disconnectables) {
        try {
          n.disconnect?.();
        } catch {
          // ignore
        }
      }
    };
    const endTarget = primaryEndSource ?? sources[sources.length - 1];
    if (endTarget) {
      endTarget.onended = cleanup;
    }
  }

  public stopPickleSfx(): void {
    this.stopIngredientSfx('pickle');
  }

  public stopIngredientSfx(category?: 'pickle' | 'ingredient'): void {
    for (const entry of Array.from(this.activeIngredientSfx)) {
      if (category && entry.category !== category) continue;
      this.activeIngredientSfx.delete(entry);
      for (const src of entry.sources) {
        try {
          src.onended = null;
          src.stop();
        } catch {
          // already stopped
        }
        try {
          (src as { disconnect?: () => void }).disconnect?.();
        } catch {
          // ignore
        }
      }
      for (const node of entry.disconnectables) {
        try {
          node.disconnect?.();
        } catch {
          // ignore
        }
      }
    }

    if (!category || category === 'ingredient') {
      if (this.pourStopTimerId !== null) {
        window.clearTimeout(this.pourStopTimerId);
        this.pourStopTimerId = null;
      }
      if (this.pourLoopGain && this.ctx) {
        try {
          this.pourLoopGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
        } catch {
          // ignore
        }
      }
      if (this.pourLoopSource) {
        try {
          this.pourLoopSource.stop();
        } catch {
          // ignore
        }
        try {
          this.pourLoopSource.disconnect();
        } catch {
          // ignore
        }
        this.pourLoopSource = null;
      }
      if (this.pourLoopGain) {
        try {
          this.pourLoopGain.disconnect();
        } catch {
          // ignore
        }
        this.pourLoopGain = null;
      }
    }
  }

  private playSampleOneShot(
    key: AudioSampleKey,
    options: {
      bus?: 'sfx' | 'ambience';
      gain?: number;
      playbackRate?: number;
      maxDuration?: number;
      lowpassHz?: number;
      category?: 'pickle' | 'ingredient';
    } = {},
  ): boolean {
    const buffer = this.decodedSamples.get(key);
    if (!buffer) return false;
    const ctx = this.ensureContext();
    const out = options.bus === 'ambience' ? this.ambienceMaster : this.sfxMaster;
    if (!ctx || !out) return false;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = false;
    if (typeof options.playbackRate === 'number') {
      src.playbackRate.setValueAtTime(options.playbackRate, now);
    }

    const gainNode = ctx.createGain();
    const peakGain = options.gain ?? 0.65;
    gainNode.gain.setValueAtTime(peakGain, now);

    let lp: BiquadFilterNode | null = null;
    if (options.lowpassHz) {
      lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(options.lowpassHz, now);
      src.connect(lp);
      lp.connect(gainNode);
    } else {
      src.connect(gainNode);
    }
    gainNode.connect(out);

    const disconnectables: Array<{ disconnect?: () => void }> = [gainNode];
    if (lp) disconnectables.push(lp);

    if (options.category) {
      this.registerIngredientSfx(options.category, [src], disconnectables, src);
    } else {
      src.onended = () => {
        try {
          src.disconnect();
          gainNode.disconnect();
        } catch {
          // ignore
        }
      };
    }

    const rate = options.playbackRate ?? 1;
    const naturalDur = buffer.duration / Math.max(0.25, rate);
    if (typeof options.maxDuration === 'number' && options.maxDuration < naturalDur) {
      const fadeStart = Math.max(0.02, options.maxDuration - 0.05);
      gainNode.gain.setValueAtTime(peakGain, now + fadeStart);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + options.maxDuration);
      src.start(now, 0, options.maxDuration * rate + 0.02);
    } else {
      src.start(now);
    }
    return true;
  }

  public getLoadedSampleKeys(): AudioSampleKey[] {
    return Array.from(this.decodedSamples.keys());
  }

  public getFailedSampleKeys(): AudioSampleKey[] {
    return Array.from(this.failedSamples.keys());
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.disposed) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.sfxMaster = this.ctx.createGain();
      this.sfxMaster.gain.value = this.muted ? 0 : this.sfxVolume;
      this.sfxMaster.connect(this.ctx.destination);

      this.ambienceMaster = this.ctx.createGain();
      this.ambienceMaster.gain.value = this.muted ? 0 : this.ambienceVolume;
      this.ambienceMaster.connect(this.ctx.destination);

      this.radioMaster = this.ctx.createGain();
      this.radioMaster.gain.value = this.muted ? 0 : this.radioVolume;
      this.radioMaster.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.pinkNoiseBuffer && this.ctx) {
      this.pinkNoiseBuffer = this.buildPinkNoiseBuffer(this.ctx, 3);
    }
    if (!this.brownNoiseBuffer && this.ctx) {
      this.brownNoiseBuffer = this.buildBrownNoiseBuffer(this.ctx, 4);
    }

    this.preloadSamples();
    this.decodeAllFetchedSamples();
    this.preloadVoiceBlips();

    return this.ctx;
  }

  private buildPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private buildBrownNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      out[i] = Math.max(-1, Math.min(1, last * 3.4));
    }
    return buffer;
  }

  private updateMasterGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxMaster) {
      this.sfxMaster.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.03);
    }
    if (this.ambienceMaster) {
      this.ambienceMaster.gain.setTargetAtTime(this.muted ? 0 : this.ambienceVolume, now, 0.06);
    }
    if (this.radioMaster) {
      this.radioMaster.gain.setTargetAtTime(this.muted ? 0 : this.radioVolume, now, 0.06);
    }
  }

  public setKebdaTrackEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.kebdaTrackEnabled === next) return;
    this.kebdaTrackEnabled = next;
    if (this.radioStation === 'shaabi') {
      this.setRadioStation('shaabi', false);
    }
  }

  public isKebdaTrackPlaying(): boolean {
    return (
      this.radioStation === 'shaabi' &&
      this.kebdaTrackEnabled &&
      !this.kebdaTrackFailed &&
      Boolean(this.kebdaRadioAudio) &&
      !this.kebdaRadioAudio!.paused
    );
  }

  private isStreamedStation(station: RadioStation): station is StreamedRadioStation {
    return (
      station === 'shaabi' ||
      station === 'om_kolthom' ||
      station === 'george_wasoof' ||
      station === 'el_hob'
    );
  }

  private ensureStreamedRadioAudio(station: StreamedRadioStation): HTMLAudioElement | null {
    if (this.disposed || typeof Audio === 'undefined') return null;
    if (station === 'shaabi' && this.kebdaRadioAudio) {
      return this.kebdaRadioAudio;
    }
    const existing = this.radioTrackAudios.get(station);
    if (existing) return existing;

    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = true;
    audio.crossOrigin = 'anonymous';
    const cachedBlob = assetPreloader.getCachedBlobUrl(RADIO_STATION_ASSET_IDS[station]);
    audio.src = cachedBlob || RADIO_STATION_TRACK_URLS[station];
    audio.volume = this.muted ? 0 : this.radioVolume;
    audio.onerror = () => {
      if (this.disposed) return;
      this.failedRadioStations.add(station);
      if (station === 'shaabi') {
        this.kebdaTrackFailed = true;
      }
      if (this.radioStation === station && this.radioTimerId === null) {
        this.startRadioLoop();
      }
    };
    this.radioTrackAudios.set(station, audio);
    if (station === 'shaabi') {
      this.kebdaRadioAudio = audio;
    }
    return audio;
  }

  private syncKebdaRadioVolume(): void {
    const vol = this.muted ? 0 : this.radioVolume;
    if (this.kebdaRadioAudio) {
      this.kebdaRadioAudio.volume = vol;
    }
    this.radioTrackAudios.forEach((audio) => {
      audio.volume = vol;
    });
  }

  private stopKebdaRadioAudio(): void {
    if (this.kebdaRadioAudio) {
      try {
        this.kebdaRadioAudio.pause();
      } catch {
        // ignore
      }
    }
    this.radioTrackAudios.forEach((audio) => {
      try {
        audio.pause();
      } catch {
        // ignore
      }
    });
  }

  private clearMenuGrooveFade(): void {
    if (this.menuGrooveFadeTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.menuGrooveFadeTimerId);
      this.menuGrooveFadeTimerId = null;
    }
  }

  public getMenuGrooveVolume(): number {
    return computeMenuGrooveVolume(this.muted, this.radioVolume);
  }

  public isMenuMusicPlaying(): boolean {
    return Boolean(
      this.menuMusicActive &&
        this.menuGrooveAudio &&
        !this.menuGrooveAudio.paused &&
        !this.muted &&
        !this.menuGrooveFailed,
    );
  }

  private ensureMenuGrooveAudio(): HTMLAudioElement | null {
    if (this.disposed || typeof Audio === 'undefined') return null;
    if (this.menuGrooveAudio) return this.menuGrooveAudio;

    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = true;
    const cachedBlob = assetPreloader.getCachedBlobUrl('menu_groove');
    const localUrl = MENU_GROOVE_TRACK_URL;
    const remoteUrl = MENU_GROOVE_REMOTE_URL;
    let triedRemote = false;

    audio.onerror = () => {
      if (this.disposed) return;
      if (!triedRemote && remoteUrl && audio.src !== remoteUrl) {
        triedRemote = true;
        audio.crossOrigin = 'anonymous';
        audio.src = remoteUrl;
        if (this.menuMusicActive && this.getMenuGrooveVolume() > 0 && !this.customMusicPlaying) {
          const p = audio.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              this.menuGrooveNeedsGesture = true;
            });
          }
        }
        return;
      }
      this.menuGrooveFailed = true;
    };

    audio.src = cachedBlob || localUrl;
    audio.volume = this.getMenuGrooveVolume();
    this.menuGrooveAudio = audio;
    void assetPreloader.loadArrayBuffer('menu_groove');
    return audio;
  }

  private startMenuGroovePlayback(): void {
    if (
      this.disposed ||
      !this.menuMusicActive ||
      this.menuGrooveFailed ||
      this.customMusicPlaying ||
      this.radioStation !== 'off'
    ) {
      return;
    }
    const targetVol = this.getMenuGrooveVolume();
    if (targetVol <= 0) return;

    this.clearMenuGrooveFade();
    const audio = this.ensureMenuGrooveAudio();
    if (!audio) return;

    audio.loop = true;
    audio.volume = targetVol;
    if (!audio.paused) {
      this.menuGrooveNeedsGesture = false;
      return;
    }
    try {
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.menuGrooveNeedsGesture = false;
        }).catch(() => {
          this.menuGrooveNeedsGesture = true;
        });
      }
    } catch {
      this.menuGrooveNeedsGesture = true;
    }
  }

  private fadeOutMenuGroove(): void {
    const audio = this.menuGrooveAudio;
    if (!audio) return;
    this.clearMenuGrooveFade();
    try {
      audio.volume = 0;
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // ignore
    }
  }

  private syncMenuGroovePlayback(): void {
    const shouldBeAudible =
      this.menuMusicActive &&
      !this.muted &&
      !this.menuGrooveFailed &&
      !this.customMusicPlaying &&
      this.radioStation === 'off' &&
      this.getMenuGrooveVolume() > 0;

    if (!shouldBeAudible) {
      if (this.menuGrooveAudio) {
        this.menuGrooveAudio.volume = this.getMenuGrooveVolume();
        if (!this.menuMusicActive) {
          this.fadeOutMenuGroove();
        } else {
          try {
            this.menuGrooveAudio.pause();
          } catch {
            // ignore
          }
        }
      }
      return;
    }

    if (this.menuGrooveAudio) {
      this.menuGrooveAudio.volume = this.getMenuGrooveVolume();
    }
    this.startMenuGroovePlayback();
  }

  /**
   * Controls soft looping playback of `Market Menu Groove.mp3` while on the
   * Main Menu / Mode Select screen, fading out smoothly when entering gameplay.
   */
  public setMenuMusicActive(active: boolean): void {
    const next = Boolean(active);
    if (this.menuMusicActive === next) {
      if (next && this.menuGrooveNeedsGesture) {
        this.startMenuGroovePlayback();
      }
      return;
    }
    this.menuMusicActive = next;
    this.syncMenuGroovePlayback();
  }

  public unlock(): void {
    this.ensureContext();
    if (this.menuMusicActive) {
      this.syncMenuGroovePlayback();
    }
    if (this.ambienceActive && !this.muted && this.ambienceVolume > 0.01) {
      this.startAmbienceNodes();
    }
    if (this.sizzleActive && !this.muted && this.sfxVolume > 0.01) {
      this.setSizzleLoop(true);
    }
    if (this.radioStation !== 'off') {
      if (
        this.isStreamedStation(this.radioStation) &&
        (this.radioStation !== 'shaabi' || this.kebdaTrackEnabled) &&
        !this.failedRadioStations.has(this.radioStation) &&
        !(this.radioStation === 'shaabi' && this.kebdaTrackFailed)
      ) {
        this.startStreamedRadioTrack(this.radioStation);
      } else if (this.radioTimerId === null) {
        this.startRadioLoop();
      }
    }
  }

  public setVolumes(
    sfxVolume: number,
    ambienceVolume: number,
    radioVolume?: number,
    customMusicVolume?: number,
  ): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.ambienceVolume = Math.max(0, Math.min(1, ambienceVolume));
    if (typeof radioVolume === 'number') {
      this.radioVolume = Math.max(0, Math.min(1, radioVolume));
      this.syncKebdaRadioVolume();
      this.syncMenuGroovePlayback();
    }
    if (typeof customMusicVolume === 'number') {
      this.customMusicVolume = Math.max(0, Math.min(1, customMusicVolume));
      this.syncCustomAudioVolume();
    }
    this.updateMasterGains();
    if (this.ambienceActive && this.ambienceVolume > 0.01 && !this.muted && this.ctx) {
      this.startAmbienceNodes();
    }
    if (this.sizzleActive && this.sfxVolume > 0.01 && !this.muted && this.ctx) {
      this.setSizzleLoop(true);
    }
    if (this.sfxVolume <= 0.01) {
      this.stopLiquidPourLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateMasterGains();
    this.syncCustomAudioVolume();
    this.syncKebdaRadioVolume();
    this.syncMenuGroovePlayback();
    if (muted) {
      this.stopLiquidPourLoop();
      this.stopIngredientSfx();
      this.stopVoiceBlip();
    } else if (this.ctx) {
      if (this.ambienceActive && this.ambienceVolume > 0.01) {
        this.startAmbienceNodes();
      }
      if (this.sizzleActive && this.sfxVolume > 0.01) {
        this.setSizzleLoop(true);
      }
    }
  }

  private getSfxOut(): GainNode | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxMaster) return null;
    return this.sfxMaster;
  }

  private startStreamedRadioTrack(station: StreamedRadioStation): void {
    const audio = this.ensureStreamedRadioAudio(station);
    if (!audio) {
      this.startRadioLoop();
      return;
    }
    audio.loop = true;
    audio.volume = this.muted ? 0 : this.radioVolume;
    try {
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Autoplay blocked before gesture; unlock() will resume seamlessly
        });
      }
    } catch {
      this.failedRadioStations.add(station);
      if (station === 'shaabi') this.kebdaTrackFailed = true;
      this.startRadioLoop();
    }
  }

  /**
   * Expanded Egyptian Cart Radio:
   * - 'shaabi': Yahia Ibrahem's "تراك الكبدة 🎵" (Afroto - Kebda MP3, falls back to Maqsum synth)
   * - 'om_kolthom': Jana's Classic Station (أم كلثوم 🎶)
   * - 'george_wasoof': Jana's Classic Station (جورج وسوف 🎶)
   * - 'el_hob': Jana's Classic Station (الحب مالي بيتنا 🎶)
   * - 'chill' (سهرة هادية): Warm lo-fi night electric piano chords
   * - 'off' (مطفي)
   */
  public setRadioStation(station: RadioStation, withStatic = true): void {
    this.radioStation = station;
    if (this.radioTimerId !== null) {
      window.clearInterval(this.radioTimerId);
      this.radioTimerId = null;
    }
    this.stopKebdaRadioAudio();
    if (station !== 'off' && this.customMusicPlaying) {
      // Prevent built-in radio and custom user music from clashing
      this.pauseCustomMusic();
    }
    this.syncMenuGroovePlayback();
    if (withStatic) {
      this.playRadioStatic();
    }
    this.radioStep = 0;
    if (
      this.isStreamedStation(station) &&
      (station !== 'shaabi' || this.kebdaTrackEnabled) &&
      !this.failedRadioStations.has(station) &&
      !(station === 'shaabi' && this.kebdaTrackFailed)
    ) {
      this.startStreamedRadioTrack(station);
    } else if (station !== 'off') {
      this.ensureContext();
      this.startRadioLoop();
    }
  }

  public playRadioStatic(): void {
    if (this.muted || (this.sfxVolume <= 0.01 && this.radioVolume <= 0.01)) return;
    const ctx = this.ensureContext();
    const out = this.radioMaster ?? this.sfxMaster;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.pinkNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(3600, now + 0.14);
    bp.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    noise.start(now, Math.random() * 1.5, 0.24);
  }

  private startRadioLoop(): void {
    if (this.radioTimerId !== null) return;
    const stepMs = this.radioStation === 'shaabi' ? 210 : 540;
    this.radioTimerId = window.setInterval(() => {
      if (this.muted || this.radioVolume <= 0.01 || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      if (this.radioStation === 'shaabi') {
        this.playShaabiBeatStep(this.radioStep);
      } else if (this.radioStation === 'chill') {
        this.playChillLofiStep(this.radioStep);
      }
      this.radioStep = (this.radioStep + 1) % 16;
    }, stepMs);
  }

  private playShaabiBeatStep(step: number): void {
    const ctx = this.ctx;
    const out = this.radioMaster;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;
    const now = ctx.currentTime;

    // Classic Egyptian Maqsum pattern (8-step): D - T - - T D - T -
    const s = step % 8;
    const isDum = s === 0 || s === 4;
    const isTak = s === 1 || s === 3 || s === 6;

    if (isDum) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.14);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    if (isTak) {
      const n = ctx.createBufferSource();
      n.buffer = this.pinkNoiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2600;
      f.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      n.connect(f);
      f.connect(g);
      g.connect(out);
      n.start(now, Math.random(), 0.075);
    }

    // Warm Hijaz Oud-style plucked riff (D4, Eb4, F#4, G4, A4, Bb4)
    const melody: (number | null)[] = [
      293.66, null, 311.13, 369.99, 392.0, null, 369.99, 311.13,
      293.66, 369.99, 440.0, null, 392.0, 369.99, 311.13, null,
    ];
    const freq = melody[step];
    if (freq) {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now);
      lp.frequency.exponentialRampToValueAtTime(480, now + 0.18);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  private playChillLofiStep(step: number): void {
    const ctx = this.ctx;
    const out = this.radioMaster;
    if (!ctx || !out) return;
    const now = ctx.currentTime;

    // Warm night lo-fi chord changes every 4 steps
    if (step % 4 === 0) {
      const chords = [
        [220, 261.63, 329.63, 392.0], // Am7
        [174.61, 220, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 349.23], // G7
        [164.81, 196.0, 246.94, 293.66], // Em7
      ];
      const chord = chords[Math.floor(step / 4) % chords.length];
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        lp.type = 'lowpass';
        lp.frequency.value = 950;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.032, now + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 1.9);
      });
    }
  }

  /**
   * Gentle Cairo street ambience bed: plays the real street market MP3 loop when loaded,
   * automatically falling back to the warm low-pass brown-noise bed until ready.
   */
  public setAmbienceActive(active: boolean): void {
    this.ambienceActive = active;
    if (!active) {
      if (this.ambienceGain && this.ctx) {
        this.ambienceGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      if (this.ambienceSampleGain && this.ctx) {
        this.ambienceSampleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      if (this.ambienceTimerId !== null) {
        window.clearTimeout(this.ambienceTimerId);
        this.ambienceTimerId = null;
      }
      this.stopLiquidPourLoop();
      this.setFlyBuzz(false);
      return;
    }

    if (this.ctx) {
      this.startAmbienceNodes();
    }
  }

  private startAmbienceNodes(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambienceMaster) return;

    const sampleBuf = this.decodedSamples.get('ambience');
    if (sampleBuf) {
      // Fade down procedural fallback bed if it was running while the MP3 loaded
      if (this.ambienceGain) {
        this.ambienceGain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      }
      if (!this.ambienceSampleSource) {
        const src = ctx.createBufferSource();
        src.buffer = sampleBuf;
        src.loop = true;
        const bounds = this.decodedLoopBounds.get('ambience');
        if (bounds) {
          src.loopStart = bounds.loopStart;
          src.loopEnd = bounds.loopEnd;
        }
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(gain);
        gain.connect(this.ambienceMaster);
        src.start(0, bounds ? bounds.loopStart : 0);
        this.ambienceSampleSource = src;
        this.ambienceSampleGain = gain;
      }
      if (this.ambienceSampleGain) {
        this.ambienceSampleGain.gain.setTargetAtTime(0.45, ctx.currentTime, 0.35);
      }
    } else if (this.brownNoiseBuffer) {
      if (!this.ambienceSource) {
        const src = ctx.createBufferSource();
        src.buffer = this.brownNoiseBuffer;
        src.loop = true;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 340;
        lowpass.Q.value = 0.6;

        const humHighpass = ctx.createBiquadFilter();
        humHighpass.type = 'highpass';
        humHighpass.frequency.value = 65;

        const gain = ctx.createGain();
        gain.gain.value = 0;

        src.connect(lowpass);
        lowpass.connect(humHighpass);
        humHighpass.connect(gain);
        gain.connect(this.ambienceMaster);
        src.start();

        this.ambienceSource = src;
        this.ambienceGain = gain;
      }

      if (this.ambienceGain) {
        this.ambienceGain.gain.setTargetAtTime(0.11, ctx.currentTime, 0.4);
      }
    }

    if (this.ambienceTimerId === null) {
      this.scheduleDistantStreetAccent();
    }
  }

  private scheduleDistantStreetAccent(): void {
    if (!this.ambienceActive) return;
    const delayMs = 9500 + Math.random() * 11000;
    this.ambienceTimerId = window.setTimeout(() => {
      this.ambienceTimerId = null;
      if (!this.ambienceActive) return;
      if (!this.muted && this.ambienceVolume > 0.03 && this.ctx && this.ctx.state === 'running') {
        this.playDistantTukTukHorn();
      }
      this.scheduleDistantStreetAccent();
    }, delayMs);
  }

  public playDistantTukTukHorn(): void {
    if (this.muted || this.ambienceVolume <= 0.02) return;
    const ctx = this.ctx;
    if (!ctx || !this.ambienceMaster || ctx.state !== 'running') return;
    if (
      this.playSampleOneShot('playDistantTukTukHorn', {
        bus: 'ambience',
        gain: 0.28,
        playbackRate: 0.95 + Math.random() * 0.1,
        lowpassHz: 2600,
      })
    ) {
      return;
    }

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 920;
    filter.Q.value = 2.4;
    filter.connect(this.ambienceMaster);

    [0, 0.14].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = idx === 0 ? 520 : 545;
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(0.032, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.095);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
  }

  /**
   * Subtle continuous buzzing sound while flies hover near the food.
   */
  public setFlyBuzz(active: boolean): void {
    if (!active) {
      if (this.flyGain && this.ctx) {
        this.flyGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;
    if (!this.flyOsc) {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 215;
      bp.type = 'bandpass';
      bp.frequency.value = 840;
      bp.Q.value = 4.0;
      gain.gain.value = 0;
      osc.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      osc.start();
      this.flyOsc = osc;
      this.flyGain = gain;
    }
    if (this.flyGain) {
      this.flyGain.gain.setTargetAtTime(0.045, ctx.currentTime, 0.08);
    }
  }

  public setSizzleLoop(active: boolean): void {
    this.sizzleActive = active;
    if (!active) {
      if (this.sizzleGain && this.ctx) {
        this.sizzleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      }
      if (this.sizzleSampleGain && this.ctx) {
        this.sizzleSampleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const sampleBuf = this.decodedSamples.get('sizzle_loop');
    if (sampleBuf) {
      // Fade down procedural sizzle fallback if it was active before the MP3 decoded
      if (this.sizzleGain) {
        this.sizzleGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      }
      if (!this.sizzleSampleSource) {
        const src = ctx.createBufferSource();
        src.buffer = sampleBuf;
        src.loop = true;
        const bounds = this.decodedLoopBounds.get('sizzle_loop');
        if (bounds) {
          src.loopStart = bounds.loopStart;
          src.loopEnd = bounds.loopEnd;
        }
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(gain);
        gain.connect(out);
        src.start(0, bounds ? bounds.loopStart : 0);
        this.sizzleSampleSource = src;
        this.sizzleSampleGain = gain;
      }
      if (this.sizzleSampleGain) {
        this.sizzleSampleGain.gain.setTargetAtTime(0.36, ctx.currentTime, 0.12);
      }
      return;
    }

    if (!this.pinkNoiseBuffer) return;

    if (!this.sizzleSource) {
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3250;
      filter.Q.value = 0.85;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 1.8;
      lfoGain.gain.value = 950;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      const gain = ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start();

      this.sizzleSource = src;
      this.sizzleFilter = filter;
      this.sizzleLfo = lfo;
      this.sizzleGain = gain;
    }

    if (this.sizzleGain) {
      this.sizzleGain.gain.setTargetAtTime(0.11, ctx.currentTime, 0.1);
    }
  }

  public playBreadPop(): void {
    if (this.pourStopTimerId !== null) {
      this.stopLiquidPourLoop();
    }
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.brownNoiseBuffer) return;

    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    const thump = ctx.createOscillator();
    const thumpFilter = ctx.createBiquadFilter();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(165 * jitter, now);
    thump.frequency.exponentialRampToValueAtTime(72 * jitter, now + 0.085);
    thumpFilter.type = 'lowpass';
    thumpFilter.frequency.value = 250;
    thumpGain.gain.setValueAtTime(0.001, now);
    thumpGain.gain.linearRampToValueAtTime(0.24, now + 0.01);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    thump.connect(thumpFilter);
    thumpFilter.connect(thumpGain);
    thumpGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.11);

    const rustle = ctx.createBufferSource();
    rustle.buffer = this.brownNoiseBuffer;
    rustle.loop = false;
    const rFilter = ctx.createBiquadFilter();
    rFilter.type = 'bandpass';
    rFilter.frequency.value = 780;
    rFilter.Q.value = 1.1;
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.001, now);
    rGain.gain.linearRampToValueAtTime(0.16, now + 0.018);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    rustle.connect(rFilter);
    rFilter.connect(rGain);
    rGain.connect(out);
    this.registerIngredientSfx(
      'ingredient',
      [thump, rustle],
      [thumpFilter, thumpGain, rFilter, rGain],
      rustle,
    );
    rustle.start(now, Math.random() * 1.5, 0.1);
  }

  public playScoopMeat(complete = false): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const pingGain = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(1800 * jitter, now);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(2900 * jitter, now);
    modGain.gain.setValueAtTime(520, now);
    modGain.gain.exponentialRampToValueAtTime(10, now + 0.055);

    pingGain.gain.setValueAtTime(0.001, now);
    pingGain.gain.linearRampToValueAtTime(0.13, now + 0.004);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(pingGain);
    pingGain.connect(out);
    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 0.075);
    mod.stop(now + 0.075);

    const overtone = ctx.createOscillator();
    const overGain = ctx.createGain();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(2900 * jitter, now);
    overGain.gain.setValueAtTime(0.065, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    overtone.connect(overGain);
    overGain.connect(out);
    overtone.start(now);
    overtone.stop(now + 0.07);

    const sear = ctx.createBufferSource();
    sear.buffer = this.pinkNoiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    filter.Q.value = 1.2;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.15, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    sear.connect(filter);
    filter.connect(sGain);
    sGain.connect(out);
    sear.start(now, Math.random() * 1.5, 0.16);

    if (complete) {
      const ping2 = ctx.createOscillator();
      const p2Gain = ctx.createGain();
      ping2.type = 'sine';
      ping2.frequency.setValueAtTime(2280, now + 0.065);
      p2Gain.gain.setValueAtTime(0.08, now + 0.065);
      p2Gain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
      ping2.connect(p2Gain);
      p2Gain.connect(out);
      ping2.start(now + 0.065);
      ping2.stop(now + 0.16);
    }
  }

  public playCoolerSlide(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.pinkNoiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(2200, now + 0.16);
    f.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    n.connect(f);
    f.connect(g);
    g.connect(out);
    n.start(now, Math.random(), 0.2);
  }

  public playSodaPopFizz(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    if (
      this.playSampleOneShot('playSodaPopFizz', {
        gain: 0.68,
        playbackRate: 0.97 + Math.random() * 0.07,
        maxDuration: 0.65,
        category: 'ingredient',
      })
    ) {
      return;
    }
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    // Cap metal pop
    const pop = ctx.createOscillator();
    const pg = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(420, now);
    pop.frequency.exponentialRampToValueAtTime(1400, now + 0.035);
    pg.gain.setValueAtTime(0.24, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    pop.connect(pg);
    pg.connect(out);
    pop.start(now);
    pop.stop(now + 0.06);

    // Crisp "psssht" carbonation fizz
    const fizz = ctx.createBufferSource();
    fizz.buffer = this.pinkNoiseBuffer;
    fizz.loop = false;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4600;
    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.001, now + 0.03);
    fg.gain.linearRampToValueAtTime(0.24, now + 0.06);
    fg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    fizz.connect(hp);
    hp.connect(fg);
    fg.connect(out);
    this.registerIngredientSfx('ingredient', [pop, fizz], [pg, hp, fg], fizz);
    fizz.start(now + 0.03, Math.random(), 0.35);
  }

  public stopLiquidPourLoop(): void {
    if (this.pourStopTimerId !== null) {
      window.clearTimeout(this.pourStopTimerId);
      this.pourStopTimerId = null;
    }
    if (this.pourLoopGain && this.ctx) {
      this.pourLoopGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.045);
    }
  }

  public playLiquidPourTick(fillRatio: number): void {
    if (this.muted || this.sfxVolume <= 0.01) {
      this.stopLiquidPourLoop();
      return;
    }

    const sampleBuf = this.decodedSamples.get('playLiquidPourTick');
    if (sampleBuf) {
      const out = this.getSfxOut();
      const ctx = this.ctx;
      if (!ctx || !out) return;

      if (!this.pourLoopSource) {
        const src = ctx.createBufferSource();
        src.buffer = sampleBuf;
        src.loop = true;
        const bounds = this.decodedLoopBounds.get('playLiquidPourTick');
        if (bounds) {
          src.loopStart = bounds.loopStart;
          src.loopEnd = bounds.loopEnd;
        }
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(gain);
        gain.connect(out);
        src.start(0, bounds ? bounds.loopStart : 0);
        this.pourLoopSource = src;
        this.pourLoopGain = gain;
      }

      const now = ctx.currentTime;
      const clampedFill = Math.max(0, Math.min(1, fillRatio));
      // Subtle pitch rise as the cup fills while seamlessly looping the real pour sample
      this.pourLoopSource.playbackRate.setTargetAtTime(0.94 + clampedFill * 0.24, now, 0.06);
      if (this.pourLoopGain) {
        this.pourLoopGain.gain.setTargetAtTime(0.55, now, 0.04);
      }

      // Auto-fade out cleanly as soon as the player stops holding pour
      if (this.pourStopTimerId !== null) {
        window.clearTimeout(this.pourStopTimerId);
      }
      this.pourStopTimerId = window.setTimeout(() => {
        this.pourStopTimerId = null;
        this.stopLiquidPourLoop();
      }, 220);
      return;
    }

    const nowMs = performance.now();
    if (nowMs - this.lastPourTick < 95) return;
    this.lastPourTick = nowMs;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.pinkNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    // Rising pitch as cup fills!
    bp.frequency.value = 650 + Math.min(1, fillRatio) * 1150;
    bp.Q.value = 4.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(now, Math.random(), 0.12);
  }

  public playSpillSplash(): void {
    this.stopLiquidPourLoop();
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.pinkNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.28);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(now, Math.random(), 0.32);
  }

  public playKnifeSlice(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    if (
      this.playSampleOneShot('playKnifeSlice', {
        gain: 0.72,
        playbackRate: 0.96 + Math.random() * 0.1,
        maxDuration: 0.45,
        category: 'ingredient',
      })
    ) {
      return;
    }
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    // Crisp crispy-bread crunch + metallic knife slice
    const n = ctx.createBufferSource();
    n.buffer = this.pinkNoiseBuffer;
    n.loop = false;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3400, now);
    hp.frequency.exponentialRampToValueAtTime(1400, now + 0.16);
    hp.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    n.connect(hp);
    hp.connect(g);
    g.connect(out);
    this.registerIngredientSfx('ingredient', [n], [hp, g], n);
    n.start(now, Math.random(), 0.2);
  }

  public playLightSwitchClick(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;
    const now = ctx.currentTime;
    [0, 0.025].forEach((off, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 1400 : 2100, now + off);
      osc.frequency.exponentialRampToValueAtTime(360, now + off + 0.02);
      g.gain.setValueAtTime(0.24, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.03);
      osc.connect(g);
      g.connect(out);
      osc.start(now + off);
      osc.stop(now + off + 0.035);
    });
  }

  public playFlySwat(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.brownNoiseBuffer) return;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.brownNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.09);
    bp.frequency.exponentialRampToValueAtTime(320, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(now, Math.random(), 0.22);
  }

  public playPhoneRing(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;
    const now = ctx.currentTime;
    [0, 0.22].forEach((off) => {
      [440, 480].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + off);
        g.gain.setValueAtTime(0.09, now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.16);
        osc.connect(g);
        g.connect(out);
        osc.start(now + off);
        osc.stop(now + off + 0.18);
      });
    });
  }

  public playRaidSiren(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;
    const now = ctx.currentTime;
    [0, 0.26].forEach((off) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now + off);
      osc.frequency.linearRampToValueAtTime(920, now + off + 0.18);
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      g.gain.setValueAtTime(0.14, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.22);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(now + off);
      osc.stop(now + off + 0.24);
    });
  }

  public playSpicyWhoosh(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.pinkNoiseBuffer;
    n.loop = false;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(5200, now + 0.22);
    bp.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    this.registerIngredientSfx('ingredient', [n], [bp, g], n);
    n.start(now, Math.random(), 0.28);
  }

  public playVeggieCrunch(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.pinkNoiseBuffer;
    noise.loop = false;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.09);
    filter.Q.value = 2.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    this.registerIngredientSfx('ingredient', [noise], [filter, gain], noise);
    noise.start(now, Math.random(), 0.11);
  }

  public playBagRustle(): void {
    this.stopPickleSfx();
    if (this.muted || this.sfxVolume <= 0.01) return;
    if (
      this.playSampleOneShot('playBagRustle', {
        gain: 0.62,
        playbackRate: 0.94 + Math.random() * 0.14,
        maxDuration: 0.65,
        category: 'pickle',
      })
    ) {
      return;
    }
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const sources: AudioBufferSourceNode[] = [];
    const disconnectables: AudioNode[] = [];
    [0, 0.045].forEach((offset) => {
      const noise = ctx.createBufferSource();
      noise.buffer = this.pinkNoiseBuffer!;
      noise.loop = false;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 4600 + offset * 8000;
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.18, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.085);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      sources.push(noise);
      disconnectables.push(filter, gain);
      noise.start(now + offset, Math.random(), 0.1);
    });
    this.registerIngredientSfx('pickle', sources, disconnectables, sources[sources.length - 1]);
  }

  public playPickleScoop(): void {
    this.stopPickleSfx();
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const plop = ctx.createOscillator();
    const pGain = ctx.createGain();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(260, now);
    plop.frequency.exponentialRampToValueAtTime(580, now + 0.065);
    pGain.gain.setValueAtTime(0.14, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    plop.connect(pGain);
    pGain.connect(out);
    plop.start(now);
    plop.stop(now + 0.1);

    const splash = ctx.createBufferSource();
    splash.buffer = this.pinkNoiseBuffer;
    splash.loop = false;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + 0.09);
    filter.Q.value = 3.2;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.16, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    splash.connect(filter);
    filter.connect(sGain);
    sGain.connect(out);
    this.registerIngredientSfx('pickle', [plop, splash], [pGain, filter, sGain], splash);
    splash.start(now, Math.random(), 0.11);
  }

  public playTahinaSquish(continuousTick = false): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const nowMs = performance.now();
    const hasSample = this.decodedSamples.has('playTahinaSquish');
    const minInterval = hasSample ? 220 : 105;
    if (continuousTick && nowMs - this.lastTahinaTick < minInterval) return;
    this.lastTahinaTick = nowMs;

    if (
      hasSample &&
      this.playSampleOneShot('playTahinaSquish', {
        gain: continuousTick ? 0.52 : 0.65,
        playbackRate: 0.94 + Math.random() * 0.12,
        maxDuration: continuousTick ? 0.36 : 0.55,
        category: 'ingredient',
      })
    ) {
      return;
    }

    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const dur = continuousTick ? 0.11 : 0.14;

    const noise = ctx.createBufferSource();
    noise.buffer = this.pinkNoiseBuffer;
    noise.loop = false;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 6.5;
    filter.frequency.setValueAtTime(400, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + dur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(continuousTick ? 0.22 : 0.3, now + 0.02);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.02);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    this.registerIngredientSfx('ingredient', [noise], [filter, nGain], noise);
    noise.start(now, Math.random() * 1.5, dur + 0.04);
  }

  public playRawSizzleBurst(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    if (
      this.playSampleOneShot('playRawSizzleBurst', {
        gain: 0.65,
        playbackRate: 0.95 + Math.random() * 0.1,
        maxDuration: 0.55,
        category: 'ingredient',
      })
    ) {
      return;
    }
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.pinkNoiseBuffer;
    noise.loop = false;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(4300, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.45);
    filter.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    const sources: AudioBufferSourceNode[] = [noise];
    const disconnectables: AudioNode[] = [filter, gain];
    noise.start(now, Math.random(), 0.5);

    for (let i = 0; i < 4; i += 1) {
      const t = now + 0.04 + Math.random() * 0.34;
      const pop = ctx.createBufferSource();
      pop.buffer = this.pinkNoiseBuffer;
      pop.loop = false;
      const pf = ctx.createBiquadFilter();
      pf.type = 'highpass';
      pf.frequency.value = 5200;
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.18, t);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      pop.connect(pf);
      pf.connect(pg);
      pg.connect(out);
      sources.push(pop);
      disconnectables.push(pf, pg);
      pop.start(t, Math.random() * 2, 0.025);
    }
    this.registerIngredientSfx('ingredient', sources, disconnectables, noise);
  }

  public playSpiceShake(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const sources: AudioBufferSourceNode[] = [];
    const disconnectables: AudioNode[] = [];
    for (let i = 0; i < 3; i += 1) {
      const t = now + i * 0.075;
      const noise = ctx.createBufferSource();
      noise.buffer = this.pinkNoiseBuffer;
      noise.loop = false;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 5400;
      filter.Q.value = 1.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      sources.push(noise);
      disconnectables.push(filter, gain);
      noise.start(t, Math.random() * 2, 0.06);
    }
    this.registerIngredientSfx('ingredient', sources, disconnectables, sources[sources.length - 1]);
  }

  public playPyrosolSpray(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.pinkNoiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3400, now);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(6200, now);
    bp.frequency.exponentialRampToValueAtTime(4600, now + 0.36);
    bp.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.035);
    gain.gain.setValueAtTime(0.28, now + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    noise.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    noise.start(now, Math.random() * 2, 0.42);
  }

  public playCookDoneBell(): void {
    this.stopLiquidPourLoop();
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    [1318.5, 2637, 3951].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.11 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.42 / (idx * 0.5 + 1));
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.46);
    });
  }

  public playChaChing(combo = 1): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const boost = Math.min(1.16, 1 + (combo - 1) * 0.03);
    if (
      this.playSampleOneShot('playChaChing', {
        gain: 0.62,
        playbackRate: boost,
      })
    ) {
      return;
    }
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const coins = [
      { delay: 0.0, f1: 3200 * boost, f2: 4800 * boost, amp: 0.13 },
      { delay: 0.055, f1: 3420 * boost, f2: 5120 * boost, amp: 0.11 },
      { delay: 0.11, f1: 3680 * boost, f2: 5460 * boost, amp: 0.085 },
    ];

    coins.forEach(({ delay, f1, f2, amp }) => {
      const t = now + delay;
      [f1, f2].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(idx === 0 ? amp : amp * 0.6, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + (idx === 0 ? 0.24 : 0.16));
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    });
  }

  public playWrongBuzz(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(112, now + 0.22);
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playDiscardThud(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.13);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playStirClack(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    [0, 0.075].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 1850 : 2450, now + offset);
      osc.frequency.exponentialRampToValueAtTime(1250, now + offset + 0.055);
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });

    const noise = ctx.createBufferSource();
    noise.buffer = this.pinkNoiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now, Math.random(), 0.22);
  }

  public playBurnAlarm(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.pinkNoiseBuffer) return;

    const now = ctx.currentTime;
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.pinkNoiseBuffer;
    const hf = ctx.createBiquadFilter();
    hf.type = 'highpass';
    hf.frequency.value = 3600;
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.18, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    hiss.connect(hf);
    hf.connect(hg);
    hg.connect(out);
    hiss.start(now, Math.random(), 0.24);

    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now + offset);
      osc.frequency.exponentialRampToValueAtTime(660, now + offset + 0.09);
      gain.gain.setValueAtTime(0.09, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.11);
    });
  }

  public playGasClang(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    [320, 615, 1180].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.18);
      gain.gain.setValueAtTime(0.16 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19 / (i * 0.4 + 1));
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.2);
    });
  }

  public playGasIgnite(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out || !this.brownNoiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.brownNoiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(860, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.38);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now, Math.random(), 0.44);
  }

  public playPowerDown(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.46);
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playPowerUp(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.25);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playHypeFanfare(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((freq, i) => {
      const t = now + i * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playFanfare(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playAzizaWhooshBonk(hit = true): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    // Fast cartoon wooden whoosh
    if (this.pinkNoiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.pinkNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1850, now + 0.14);
      bp.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      n.connect(bp);
      bp.connect(g);
      g.connect(out);
      n.start(now, Math.random(), 0.18);
    }

    if (hit) {
      // Satisfying comic wooden BONK + coin shimmer!
      const tBonk = now + 0.13;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, tBonk);
      osc.frequency.exponentialRampToValueAtTime(115, tBonk + 0.16);
      g.gain.setValueAtTime(0.32, tBonk);
      g.gain.exponentialRampToValueAtTime(0.001, tBonk + 0.19);
      osc.connect(g);
      g.connect(out);
      osc.start(tBonk);
      osc.stop(tBonk + 0.21);

      // Cartoon stars sparkle chime
      [987.77, 1318.51, 1567.98].forEach((f, idx) => {
        const ts = tBonk + 0.08 + idx * 0.05;
        const sOsc = ctx.createOscillator();
        const sGain = ctx.createGain();
        sOsc.type = 'sine';
        sOsc.frequency.setValueAtTime(f, ts);
        sGain.gain.setValueAtTime(0.11, ts);
        sGain.gain.exponentialRampToValueAtTime(0.001, ts + 0.16);
        sOsc.connect(sGain);
        sGain.connect(out);
        sOsc.start(ts);
        sOsc.stop(ts + 0.18);
      });
    }
  }

  public playDogBark(friendly = false): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const count = friendly ? 2 : 1;
    for (let i = 0; i < count; i += 1) {
      const t = now + i * 0.16;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const fStart = friendly ? 440 : 280;
      const fPeak = friendly ? 620 : 380;
      const fEnd = friendly ? 340 : 190;
      osc.frequency.setValueAtTime(fStart, t);
      osc.frequency.exponentialRampToValueAtTime(fPeak, t + 0.035);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t + 0.12);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = friendly ? 1400 : 980;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  public playTaxCollectorStamp(): void {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const out = this.getSfxOut();
    const ctx = this.ctx;
    if (!ctx || !out) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.11);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.ambienceTimerId !== null) {
      window.clearTimeout(this.ambienceTimerId);
      this.ambienceTimerId = null;
    }
    if (this.radioTimerId !== null) {
      window.clearInterval(this.radioTimerId);
      this.radioTimerId = null;
    }
    if (this.pourStopTimerId !== null) {
      window.clearTimeout(this.pourStopTimerId);
      this.pourStopTimerId = null;
    }
    [
      this.sizzleSource,
      this.sizzleLfo,
      this.sizzleSampleSource,
      this.ambienceSource,
      this.ambienceSampleSource,
      this.pourLoopSource,
      this.flyOsc,
    ].forEach((node) => {
      if (node) {
        try {
          node.stop();
        } catch {
          // ignore
        }
      }
    });
    this.sizzleSource = null;
    this.sizzleLfo = null;
    this.sizzleSampleSource = null;
    this.sizzleSampleGain = null;
    this.ambienceSource = null;
    this.ambienceSampleSource = null;
    this.ambienceSampleGain = null;
    this.pourLoopSource = null;
    this.pourLoopGain = null;
    this.flyOsc = null;
    this.stopIngredientSfx();
    this.stopVoiceBlip();
    this.voiceBlipBuffers = [null, null];
    this.radioTrackAudios.forEach((audio) => {
      try {
        audio.pause();
        audio.onerror = null;
        audio.removeAttribute('src');
      } catch {
        // ignore
      }
    });
    this.radioTrackAudios.clear();
    if (this.kebdaRadioAudio) {
      try {
        this.kebdaRadioAudio.pause();
        this.kebdaRadioAudio.onerror = null;
        this.kebdaRadioAudio.removeAttribute('src');
      } catch {
        // ignore
      }
      this.kebdaRadioAudio = null;
    }
    this.clearMenuGrooveFade();
    if (this.menuGrooveAudio) {
      try {
        this.menuGrooveAudio.pause();
        this.menuGrooveAudio.onerror = null;
        this.menuGrooveAudio.removeAttribute('src');
      } catch {
        // ignore
      }
      this.menuGrooveAudio = null;
    }
    if (this.customAudio) {
      try {
        this.customAudio.pause();
        this.customAudio.onended = null;
        this.customAudio.removeAttribute('src');
      } catch {
        // ignore
      }
      this.customAudio = null;
    }
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      this.customTracks.forEach((track) => {
        if (track.url.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(track.url);
          } catch {
            // ignore
          }
        }
      });
    }
    this.customTracks = [];
    this.customMusicPlaying = false;
    this.customMusicListeners.clear();
    this.radioAutoPauseListener = null;
    this.rawSampleBuffers.clear();
    this.decodedSamples.clear();
    this.decodedLoopBounds.clear();
    this.decodingSamples.clear();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
