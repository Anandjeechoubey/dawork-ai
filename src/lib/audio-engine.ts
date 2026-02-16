export type ReverbPreset = "none" | "cathedral" | "small-room" | "hall" | "plate" | "tunnel";

export interface FilterState {
  highpass: { enabled: boolean; frequency: number };
  lowpass: { enabled: boolean; frequency: number };
}

export interface ImportedTrack {
  id: string;
  name: string;
  file: File;
  url: string;
  buffer: AudioBuffer;
  volume: number;
  muted: boolean;
  trimStart: number; // seconds
  trimEnd: number;   // seconds
  color: string;
}

const REVERB_CONFIGS: Record<ReverbPreset, { decay: number; size: number; wet: number } | null> = {
  none: null,
  cathedral: { decay: 4.0, size: 1.0, wet: 0.6 },
  "small-room": { decay: 0.8, size: 0.3, wet: 0.4 },
  hall: { decay: 2.5, size: 0.7, wet: 0.5 },
  plate: { decay: 1.5, size: 0.5, wet: 0.45 },
  tunnel: { decay: 3.0, size: 0.8, wet: 0.55 },
};

function generateImpulseResponse(
  ctx: AudioContext,
  decay: number,
  size: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * decay;
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      data[i] =
        (Math.random() * 2 - 1) *
        Math.exp(-t / (decay * size * 0.5)) *
        (1 - t / decay);
    }
  }
  return buffer;
}

export class AudioEngine {
  ctx: AudioContext;
  masterGain: GainNode;
  analyser: AnalyserNode;
  highpassFilter: BiquadFilterNode;
  lowpassFilter: BiquadFilterNode;
  convolver: ConvolverNode;
  convolverGain: GainNode;
  dryGain: GainNode;
  reverbPreset: ReverbPreset = "none";
  private impulseCache: Map<ReverbPreset, AudioBuffer> = new Map();

  constructor() {
    this.ctx = new AudioContext();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.8;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;

    this.highpassFilter = this.ctx.createBiquadFilter();
    this.highpassFilter.type = "highpass";
    this.highpassFilter.frequency.value = 20;

    this.lowpassFilter = this.ctx.createBiquadFilter();
    this.lowpassFilter.type = "lowpass";
    this.lowpassFilter.frequency.value = 20000;

    this.convolver = this.ctx.createConvolver();
    this.convolverGain = this.ctx.createGain();
    this.convolverGain.gain.value = 0;
    this.dryGain = this.ctx.createGain();
    this.dryGain.gain.value = 1;

    // Chain: input -> HP -> LP -> split(dry/wet) -> master -> analyser -> dest
    this.highpassFilter.connect(this.lowpassFilter);

    // Dry path
    this.lowpassFilter.connect(this.dryGain);
    this.dryGain.connect(this.masterGain);

    // Wet path (reverb)
    this.lowpassFilter.connect(this.convolver);
    this.convolver.connect(this.convolverGain);
    this.convolverGain.connect(this.masterGain);

    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  get inputNode(): AudioNode {
    return this.highpassFilter;
  }

  resume() {
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  setMasterVolume(v: number) {
    this.masterGain.gain.setValueAtTime(v, this.ctx.currentTime);
  }

  setHighpassFrequency(freq: number) {
    this.highpassFilter.frequency.setValueAtTime(freq, this.ctx.currentTime);
  }

  setLowpassFrequency(freq: number) {
    this.lowpassFilter.frequency.setValueAtTime(freq, this.ctx.currentTime);
  }

  setReverbPreset(preset: ReverbPreset) {
    this.reverbPreset = preset;
    const config = REVERB_CONFIGS[preset];

    if (!config) {
      this.convolverGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.dryGain.gain.setValueAtTime(1, this.ctx.currentTime);
      return;
    }

    let ir = this.impulseCache.get(preset);
    if (!ir) {
      ir = generateImpulseResponse(this.ctx, config.decay, config.size);
      this.impulseCache.set(preset, ir);
    }

    this.convolver.buffer = ir;
    this.convolverGain.gain.setValueAtTime(config.wet, this.ctx.currentTime);
    this.dryGain.gain.setValueAtTime(1 - config.wet, this.ctx.currentTime);
  }

  getFrequencyData(): Uint8Array {
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);
    return data;
  }

  getTimeDomainData(): Uint8Array {
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteTimeDomainData(data);
    return data;
  }

  playNote(
    frequency: number,
    type: OscillatorType,
    duration: number,
    gain: number = 0.3,
    attack: number = 0.01,
    release: number = 0.05
  ) {
    this.resume();
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);

    g.gain.setValueAtTime(0, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(gain, this.ctx.currentTime + attack);
    g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + duration - release);

    osc.connect(g);
    g.connect(this.inputNode);

    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + duration);
  }

  playNoise(duration: number, gain: number = 0.2) {
    this.resume();
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7000;

    source.connect(hp);
    hp.connect(g);
    g.connect(this.inputNode);

    source.start(this.ctx.currentTime);
  }

  playKick() {
    this.resume();
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

    g.gain.setValueAtTime(0.8, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);

    osc.connect(g);
    g.connect(this.inputNode);

    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + 0.5);
  }

  playSnare() {
    this.resume();
    // Tone part
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(200, this.ctx.currentTime);
    oscGain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);
    osc.connect(oscGain);
    oscGain.connect(this.inputNode);
    osc.start(this.ctx.currentTime);
    osc.stop(this.ctx.currentTime + 0.15);

    // Noise part
    this.playNoise(0.15, 0.3);
  }

  playHihat() {
    this.resume();
    this.playNoise(0.05, 0.15);
  }

  async decodeAudioFile(file: File): Promise<AudioBuffer> {
    const arrayBuffer = await file.arrayBuffer();
    return this.ctx.decodeAudioData(arrayBuffer);
  }

  playBuffer(buffer: AudioBuffer, gainValue: number = 0.5): AudioBufferSourceNode {
    this.resume();
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gainValue;
    source.connect(g);
    g.connect(this.inputNode);
    source.start();
    return source;
  }

  playTrimmedBuffer(
    buffer: AudioBuffer,
    trimStart: number,
    trimEnd: number,
    gainValue: number = 0.5
  ): AudioBufferSourceNode {
    this.resume();
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gainValue;
    source.connect(g);
    g.connect(this.inputNode);
    const duration = trimEnd - trimStart;
    source.start(0, trimStart, duration);
    return source;
  }

  getTrimmedBuffer(buffer: AudioBuffer, trimStart: number, trimEnd: number): AudioBuffer {
    const sampleRate = buffer.sampleRate;
    const startSample = Math.floor(trimStart * sampleRate);
    const endSample = Math.floor(trimEnd * sampleRate);
    const length = endSample - startSample;
    if (length <= 0) return this.ctx.createBuffer(buffer.numberOfChannels, 1, sampleRate);
    const trimmed = this.ctx.createBuffer(buffer.numberOfChannels, length, sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch);
      const dst = trimmed.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        dst[i] = src[startSample + i] || 0;
      }
    }
    return trimmed;
  }

  async exportToWav(durationSeconds: number, renderFn: (offlineCtx: OfflineAudioContext) => void): Promise<Blob> {
    const sampleRate = 44100;
    const length = sampleRate * durationSeconds;
    const offlineCtx = new OfflineAudioContext(2, length, sampleRate);

    renderFn(offlineCtx);

    const renderedBuffer = await offlineCtx.startRendering();
    return audioBufferToWav(renderedBuffer);
  }
}

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;

  const dataLength = buffer.length * blockAlign;
  const headerLength = 44;
  const totalLength = headerLength + dataLength;

  const arrayBuffer = new ArrayBuffer(totalLength);
  const view = new DataView(arrayBuffer);

  // WAV header
  writeString(view, 0, "RIFF");
  view.setUint32(4, totalLength - 8, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataLength, true);

  // Interleave channels
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
