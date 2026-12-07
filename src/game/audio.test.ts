import test from 'node:test';
import assert from 'node:assert/strict';
import { assetPreloader } from './assetPreloader';
import {
  AUDIO_SAMPLE_URLS,
  AudioSampleKey,
  computeMenuGrooveVolume,
  computeSeamlessLoopBounds,
  KEBDA_RADIO_TRACK_URL,
  MENU_GROOVE_REMOTE_URL,
  MENU_GROOVE_TRACK_URL,
  RADIO_STATION_TRACK_URLS,
  SoundEngine,
  stripAudioExtension,
  VOICE_BLIP_URLS,
} from './audio';

class FakeAudioParam {
  value = 0;
  lastTarget: number | null = null;
  setValueAtTime(v: number) {
    this.value = v;
  }
  linearRampToValueAtTime(v: number) {
    this.value = v;
  }
  exponentialRampToValueAtTime(v: number) {
    this.value = v;
  }
  setTargetAtTime(v: number) {
    this.value = v;
    this.lastTarget = v;
  }
}

class FakeGainNode {
  gain = new FakeAudioParam();
  connections: unknown[] = [];
  disconnected = false;
  connect(dest: unknown) {
    this.connections.push(dest);
  }
  disconnect() {
    this.disconnected = true;
  }
}

class FakeBiquadFilterNode {
  type = 'lowpass';
  frequency = new FakeAudioParam();
  Q = new FakeAudioParam();
  connections: unknown[] = [];
  connect(dest: unknown) {
    this.connections.push(dest);
  }
}

class FakeBufferSourceNode {
  buffer: FakeAudioBuffer | null = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  playbackRate = new FakeAudioParam();
  started = false;
  stopped = false;
  disconnected = false;
  onended: (() => void) | null = null;
  connections: unknown[] = [];
  connect(dest: unknown) {
    this.connections.push(dest);
  }
  disconnect() {
    this.disconnected = true;
  }
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}

class FakeOscillatorNode {
  type = 'sine';
  frequency = new FakeAudioParam();
  started = false;
  stopped = false;
  connections: unknown[] = [];
  connect(dest: unknown) {
    this.connections.push(dest);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}

class FakeAudioBuffer {
  readonly sampleRate: number;
  readonly length: number;
  readonly duration: number;
  private data: Float32Array;

  constructor(length: number, sampleRate: number, data?: Float32Array) {
    this.length = length;
    this.sampleRate = sampleRate;
    this.duration = length / sampleRate;
    this.data = data ?? new Float32Array(length);
  }

  getChannelData() {
    return this.data;
  }
}

class FakeAudioContext {
  state: AudioContextState = 'running';
  currentTime = 1;
  sampleRate = 44100;
  destination = { kind: 'destination' };
  createdSources: FakeBufferSourceNode[] = [];
  createdOscillators: FakeOscillatorNode[] = [];
  createdGains: FakeGainNode[] = [];
  decodeFailKeys = new Set<number>();

  createGain() {
    const g = new FakeGainNode();
    this.createdGains.push(g);
    return g;
  }
  createBiquadFilter() {
    return new FakeBiquadFilterNode();
  }
  createBufferSource() {
    const s = new FakeBufferSourceNode();
    this.createdSources.push(s);
    return s;
  }
  createOscillator() {
    const o = new FakeOscillatorNode();
    this.createdOscillators.push(o);
    return o;
  }
  createBuffer(_channels: number, length: number, sampleRate: number) {
    return new FakeAudioBuffer(length, sampleRate);
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  close() {
    this.state = 'closed';
    return Promise.resolve();
  }
  decodeAudioData(buf: ArrayBuffer) {
    const view = new Uint8Array(buf);
    if (view.length === 0 || this.decodeFailKeys.has(view[0])) {
      return Promise.reject(new Error('decode failed'));
    }
    const sampleRate = 1000;
    const data = new Float32Array(2000);
    // Simulate 50ms MP3 padding silence at start/end
    for (let i = 50; i < 1950; i += 1) {
      data[i] = 0.5;
    }
    return Promise.resolve(new FakeAudioBuffer(data.length, sampleRate, data));
  }
}

test('AUDIO_SAMPLE_URLS registers all 10 exact MP3 URLs', () => {
  const expected: Record<AudioSampleKey, string> = {
    ambience:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/busy%20street%20market%20ambience.mp3',
    sizzle_loop:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/meat%20sizzling%20pan%20loop.mp3',
    playDistantTukTukHorn:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/car%20horn%20short%20beep.mp3',
    playChaChing:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/cash%20register%20cha%20ching.mp3',
    playRawSizzleBurst:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/hot%20pan%20sizzle%20burst.mp3',
    playKnifeSlice:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/knife%20chopping%20crispy%20bread.mp3',
    playBagRustle:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/plastic%20bag%20rustle.mp3',
    playLiquidPourTick:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/pouring%20water%20glass.mp3',
    playTahinaSquish:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/Sauce%20Packet%20Sound%20Effect.mp3',
    playSodaPopFizz:
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/soda%20bottle%20open%20fizz.mp3',
  };

  assert.deepEqual(AUDIO_SAMPLE_URLS, expected);
  assert.equal(Object.keys(AUDIO_SAMPLE_URLS).length, 10);
});

test('computeSeamlessLoopBounds trims MP3 padding silence and guards silent buffers', () => {
  const sr = 1000;
  const padded = new Float32Array(2000);
  for (let i = 60; i < 1920; i += 1) {
    padded[i] = 0.25;
  }
  const bounds = computeSeamlessLoopBounds(padded, sr);
  assert.ok(bounds.loopStart >= 0.06 && bounds.loopStart <= 0.08);
  assert.ok(bounds.loopEnd <= 1.92 && bounds.loopEnd >= 1.9);

  const silent = new Float32Array(1000);
  const fallback = computeSeamlessLoopBounds(silent, sr);
  assert.deepEqual(fallback, { loopStart: 0, loopEnd: 1 });
});

test('SoundEngine preloads MP3s, loops ambience/sizzle/pour seamlessly, and falls back when a URL fails', async () => {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origFetch = globalThis.fetch;

  let lastCtx: FakeAudioContext | null = null;
  const fakeWindow = {
    AudioContext: class extends FakeAudioContext {
      constructor() {
        super();
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        lastCtx = this;
      }
    },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  };

  const fetchedUrls: string[] = [];
  (globalThis as unknown as { window: unknown }).window = fakeWindow;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    fetchedUrls.push(url);
    if (url.includes('soda%20bottle%20open%20fizz.mp3')) {
      return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) } as Response;
    }
    const bytes = new Uint8Array([1, 2, 3, 4]);
    return { ok: true, status: 200, arrayBuffer: async () => bytes.buffer } as Response;
  }) as typeof fetch;

  try {
    const engine = new SoundEngine(true);
    assert.equal(fetchedUrls.length, 10, 'should fetch all 10 MP3 URLs immediately');

    // Unlock creates AudioContext & decodes fetched buffers
    engine.unlock();
    await new Promise((r) => setTimeout(r, 30));

    const ctx = lastCtx as FakeAudioContext | null;
    assert.ok(ctx, 'AudioContext should be instantiated');
    const loaded = engine.getLoadedSampleKeys();
    const failed = engine.getFailedSampleKeys();
    assert.equal(loaded.length, 9);
    assert.deepEqual(failed, ['playSodaPopFizz']);

    // Verify master volume sliders update master GainNodes
    const [sfxMaster, ambienceMaster] = ctx.createdGains;
    engine.setVolumes(0.6, 0.35, 0.25);
    assert.equal(sfxMaster.gain.value, 0.6);
    assert.equal(ambienceMaster.gain.value, 0.35);

    // Start ambience & sizzle loops -> should use looped real sample buffers with trimmed loop bounds
    engine.setAmbienceActive(true);
    engine.setSizzleLoop(true);

    const loopedSources = ctx.createdSources.filter((s) => s.loop && s.started);
    assert.equal(loopedSources.length, 2);
    for (const src of loopedSources) {
      assert.ok(src.loopStart > 0 && src.loopEnd < 2, 'MP3 padding should be trimmed for seamless loop');
    }

    // Liquid pour tick -> creates 1 seamless loop source and rises in playbackRate across ticks
    engine.playLiquidPourTick(0.2);
    const pourSourcesAfter1 = ctx.createdSources.filter((s) => s.loop && s.started);
    assert.equal(pourSourcesAfter1.length, 3);
    const pourSource = pourSourcesAfter1[2];
    const rateLow = pourSource.playbackRate.value;

    engine.playLiquidPourTick(0.9);
    const pourSourcesAfter2 = ctx.createdSources.filter((s) => s.loop && s.started);
    assert.equal(pourSourcesAfter2.length, 3, 'holding pour reuses the seamless loop without stacking sources');
    assert.ok(pourSource.playbackRate.value > rateLow, 'pour pitch should rise with fillRatio');

    // Spill immediately stops pour loop
    engine.playSpillSplash();
    const pourGain = pourSource.connections[0] as FakeGainNode;
    assert.equal(pourGain.gain.lastTarget, 0);

    // One-shot real samples play via BufferSource (no oscillator needed for ChaChing/KnifeSlice/BagRustle/etc.)
    const oscBefore = ctx.createdOscillators.length;
    const srcBefore = ctx.createdSources.length;
    engine.playChaChing(3);
    engine.playKnifeSlice();
    engine.playBagRustle();
    engine.playRawSizzleBurst();
    engine.playTahinaSquish(false);
    engine.playDistantTukTukHorn();
    assert.equal(ctx.createdSources.length, srcBefore + 6);
    assert.equal(ctx.createdOscillators.length, oscBefore);

    // Failed URL (playSodaPopFizz) gracefully falls back to procedural Web Audio synth (oscillator + fizz buffer)
    const oscBeforeFallback = ctx.createdOscillators.length;
    engine.playSodaPopFizz();
    assert.ok(
      ctx.createdOscillators.length > oscBeforeFallback,
      'failed MP3 sample must fall back to synthesized sound',
    );

    // Mute silences masters
    engine.setMuted(true);
    assert.equal(sfxMaster.gain.value, 0);
    assert.equal(ambienceMaster.gain.value, 0);

    engine.dispose();
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
    globalThis.fetch = origFetch;
  }
});

class FakeHtmlAudio {
  src = '';
  preload = '';
  crossOrigin: string | null = null;
  loop = false;
  volume = 1;
  currentTime = 0;
  paused = true;
  playCount = 0;
  pauseCount = 0;
  loadCount = 0;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;

  play() {
    this.paused = false;
    this.playCount += 1;
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
    this.pauseCount += 1;
  }

  removeAttribute(attr: string) {
    if (attr === 'src') {
      this.src = '';
    }
  }

  load() {
    this.loadCount += 1;
  }
}

test('stripAudioExtension cleans common audio file extensions and handles empty names', () => {
  assert.equal(stripAudioExtension('Amr Diab - Tamally Maak.mp3'), 'Amr Diab - Tamally Maak');
  assert.equal(stripAudioExtension('Mahraganat_2025.WAV'), 'Mahraganat_2025');
  assert.equal(stripAudioExtension('  track.m4a  '), 'track');
  assert.equal(stripAudioExtension('   '), 'أغنية مخصصة');
});

test('SoundEngine custom music player manages playlist, looping, volume/mute, and pauses built-in radio', () => {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origAudio = (globalThis as unknown as { Audio?: unknown }).Audio;
  const origRevoke = URL.revokeObjectURL;

  const createdAudios: FakeHtmlAudio[] = [];
  const revokedUrls: string[] = [];

  (globalThis as unknown as { window: unknown }).window = {
    AudioContext: FakeAudioContext,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  };
  (globalThis as unknown as { Audio: unknown }).Audio = class extends FakeHtmlAudio {
    constructor() {
      super();
      createdAudios.push(this);
    }
  };
  URL.revokeObjectURL = (url: string) => {
    revokedUrls.push(url);
  };

  try {
    const engine = new SoundEngine(false);
    let radioAutoPausedCount = 0;
    engine.setOnRadioAutoPaused(() => {
      radioAutoPausedCount += 1;
    });

    // Turn on built-in radio first (Yahia's Kebda Track plays on 'shaabi')
    engine.unlock();
    engine.setRadioStation('shaabi', false);
    const kebdaRadioAudio = createdAudios.find((a) => a.src === KEBDA_RADIO_TRACK_URL);
    assert.ok(kebdaRadioAudio, 'shaabi radio station should start Kebda MP3 track when enabled');
    assert.equal(kebdaRadioAudio.loop, true);
    assert.equal(kebdaRadioAudio.paused, false);

    // Add 2 custom tracks -> should auto-play track 0 and auto-pause built-in radio
    engine.addCustomTracks([
      { name: 'Song One.mp3', url: 'blob:track-1' },
      { name: 'Song Two.wav', url: 'blob:track-2' },
    ]);

    const audio = createdAudios.find((a) => a.src === 'blob:track-1');
    assert.ok(audio, 'custom music player must create an HTMLAudioElement for custom tracks');
    assert.equal(kebdaRadioAudio.paused, true, 'Kebda radio track must pause when custom music plays');
    let snap = engine.getCustomMusicSnapshot();
    assert.equal(snap.tracks.length, 2);
    assert.equal(snap.tracks[0].name, 'Song One');
    assert.equal(snap.tracks[1].name, 'Song Two');
    assert.equal(snap.currentIndex, 0);
    assert.equal(snap.isPlaying, true);
    assert.equal(audio.src, 'blob:track-1');
    assert.equal(audio.paused, false);
    assert.ok(radioAutoPausedCount >= 1, 'playing custom music must notify radio auto-pause listener');

    // Dedicated volume & mute control
    engine.setCustomMusicVolume(0.4);
    assert.equal(audio.volume, 0.4);
    engine.setMuted(true);
    assert.equal(audio.volume, 0);
    engine.setMuted(false);
    assert.equal(audio.volume, 0.4);

    // Next track advances and wraps cleanly; onended loops seamlessly
    engine.nextCustomTrack();
    snap = engine.getCustomMusicSnapshot();
    assert.equal(snap.currentIndex, 1);
    assert.equal(audio.src, 'blob:track-2');

    // Simulate track end -> wraps back to track 0
    assert.ok(audio.onended);
    audio.onended();
    snap = engine.getCustomMusicSnapshot();
    assert.equal(snap.currentIndex, 0);
    assert.equal(audio.src, 'blob:track-1');

    // Toggle pause/resume
    engine.toggleCustomMusicPlay();
    assert.equal(engine.getCustomMusicSnapshot().isPlaying, false);
    assert.equal(audio.paused, true);

    engine.toggleCustomMusicPlay();
    assert.equal(engine.getCustomMusicSnapshot().isPlaying, true);
    assert.equal(audio.paused, false);

    // Turning built-in radio back ON automatically pauses custom music so they never clash
    engine.setRadioStation('chill', false);
    assert.equal(engine.getCustomMusicSnapshot().isPlaying, false);
    assert.equal(audio.paused, true);

    // Removing tracks revokes blob URLs and resets cleanly when empty
    const firstId = snap.tracks[0].id;
    const secondId = snap.tracks[1].id;
    engine.removeCustomTrack(firstId);
    assert.deepEqual(revokedUrls, ['blob:track-1']);
    assert.equal(engine.getCustomMusicSnapshot().tracks.length, 1);

    engine.removeCustomTrack(secondId);
    assert.deepEqual(revokedUrls, ['blob:track-1', 'blob:track-2']);
    const emptySnap = engine.getCustomMusicSnapshot();
    assert.equal(emptySnap.tracks.length, 0);
    assert.equal(emptySnap.currentIndex, -1);
    assert.equal(emptySnap.isPlaying, false);

    engine.dispose();
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
    if (origAudio === undefined) {
      delete (globalThis as unknown as { Audio?: unknown }).Audio;
    } else {
      (globalThis as unknown as { Audio: unknown }).Audio = origAudio;
    }
    URL.revokeObjectURL = origRevoke;
  }
});

test('Yahia Kebda Radio Track MP3 loops, syncs volume/mute, falls back when disabled, and community SFX run cleanly', () => {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origAudio = (globalThis as unknown as { Audio?: unknown }).Audio;
  const createdAudios: FakeHtmlAudio[] = [];

  (globalThis as unknown as { window: unknown }).window = {
    AudioContext: FakeAudioContext,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  };
  (globalThis as unknown as { Audio: unknown }).Audio = class extends FakeHtmlAudio {
    constructor() {
      super();
      createdAudios.push(this);
    }
  };

  try {
    assert.equal(
      KEBDA_RADIO_TRACK_URL,
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/AFROTO%20-%20KEBDA%20FT%20ONUY.mp3',
    );
    const engine = new SoundEngine(false);
    engine.unlock();
    engine.setVolumes(0.8, 0.5, 0.6, 0.65);
    engine.setRadioStation('shaabi', false);

    assert.equal(createdAudios.length, 1);
    const trackAudio = createdAudios[0];
    assert.equal(trackAudio.src, KEBDA_RADIO_TRACK_URL);
    assert.equal(trackAudio.loop, true);
    assert.equal(trackAudio.paused, false);
    assert.equal(trackAudio.volume, 0.6);
    assert.equal(engine.isKebdaTrackPlaying(), true);

    // Mute/unmute syncs volume cleanly
    engine.setMuted(true);
    assert.equal(trackAudio.volume, 0);
    engine.setMuted(false);
    assert.equal(trackAudio.volume, 0.6);

    // Toggling Yahia community feature OFF pauses MP3 and falls back to procedural shaabi
    engine.setKebdaTrackEnabled(false);
    assert.equal(trackAudio.paused, true);
    assert.equal(engine.isKebdaTrackPlaying(), false);

    // Re-enabling restarts MP3 cleanly
    engine.setKebdaTrackEnabled(true);
    assert.equal(trackAudio.paused, false);
    assert.equal(engine.isKebdaTrackPlaying(), true);

    // Community SFX synthesize without errors
    engine.playAzizaWhooshBonk(true);
    engine.playAzizaWhooshBonk(false);
    engine.playDogBark(false);
    engine.playDogBark(true);
    engine.playTaxCollectorStamp();

    engine.dispose();
    assert.equal(trackAudio.paused, true);
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
    if (origAudio === undefined) {
      delete (globalThis as unknown as { Audio?: unknown }).Audio;
    } else {
      (globalThis as unknown as { Audio: unknown }).Audio = origAudio;
    }
  }
});

test('Adam 3omar voice blips stop & disconnect immediately and Jana 3 classic radio tracks switch cleanly', async () => {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origAudio = (globalThis as unknown as { Audio?: unknown }).Audio;
  const origFetch = globalThis.fetch;

  let lastCtx: FakeAudioContext | null = null;
  const createdAudios: FakeHtmlAudio[] = [];

  (globalThis as unknown as { window: unknown }).window = {
    AudioContext: class extends FakeAudioContext {
      constructor() {
        super();
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        lastCtx = this;
      }
    },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  };
  (globalThis as unknown as { Audio: unknown }).Audio = class extends FakeHtmlAudio {
    constructor() {
      super();
      createdAudios.push(this);
    }
  };
  globalThis.fetch = (async () => {
    const bytes = new Uint8Array(128);
    bytes.fill(7);
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'audio/mpeg' },
      arrayBuffer: async () => bytes.buffer,
    } as unknown as Response;
  }) as typeof fetch;

  try {
    // Verify exact URLs for Adam 3omar blips & Jana classic stations
    assert.equal(Object.keys(VOICE_BLIP_URLS).length, 2);
    assert.ok(VOICE_BLIP_URLS.blip_1.includes('Flowery%20Deltarune%20Voice%20Blip.mp3'));
    assert.ok(VOICE_BLIP_URLS.blip_2.includes('Flowery%20Dialogue%20Blips.mp3'));
    assert.ok(RADIO_STATION_TRACK_URLS.om_kolthom.includes('om%20kolthom.mp3'));
    assert.ok(RADIO_STATION_TRACK_URLS.george_wasoof.includes('geoarge%20wasoof.mp3'));
    assert.ok(RADIO_STATION_TRACK_URLS.el_hob.includes('el%20hob%20mali%20betna.mp3'));

    assetPreloader.resetCache();
    const engine = new SoundEngine(false);
    engine.unlock();
    await engine.preloadVoiceBlips();

    const ctx = lastCtx as FakeAudioContext | null;
    assert.ok(ctx);

    // Play a voice blip at custom customer pitch (1.12) and immediately stop it
    const srcBefore = ctx.createdSources.length;
    engine.playVoiceBlip(1.12, 0);
    assert.equal(ctx.createdSources.length, srcBefore + 1);
    const blipSrc = ctx.createdSources[ctx.createdSources.length - 1];
    assert.equal(blipSrc.started, true);
    assert.ok(Math.abs(blipSrc.playbackRate.value - 1.12) < 1e-6);

    engine.stopVoiceBlip();
    assert.equal(blipSrc.stopped, true, 'voice blip must immediately stop on stopVoiceBlip()');
    assert.equal(blipSrc.disconnected, true, 'voice blip must immediately disconnect on stopVoiceBlip()');

    // Switch through Jana's 3 classic radio stations and verify each plays cleanly while pausing the prior track
    engine.setRadioStation('om_kolthom', false);
    const omAudio = createdAudios.find((a) => a.src === RADIO_STATION_TRACK_URLS.om_kolthom);
    assert.ok(omAudio);
    assert.equal(omAudio.paused, false);

    engine.setRadioStation('george_wasoof', false);
    const georgeAudio = createdAudios.find((a) => a.src === RADIO_STATION_TRACK_URLS.george_wasoof);
    assert.ok(georgeAudio);
    assert.equal(omAudio.paused, true);
    assert.equal(georgeAudio.paused, false);

    engine.setRadioStation('el_hob', false);
    const elHobAudio = createdAudios.find((a) => a.src === RADIO_STATION_TRACK_URLS.el_hob);
    assert.ok(elHobAudio);
    assert.equal(georgeAudio.paused, true);
    assert.equal(elHobAudio.paused, false);

    engine.setRadioStation('off', false);
    assert.equal(elHobAudio.paused, true);

    engine.dispose();
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
    if (origAudio === undefined) {
      delete (globalThis as unknown as { Audio?: unknown }).Audio;
    } else {
      (globalThis as unknown as { Audio: unknown }).Audio = origAudio;
    }
    globalThis.fetch = origFetch;
  }
});

test('Market Menu Groove plays softly on loop using local bundled path first, scales volume, falls back to remote if missing, and yields to gameplay/radio', async () => {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origAudio = (globalThis as unknown as { Audio?: unknown }).Audio;
  const createdAudios: FakeHtmlAudio[] = [];

  (globalThis as unknown as { window: unknown }).window = {
    AudioContext: FakeAudioContext,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  };
  (globalThis as unknown as { Audio: unknown }).Audio = class extends FakeHtmlAudio {
    constructor() {
      super();
      createdAudios.push(this);
    }
  };

  let engine: SoundEngine | null = null;
  try {
    assert.equal(MENU_GROOVE_TRACK_URL, './assets/audio/Market-Menu-Groove.mp3');
    assert.equal(
      MENU_GROOVE_REMOTE_URL,
      'https://sqongwsfdsebqtxgoign.supabase.co/storage/v1/object/public/tuktuk/Market%20Menu%20Groove.mp3',
    );
    assert.equal(computeMenuGrooveVolume(true, 0.8), 0);
    assert.equal(computeMenuGrooveVolume(false, 0), 0);
    const defaultVol = computeMenuGrooveVolume(false, 0.55);
    const fullVol = computeMenuGrooveVolume(false, 1);
    assert.ok(defaultVol >= 0.16 && defaultVol <= 0.2, `default volume should be soft (~0.18), got ${defaultVol}`);
    assert.equal(fullVol, 0.22);
    assert.ok(defaultVol < fullVol);

    assetPreloader.resetCache();
    engine = new SoundEngine(false);
    engine.setVolumes(0.85, 0.45, 0.55, 0.65);
    engine.setMenuMusicActive(true);

    const menuAudio = createdAudios.find((a) => a.src === MENU_GROOVE_TRACK_URL);
    assert.ok(menuAudio, 'must create HTMLAudioElement pointing to local offline asset first');
    assert.equal(menuAudio.loop, true);
    assert.equal(menuAudio.paused, false);
    assert.equal(menuAudio.volume, defaultVol);
    assert.equal(engine.isMenuMusicPlaying(), true);

    // Local load failure falls back gracefully to the Supabase remote URL
    assert.ok(menuAudio.onerror);
    menuAudio.onerror();
    assert.equal(menuAudio.src, MENU_GROOVE_REMOTE_URL);
    assert.equal(menuAudio.paused, false);

    // Volume slider + mute toggle update menu groove smoothly
    engine.setVolumes(0.85, 0.45, 1.0, 0.65);
    assert.equal(menuAudio.volume, 0.22);
    engine.setMuted(true);
    assert.equal(menuAudio.volume, 0);
    assert.equal(menuAudio.paused, true);
    engine.setMuted(false);
    assert.equal(menuAudio.volume, 0.22);
    assert.equal(menuAudio.paused, false);

    // Custom music or radio suppresses menu groove without clashing
    engine.addCustomTracks([{ name: 'Custom.mp3', url: 'blob:custom-1' }], true);
    assert.equal(menuAudio.paused, true);
    const customId = engine.getCustomMusicSnapshot().tracks[0].id;
    engine.removeCustomTrack(customId);
    assert.equal(menuAudio.paused, false, 'menu groove resumes cleanly on menu when custom music is removed');

    // Entering gameplay fades out and stops menu groove cleanly
    engine.setMenuMusicActive(false);
    await new Promise((r) => setTimeout(r, 260));
    assert.equal(menuAudio.paused, true);
    assert.equal(engine.isMenuMusicPlaying(), false);
  } finally {
    engine?.dispose();
    if (origWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
    if (origAudio === undefined) {
      delete (globalThis as unknown as { Audio?: unknown }).Audio;
    } else {
      (globalThis as unknown as { Audio: unknown }).Audio = origAudio;
    }
  }
});

test('Pickle bag and ingredient SFX have loop=false and stop immediately on serve/discard cleanup without cutting cha-ching', async () => {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origFetch = globalThis.fetch;

  let lastCtx: FakeAudioContext | null = null;
  (globalThis as unknown as { window: unknown }).window = {
    AudioContext: class extends FakeAudioContext {
      constructor() {
        super();
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        lastCtx = this;
      }
    },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
  };
  globalThis.fetch = (async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    return { ok: true, status: 200, arrayBuffer: async () => bytes.buffer } as Response;
  }) as typeof fetch;

  try {
    const engine = new SoundEngine(true);
    engine.unlock();
    await new Promise((r) => setTimeout(r, 30));

    const ctx = lastCtx as FakeAudioContext | null;
    assert.ok(ctx);

    // Trigger pickle bag rustle + pickle scoop + tahina + spices + pour
    engine.playBagRustle();
    const bagSrc = ctx.createdSources[ctx.createdSources.length - 1];
    assert.equal(bagSrc.loop, false, 'pickle bag one-shot must never loop');
    assert.equal(bagSrc.stopped, false);

    // Opening another pickle rustle stops prior pickle SFX cleanly
    engine.playPickleScoop();
    assert.equal(bagSrc.stopped, true, 'new pickle sound must stop prior pickle SFX');
    const scoopSplashSrc = ctx.createdSources[ctx.createdSources.length - 1];
    const scoopPlopOsc = ctx.createdOscillators[ctx.createdOscillators.length - 1];
    assert.equal(scoopSplashSrc.loop, false);

    engine.playTahinaSquish(false);
    const tahinaSrc = ctx.createdSources[ctx.createdSources.length - 1];
    assert.equal(tahinaSrc.loop, false);

    engine.playSpiceShake();
    const spiceSrc = ctx.createdSources[ctx.createdSources.length - 1];
    assert.equal(spiceSrc.loop, false);

    engine.playLiquidPourTick(0.5);
    const pourSrc = ctx.createdSources.find((s) => s.loop && s.started);
    assert.ok(pourSrc);

    // Delivering/serving calls stopIngredientSfx(), then plays ChaChing
    engine.stopIngredientSfx();
    assert.equal(scoopSplashSrc.stopped, true);
    assert.equal(scoopSplashSrc.disconnected, true);
    assert.equal(scoopPlopOsc.stopped, true);
    assert.equal(tahinaSrc.stopped, true);
    assert.equal(tahinaSrc.disconnected, true);
    assert.equal(spiceSrc.stopped, true);
    assert.equal(pourSrc.stopped, true);
    assert.equal(pourSrc.disconnected, true);

    // ChaChing played right after serve cleanup remains untouched
    engine.playChaChing(1);
    const chaChingSrc = ctx.createdSources[ctx.createdSources.length - 1];
    assert.equal(chaChingSrc.loop, false);
    assert.equal(chaChingSrc.stopped, false);

    engine.dispose();
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = origWindow;
    }
    globalThis.fetch = origFetch;
  }
});





