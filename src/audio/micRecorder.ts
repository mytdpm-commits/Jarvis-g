import {
  computeRmsLevel,
  float32ToInt16Resampled,
  int16ToBase64,
} from './pcmCodec';

const TARGET_SAMPLE_RATE = 16000;
const CHIME_MUTE_MS = 180;

export interface MicRecorderOptions {
  onPcmChunk: (base64Pcm: string) => void;
  onLevel: (level: number) => void;
}

export class MicRecorder {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private startedAt = 0;
  private running = false;

  public async start(options: MicRecorderOptions): Promise<void> {
    if (this.running) return;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: TARGET_SAMPLE_RATE,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const source = ctx.createMediaStreamSource(stream);
    // 1024 samples gives fast ~21-64ms frames depending on native hardware rate
    const processor = ctx.createScriptProcessor(1024, 1, 1);

    this.stream = stream;
    this.ctx = ctx;
    this.source = source;
    this.processor = processor;
    this.startedAt = performance.now();
    this.running = true;

    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!this.running) return;
      const input = event.inputBuffer.getChannelData(0);
      const level = computeRmsLevel(input, 4.5);
      options.onLevel(level);

      // Mute sending for first 180ms so connect chime does not echo into the session
      if (performance.now() - this.startedAt < CHIME_MUTE_MS) {
        return;
      }

      const pcm16 = float32ToInt16Resampled(input, ctx.sampleRate, TARGET_SAMPLE_RATE);
      const base64 = int16ToBase64(pcm16);
      options.onPcmChunk(base64);
    };

    source.connect(processor);
    // Connect through a silent gain node so onaudioprocess fires without local mic feedback
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);
  }

  public stop(): void {
    this.running = false;
    try {
      if (this.processor) {
        this.processor.onaudioprocess = null;
        this.processor.disconnect();
      }
      this.source?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.processor = null;
    this.source = null;

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }

    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
  }
}
