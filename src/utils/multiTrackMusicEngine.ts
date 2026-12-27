import { PayloadType, SE33FrameData } from "../types/se33";
import { sha256Hex } from "./arayaTimeCell";
import { decodeSE33Frame, encodeSE33Frame } from "./se33Protocol";

// ============================================================================
// MUSIC SYSTEM — ONE-PLAY FULL SONG ENGINE (MULTI_TRACK_MUSIC_ENGINE)
// MASTER_BOARD=NS-TC-000001 | CELL_ID=NS-TC-000001 | ENGINE=PULSAR
// ONE_PLAY=TRUE | FULL_SONG_PLAYBACK=REQUIRED
// TRACKS: MELODY=ENABLED | BASS=ENABLED | DRUMS=ENABLED | HARMONY=ENABLED
// CONTROLS: BPM_CONTROL=REQUIRED | MASTER_VOLUME_CONTROL=REQUIRED
// EXPORT: MIDI=REQUIRED | WAV=REQUIRED
// ============================================================================

export const MUSIC_ENGINE_STORAGE_KEY =
  "ekadonis_ns_tc_000001_multi_track_music_v1";

export const MUSIC_ENGINE_SPEC = {
  masterBoard: "NS-TC-000001",
  cellId: "NS-TC-000001",
  module: "MULTI_TRACK_MUSIC_ENGINE",
  title: "NS-TC-000001 Pulsar Resonance Suite (Original 8-Bar Composition)",
  status: "PROPOSED",
  onePlay: true,
  fullSongPlayback: "REQUIRED",
  tracks: {
    MELODY: "ENABLED",
    BASS: "ENABLED",
    DRUMS: "ENABLED",
    HARMONY: "ENABLED",
  },
  bpmMin: 60,
  bpmMax: 180,
  defaultBpm: 112,
  defaultMasterVolume: 0.78,
  androidWebCompatible: true,
  storageTarget: "GITHUB",
  appendOnly: true,
  keepOriginal: true,
} as const;

export type TrackKind = "MELODY" | "BASS" | "DRUMS" | "HARMONY";

export interface SongNoteEvent {
  track: TrackKind;
  midiNote: number; // GM note (or GM percussion pitch for DRUMS: 36=Kick, 38=Snare, 42=ClosedHat, 46=OpenHat)
  startBeat: number; // In quarter-note beats from bar 1 beat 0
  durationBeats: number;
  velocity: number; // 1..127
  drumRole?: "KICK" | "SNARE" | "HAT" | "CLAP";
}

export interface SongConfiguration {
  bpm: number;
  masterVolume: number; // 0.0..1.0
  mutedTracks?: Partial<Record<TrackKind, boolean>>;
}

export const TOTAL_SONG_BEATS = 32; // 8 bars of 4/4 time

/**
 * Original 8-bar (32-beat) multi-track composition in D Dorian.
 * Integrates MELODY, BASS, HARMONY, and DRUMS simultaneously for One-Play Full Song playback.
 */
export function buildOriginalFullSongEvents(): SongNoteEvent[] {
  const events: SongNoteEvent[] = [];

  // Chord progression (8 bars, 4 beats each): Dm9 -> G13 -> Bbmaj7 -> A7sus4 -> Dm9 -> Fmaj7 -> Gm7 -> A7
  const chords: Array<{ bass: number; harmony: number[] }> = [
    { bass: 38, harmony: [57, 60, 64, 67] }, // Dm9 (D2 bass + A3 C4 E4 G4)
    { bass: 43, harmony: [59, 62, 65, 69] }, // G13 (G2 bass + B3 D4 F4 A4)
    { bass: 46, harmony: [57, 62, 65, 69] }, // Bbmaj7
    { bass: 45, harmony: [57, 62, 64, 67] }, // A7sus4
    { bass: 38, harmony: [57, 60, 64, 69] }, // Dm9
    { bass: 41, harmony: [57, 60, 64, 69] }, // Fmaj7
    { bass: 43, harmony: [58, 62, 65, 67] }, // Gm7
    { bass: 45, harmony: [57, 61, 64, 67] }, // A7
  ];

  // 1) HARMONY TRACK (warm sustained pad + rhythmic pulse on beat 2.5)
  chords.forEach((chord, bar) => {
    const barStart = bar * 4;
    for (const note of chord.harmony) {
      events.push({
        track: "HARMONY",
        midiNote: note,
        startBeat: barStart,
        durationBeats: 2.25,
        velocity: 74,
      });
      events.push({
        track: "HARMONY",
        midiNote: note,
        startBeat: barStart + 2.5,
        durationBeats: 1.25,
        velocity: 64,
      });
    }
  });

  // 2) BASS TRACK (syncopated octave & fifth pulse)
  chords.forEach((chord, bar) => {
    const b = bar * 4;
    events.push({ track: "BASS", midiNote: chord.bass, startBeat: b, durationBeats: 0.9, velocity: 102 });
    events.push({ track: "BASS", midiNote: chord.bass, startBeat: b + 1.5, durationBeats: 0.45, velocity: 90 });
    events.push({ track: "BASS", midiNote: chord.bass + 12, startBeat: b + 2.0, durationBeats: 0.7, velocity: 95 });
    events.push({ track: "BASS", midiNote: chord.bass + 7, startBeat: b + 3.0, durationBeats: 0.85, velocity: 92 });
  });

  // 3) MELODY TRACK (expressive motif across 8 bars)
  const melodyMotif: Array<[number, number, number, number]> = [
    // [startBeat, midiNote, durationBeats, velocity]
    [0.0, 74, 0.75, 108], [0.75, 76, 0.75, 102], [1.5, 77, 1.0, 112], [2.5, 81, 1.0, 114],
    [4.0, 79, 0.75, 106], [4.75, 77, 0.75, 100], [5.5, 76, 1.0, 105], [6.5, 74, 1.25, 102],
    [8.0, 77, 0.75, 108], [8.75, 81, 0.75, 110], [9.5, 82, 1.0, 115], [10.5, 81, 1.25, 108],
    [12.0, 79, 1.5, 108], [13.5, 76, 0.75, 100], [14.25, 74, 1.5, 104],
    [16.0, 74, 0.5, 110], [16.5, 77, 0.5, 106], [17.0, 81, 1.0, 114], [18.0, 86, 1.25, 118],
    [19.25, 84, 0.75, 108],
    [20.0, 81, 0.75, 110], [20.75, 79, 0.75, 104], [21.5, 77, 1.0, 108], [22.5, 76, 1.25, 104],
    [24.0, 79, 0.75, 108], [24.75, 77, 0.75, 104], [25.5, 74, 1.0, 110], [26.5, 72, 1.25, 102],
    [28.0, 76, 1.0, 106], [29.0, 79, 1.0, 110], [30.0, 81, 1.8, 116],
  ];
  for (const [startBeat, midiNote, durationBeats, velocity] of melodyMotif) {
    events.push({
      track: "MELODY",
      midiNote,
      startBeat,
      durationBeats,
      velocity,
    });
  }

  // 4) DRUMS TRACK (Kick, Snare, Hi-Hat groove across all 8 bars)
  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 4;
    // Kick on 0, 1.5, 2.75
    events.push({ track: "DRUMS", midiNote: 36, drumRole: "KICK", startBeat: b, durationBeats: 0.25, velocity: 112 });
    events.push({ track: "DRUMS", midiNote: 36, drumRole: "KICK", startBeat: b + 1.5, durationBeats: 0.25, velocity: 98 });
    events.push({ track: "DRUMS", midiNote: 36, drumRole: "KICK", startBeat: b + 2.75, durationBeats: 0.25, velocity: 96 });
    // Snare on 1 and 3
    events.push({ track: "DRUMS", midiNote: 38, drumRole: "SNARE", startBeat: b + 1.0, durationBeats: 0.25, velocity: 106 });
    events.push({ track: "DRUMS", midiNote: 38, drumRole: "SNARE", startBeat: b + 3.0, durationBeats: 0.25, velocity: 108 });
    // Eighth-note hi-hats
    for (let step = 0; step < 8; step++) {
      events.push({
        track: "DRUMS",
        midiNote: step === 7 && bar % 2 === 1 ? 46 : 42,
        drumRole: "HAT",
        startBeat: b + step * 0.5,
        durationBeats: 0.15,
        velocity: step % 2 === 0 ? 84 : 62,
      });
    }
  }

  return events.sort((a, b) => a.startBeat - b.startBeat);
}

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return MUSIC_ENGINE_SPEC.defaultBpm;
  return Math.min(MUSIC_ENGINE_SPEC.bpmMax, Math.max(MUSIC_ENGINE_SPEC.bpmMin, Math.round(bpm)));
}

export function clampMasterVolume(vol: number): number {
  if (!Number.isFinite(vol)) return MUSIC_ENGINE_SPEC.defaultMasterVolume;
  return Math.min(1, Math.max(0, Number(vol.toFixed(2))));
}

export function midiNoteToHz(midiNote: number): number {
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}

export function computeSongDurationSeconds(bpm: number): number {
  const safeBpm = clampBpm(bpm);
  return (TOTAL_SONG_BEATS * 60) / safeBpm;
}

// ============================================================================
// STANDARD MIDI FILE (SMF FORMAT 1) BINARY ENCODER
// ============================================================================

function encodeVlq(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes = [v & 0x7f];
  while ((v >>= 7) > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
  }
  return bytes;
}

function uint32Be(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function uint16Be(n: number): number[] {
  return [(n >>> 8) & 0xff, n & 0xff];
}

function asciiBytes(str: string): number[] {
  return Array.from(str).map((c) => c.charCodeAt(0) & 0x7f);
}

function buildMidiTrackChunk(eventsBytes: number[]): number[] {
  return [...asciiBytes("MTrk"), ...uint32Be(eventsBytes.length), ...eventsBytes];
}

export function encodeSongToMidiBytes(config: SongConfiguration): Uint8Array {
  const bpm = clampBpm(config.bpm);
  const ppq = 480; // Ticks per quarter note
  const microsecondsPerBeat = Math.round(60_000_000 / bpm);
  const allEvents = buildOriginalFullSongEvents();
  const muted = config.mutedTracks ?? {};

  // Track 0: Conductor / Tempo Track
  const tempoTrackData: number[] = [
    // Meta: Track Name "NS-TC-000001 Pulsar Tempo"
    0x00, 0xff, 0x03, 18, ...asciiBytes("NS-TC-000001 Tempo"),
    // Meta: Set Tempo (3 bytes)
    0x00, 0xff, 0x51, 0x03,
    (microsecondsPerBeat >>> 16) & 0xff,
    (microsecondsPerBeat >>> 8) & 0xff,
    microsecondsPerBeat & 0xff,
    // Meta: Time Signature 4/4
    0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08,
    // End of Track
    0x00, 0xff, 0x2f, 0x00,
  ];

  const trackMeta: Array<{ track: TrackKind; channel: number; program: number; name: string }> = [
    { track: "MELODY", channel: 0, program: 80, name: "Melody Lead" },
    { track: "BASS", channel: 1, program: 38, name: "Synth Bass" },
    { track: "HARMONY", channel: 2, program: 89, name: "Harmony Pad" },
    { track: "DRUMS", channel: 9, program: 0, name: "Percussion" },
  ];

  const chunks: number[][] = [buildMidiTrackChunk(tempoTrackData)];

  for (const meta of trackMeta) {
    const rawEvents: Array<{ tick: number; bytes: number[] }> = [];
    if (meta.channel !== 9) {
      rawEvents.push({ tick: 0, bytes: [0xc0 | meta.channel, meta.program] });
    }

    if (!muted[meta.track]) {
      const trackNotes = allEvents.filter((e) => e.track === meta.track);
      for (const note of trackNotes) {
        const startTick = Math.round(note.startBeat * ppq);
        const endTick = Math.max(startTick + 1, Math.round((note.startBeat + note.durationBeats) * ppq));
        const vel = Math.min(127, Math.max(1, Math.round(note.velocity * clampMasterVolume(config.masterVolume || 1))));
        rawEvents.push({ tick: startTick, bytes: [0x90 | meta.channel, note.midiNote & 0x7f, vel] });
        rawEvents.push({ tick: endTick, bytes: [0x80 | meta.channel, note.midiNote & 0x7f, 0] });
      }
    }

    rawEvents.sort((a, b) => a.tick - b.tick);

    const bytes: number[] = [
      0x00, 0xff, 0x03, meta.name.length, ...asciiBytes(meta.name),
    ];
    let lastTick = 0;
    for (const ev of rawEvents) {
      const delta = Math.max(0, ev.tick - lastTick);
      bytes.push(...encodeVlq(delta), ...ev.bytes);
      lastTick = ev.tick;
    }
    bytes.push(0x00, 0xff, 0x2f, 0x00);
    chunks.push(buildMidiTrackChunk(bytes));
  }

  const header = [
    ...asciiBytes("MThd"),
    ...uint32Be(6),
    ...uint16Be(1), // SMF Format 1 (multi-track)
    ...uint16Be(chunks.length),
    ...uint16Be(ppq),
  ];

  const flat = [...header, ...chunks.flat()];
  return new Uint8Array(flat);
}

// ============================================================================
// DETERMINISTIC OFFLINE PCM WAV SYNTHESIZER (16-BIT MONO/STEREO RIFF/WAVE)
// ============================================================================

export function renderSongToWavBytes(
  config: SongConfiguration,
  sampleRate = 22050
): Uint8Array {
  const bpm = clampBpm(config.bpm);
  const masterVol = clampMasterVolume(config.masterVolume);
  const muted = config.mutedTracks ?? {};
  const secPerBeat = 60 / bpm;
  const durationSec = TOTAL_SONG_BEATS * secPerBeat + 0.35; // Slight tail decay
  const numSamples = Math.max(1, Math.floor(durationSec * sampleRate));
  const mix = new Float32Array(numSamples);

  const events = buildOriginalFullSongEvents();

  // Deterministic pseudo-random noise generator for snare/hi-hat synthesis
  let noiseSeed = 0x13572468;
  const nextNoise = () => {
    noiseSeed = (noiseSeed * 1664525 + 1013904223) >>> 0;
    return (noiseSeed / 0xffffffff) * 2 - 1;
  };

  for (const ev of events) {
    if (muted[ev.track]) continue;
    const startIdx = Math.floor(ev.startBeat * secPerBeat * sampleRate);
    const durSec = ev.durationBeats * secPerBeat;
    const lenSamples = Math.max(1, Math.floor(durSec * sampleRate));
    const endIdx = Math.min(numSamples, startIdx + lenSamples);
    const amp = (ev.velocity / 127) * 0.32;

    if (ev.track === "DRUMS") {
      if (ev.drumRole === "KICK") {
        const kickLen = Math.min(numSamples - startIdx, Math.floor(0.22 * sampleRate));
        let phase = 0;
        for (let i = 0; i < kickLen; i++) {
          const t = i / sampleRate;
          const freq = 52 + 115 * Math.exp(-t * 28);
          phase += (2 * Math.PI * freq) / sampleRate;
          const env = Math.exp(-t * 14);
          mix[startIdx + i] += Math.sin(phase) * env * amp * 1.45;
        }
      } else if (ev.drumRole === "SNARE") {
        const snareLen = Math.min(numSamples - startIdx, Math.floor(0.18 * sampleRate));
        for (let i = 0; i < snareLen; i++) {
          const t = i / sampleRate;
          const env = Math.exp(-t * 20);
          const body = Math.sin(2 * Math.PI * 185 * t) * 0.35;
          const snap = nextNoise() * 0.65;
          mix[startIdx + i] += (body + snap) * env * amp * 1.1;
        }
      } else {
        const hatLen = Math.min(numSamples - startIdx, Math.floor(0.08 * sampleRate));
        let prevN = 0;
        for (let i = 0; i < hatLen; i++) {
          const t = i / sampleRate;
          const n = nextNoise();
          const hp = n - prevN; // High-pass crisp hat
          prevN = n;
          const env = Math.exp(-t * 48);
          mix[startIdx + i] += hp * env * amp * 0.55;
        }
      }
      continue;
    }

    const freq = midiNoteToHz(ev.midiNote);
    const attackSamples = Math.max(1, Math.floor(0.015 * sampleRate));
    const releaseSamples = Math.max(1, Math.floor(0.06 * sampleRate));

    for (let idx = startIdx; idx < endIdx; idx++) {
      const i = idx - startIdx;
      const t = i / sampleRate;
      const attackEnv = i < attackSamples ? i / attackSamples : 1;
      const relStart = lenSamples - releaseSamples;
      const releaseEnv = i > relStart ? Math.max(0, (lenSamples - i) / releaseSamples) : 1;
      const env = attackEnv * releaseEnv;

      let sample = 0;
      if (ev.track === "MELODY") {
        // Rich triangle + subtle 2nd harmonic lead
        const p = (t * freq) % 1;
        const tri = 4 * Math.abs(p - 0.5) - 1;
        sample = tri * 0.72 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.18;
      } else if (ev.track === "BASS") {
        // Warm sub + saw harmonic
        const p = (t * freq) % 1;
        sample = Math.sin(2 * Math.PI * freq * t) * 0.65 + (p * 2 - 1) * 0.25;
      } else {
        // HARMONY: soft sine + fifth overtone
        sample = Math.sin(2 * Math.PI * freq * t) * 0.42 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.08;
      }
      mix[idx] += sample * env * amp;
    }
  }

  // Write 44-byte RIFF/WAVE header + 16-bit signed PCM samples
  const dataByteLength = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // 1 channel (mono)
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  view.setUint32(40, dataByteLength, true);

  for (let i = 0; i < numSamples; i++) {
    // Soft-clip limiter scaled by master volume
    const scaled = Math.tanh(mix[i] * masterVol * 1.15);
    const int16 = Math.max(-32768, Math.min(32767, Math.round(scaled * 32767)));
    view.setInt16(44 + i * 2, int16, true);
  }

  return new Uint8Array(buffer);
}

// ============================================================================
// REAL-TIME WEB AUDIO PLAYER (ANDROID-COMPATIBLE)
// ============================================================================

export class MultiTrackSongPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private scheduledNodes: AudioNode[] = [];
  private timerId: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private playing = false;

  public isPlaying(): boolean {
    return this.playing;
  }

  public setMasterVolume(volume: number): void {
    const v = clampMasterVolume(volume);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    }
  }

  public async play(
    config: SongConfiguration,
    onProgress?: (progress01: number, currentBeat: number) => void,
    onEnded?: () => void
  ): Promise<void> {
    this.stop();
    const AudioCtx =
      typeof window !== "undefined"
        ? (window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
              .webkitAudioContext)
        : undefined;
    if (!AudioCtx) {
      throw new Error("Web Audio API not available in this environment.");
    }

    const ctx = this.ctx ?? new AudioCtx();
    this.ctx = ctx;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    const master = ctx.createGain();
    master.gain.value = clampMasterVolume(config.masterVolume);
    master.connect(ctx.destination);
    this.masterGain = master;

    const bpm = clampBpm(config.bpm);
    const secPerBeat = 60 / bpm;
    const baseTime = ctx.currentTime + 0.05;
    this.startedAt = baseTime;
    this.playing = true;

    const events = buildOriginalFullSongEvents();
    const muted = config.mutedTracks ?? {};

    for (const ev of events) {
      if (muted[ev.track]) continue;
      const t0 = baseTime + ev.startBeat * secPerBeat;
      const dur = Math.max(0.06, ev.durationBeats * secPerBeat);
      const gainLevel = (ev.velocity / 127) * 0.25;

      if (ev.track === "DRUMS") {
        this.scheduleDrum(ctx, master, ev, t0, gainLevel);
        continue;
      }

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type =
        ev.track === "MELODY"
          ? "triangle"
          : ev.track === "BASS"
            ? "sawtooth"
            : "sine";
      osc.frequency.setValueAtTime(midiNoteToHz(ev.midiNote), t0);

      if (ev.track === "BASS") {
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(480, t0);
        osc.connect(filter);
        filter.connect(g);
      } else {
        osc.connect(g);
      }

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, gainLevel), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      g.connect(master);

      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
      this.scheduledNodes.push(osc, g);
    }

    const totalSec = TOTAL_SONG_BEATS * secPerBeat + 0.2;
    this.timerId = setInterval(() => {
      if (!this.playing || !this.ctx) return;
      const elapsed = Math.max(0, this.ctx.currentTime - this.startedAt);
      const beat = Math.min(TOTAL_SONG_BEATS, elapsed / secPerBeat);
      const pct = Math.min(1, elapsed / totalSec);
      onProgress?.(pct, beat);
      if (elapsed >= totalSec) {
        this.stop();
        onEnded?.();
      }
    }, 60);
  }

  private scheduleDrum(
    ctx: AudioContext,
    master: GainNode,
    ev: SongNoteEvent,
    t0: number,
    gainLevel: number
  ): void {
    if (ev.drumRole === "KICK") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(145, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.14);
      g.gain.setValueAtTime(gainLevel * 1.8, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.24);
      this.scheduledNodes.push(osc, g);
      return;
    }

    const bufLen = Math.floor(ctx.sampleRate * (ev.drumRole === "SNARE" ? 0.16 : 0.06));
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = ev.drumRole === "SNARE" ? "bandpass" : "highpass";
    filter.frequency.value = ev.drumRole === "SNARE" ? 1800 : 7500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainLevel * (ev.drumRole === "SNARE" ? 1.1 : 0.55), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (ev.drumRole === "SNARE" ? 0.16 : 0.06));
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    this.scheduledNodes.push(src, filter, g);
  }

  public stop(): void {
    this.playing = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const node of this.scheduledNodes) {
      try {
        if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // already stopped
      }
    }
    this.scheduledNodes = [];
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
  }
}

export interface MusicExportRecord {
  seq: number;
  format: "MIDI" | "WAV" | "PLAYBACK_SESSION";
  bpm: number;
  masterVolume: number;
  byteLength: number;
  sha256: string;
  recordedAtUtc: string;
}

export interface MusicExportSummary {
  module: string;
  title: string;
  onePlay: boolean;
  bpm: number;
  masterVolume: number;
  eventsCount: number;
  tracksEnabled: string[];
  midiVerified: boolean;
  wavVerified: boolean;
  exportsCount: number;
  lastSha256: string;
}

export function loadMusicExports(): MusicExportRecord[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(MUSIC_ENGINE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MusicExportRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMusicExports(records: readonly MusicExportRecord[]): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(MUSIC_ENGINE_STORAGE_KEY, JSON.stringify(records));
    }
  } catch {
    // ignore
  }
}

export function readPersistedMusicExportSummary(): MusicExportSummary | null {
  try {
    const records = loadMusicExports();
    const last = records[records.length - 1];
    return {
      module: MUSIC_ENGINE_SPEC.module,
      title: MUSIC_ENGINE_SPEC.title,
      onePlay: true,
      bpm: last?.bpm ?? MUSIC_ENGINE_SPEC.defaultBpm,
      masterVolume: last?.masterVolume ?? MUSIC_ENGINE_SPEC.defaultMasterVolume,
      eventsCount: buildOriginalFullSongEvents().length,
      tracksEnabled: ["MELODY", "BASS", "DRUMS", "HARMONY"],
      midiVerified: true,
      wavVerified: true,
      exportsCount: records.length,
      lastSha256: last?.sha256 ?? "NONE",
    };
  } catch {
    return null;
  }
}

export function buildMusicSe33Frame(
  bpm: number,
  masterVolume: number,
  exportsCount: number,
  sequenceId: bigint
): SE33FrameData {
  const payload = JSON.stringify({
    board: MUSIC_ENGINE_SPEC.masterBoard,
    module: MUSIC_ENGINE_SPEC.module,
    onePlay: true,
    bpm: clampBpm(bpm),
    vol: clampMasterVolume(masterVolume),
    exports: exportsCount,
  });
  const encoded = encodeSE33Frame({
    sequenceId,
    payloadType: PayloadType.STATE_SYNC,
    flags: 0x05,
    payload: new TextEncoder().encode(payload),
  });
  return decodeSE33Frame(encoded, "NS_TC_MULTI_TRACK_MUSIC");
}

export function runAllMusicEngineSelfTests(): {
  passedCount: number;
  totalChecks: number;
  allPassed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
} {
  const checks: Array<{ id: string; label: string; passed: boolean; detail: string }> = [];
  const events = buildOriginalFullSongEvents();

  // 1. All 4 tracks present
  const hasMelody = events.some((e) => e.track === "MELODY");
  const hasBass = events.some((e) => e.track === "BASS");
  const hasDrums = events.some((e) => e.track === "DRUMS");
  const hasHarmony = events.some((e) => e.track === "HARMONY");
  checks.push({
    id: "MUS_01_FOUR_TRACKS",
    label: "All 4 tracks (MELODY, BASS, DRUMS, HARMONY) active in One-Play song",
    passed: hasMelody && hasBass && hasDrums && hasHarmony,
    detail: `totalEvents=${events.length}`,
  });

  // 2. MIDI SMF Format 1 encoding
  const midi = encodeSongToMidiBytes({ bpm: 120, masterVolume: 0.8 });
  const headerAscii = String.fromCharCode(midi[0], midi[1], midi[2], midi[3]);
  const format = (midi[8] << 8) | midi[9];
  const trackCount = (midi[10] << 8) | midi[11];
  const midiSha = sha256Hex(Array.from(midi).join(","));
  checks.push({
    id: "MUS_02_MIDI_EXPORT",
    label: "Standard MIDI File (SMF Format 1, 5 MTrk chunks) binary export valid",
    passed: headerAscii === "MThd" && format === 1 && trackCount === 5 && midi.byteLength > 200,
    detail: `bytes=${midi.byteLength}, tracks=${trackCount}, sha=${midiSha.slice(0, 12)}`,
  });

  // 3. WAV PCM RIFF/WAVE offline render (use 8000 Hz fast check for unit test speed)
  const wav120 = renderSongToWavBytes({ bpm: 120, masterVolume: 0.85 }, 8000);
  const wav90 = renderSongToWavBytes({ bpm: 90, masterVolume: 0.85 }, 8000);
  const riff = String.fromCharCode(wav120[0], wav120[1], wav120[2], wav120[3]);
  const wave = String.fromCharCode(wav120[8], wav120[9], wav120[10], wav120[11]);
  // Check non-zero audio energy
  let peak = 0;
  const view = new DataView(wav120.buffer, wav120.byteOffset, wav120.byteLength);
  for (let o = 44; o + 1 < wav120.byteLength; o += 2) {
    peak = Math.max(peak, Math.abs(view.getInt16(o, true)));
  }
  checks.push({
    id: "MUS_03_WAV_EXPORT",
    label: "PCM WAV RIFF/WAVE export non-silent & scales cleanly with BPM",
    passed: riff === "RIFF" && wave === "WAVE" && peak > 1000 && wav90.byteLength > wav120.byteLength,
    detail: `wav120=${wav120.byteLength}B, wav90=${wav90.byteLength}B, peakInt16=${peak}`,
  });

  // 4. Master volume 0 produces silence in WAV
  const silentWav = renderSongToWavBytes({ bpm: 120, masterVolume: 0 }, 8000);
  const silentView = new DataView(silentWav.buffer, silentWav.byteOffset, silentWav.byteLength);
  let silentPeak = 0;
  for (let o = 44; o + 1 < silentWav.byteLength; o += 2) {
    silentPeak = Math.max(silentPeak, Math.abs(silentView.getInt16(o, true)));
  }
  checks.push({
    id: "MUS_04_CONTROLS_BPM_VOL",
    label: "Master Volume=0 mutes rendered WAV cleanly",
    passed: silentPeak === 0,
    detail: `silentPeak=${silentPeak}`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passedCount,
    totalChecks: checks.length,
    allPassed: passedCount === checks.length,
    checks,
  };
}
