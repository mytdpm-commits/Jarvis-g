import { base64ToFloat32Pcm } from './pcmCodec';

const OUTPUT_SAMPLE_RATE = 24000;
const INITIAL_JITTER_BUFFER_SEC = 0.06;

export class PcmPlayer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private nextStartTime = 0;
  private generation = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private levelRafId = 0;
  private onLevel?: (level: number) => void;
  private onDrain?: () => void;
  private drainNotified = true;
  private levelData: Float32Array<ArrayBuffer> = new Float32Array(new ArrayBuffer(256 * 4));

  constructor(options?: {
    onLevel?: (level: number) => void;
    onDrain?: () => void;
  }) {
    this.onLevel = options?.onLevel;
    this.onDrain = options?.onDrain;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate: OUTPUT_SAMPLE_RATE });
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.connect(this.ctx.destination);
      this.levelData = new Float32Array(
        new ArrayBuffer(this.analyser.fftSize * 4)
      );
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private startLevelMonitor(): void {
    if (this.levelRafId) return;

    const tick = () => {
      if (!this.analyser || this.activeSources.size === 0) {
        this.levelRafId = 0;
        this.onLevel?.(0);
        return;
      }

      this.analyser.getFloatTimeDomainData(this.levelData);
      let sumSq = 0;
      for (let i = 0; i < this.levelData.length; i++) {
        sumSq += this.levelData[i] * this.levelData[i];
      }
      const rms = Math.sqrt(sumSq / this.levelData.length);
      this.onLevel?.(Math.max(0, Math.min(1, rms * 4.5)));
      this.levelRafId = requestAnimationFrame(tick);
    };

    this.levelRafId = requestAnimationFrame(tick);
  }

  public enqueueBase64(base64: string): void {
    if (!base64) return;
    const samples = base64ToFloat32Pcm(base64);
    if (samples.length === 0) return;

    const ctx = this.ensureContext();
    const currentGen = this.generation;
    const buffer = ctx.createBuffer(1, samples.length, OUTPUT_SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.analyser ?? ctx.destination);

    const now = ctx.currentTime;
    // Use a 60ms cushion only when starting fresh or recovering from an underrun;
    // consecutive chunks chain seamlessly at exact nextStartTime with zero stutter.
    const startAt =
      this.activeSources.size === 0 || this.nextStartTime < now
        ? now + INITIAL_JITTER_BUFFER_SEC
        : this.nextStartTime;

    this.nextStartTime = startAt + buffer.duration;
    this.drainNotified = false;
    this.activeSources.add(source);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.generation !== currentGen) return;
      if (this.activeSources.size === 0 && !this.drainNotified) {
        this.drainNotified = true;
        this.onLevel?.(0);
        this.onDrain?.();
      }
    };

    source.start(startAt);
    this.startLevelMonitor();
  }

  public hasActiveAudio(): boolean {
    return this.activeSources.size > 0;
  }

  public interrupt(): void {
    this.generation += 1;
    for (const source of this.activeSources) {
      try {
        source.onended = null;
        source.stop();
      } catch {
        // ignore already stopped sources
      }
    }
    this.activeSources.clear();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.levelRafId) {
      cancelAnimationFrame(this.levelRafId);
      this.levelRafId = 0;
    }
    this.drainNotified = true;
    this.onLevel?.(0);
  }

  public close(): void {
    this.interrupt();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
    this.analyser = null;
  }
}
