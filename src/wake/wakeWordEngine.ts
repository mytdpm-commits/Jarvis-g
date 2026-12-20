import { WAKE_PHRASES } from '../types/ultron';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isWakeWordSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

// Phonetic aliases browsers produce for "ultron" / "hey ultron" / "ultran" in en-IN & mixed speech
const PHONETIC_WAKE_PATTERNS: RegExp[] = [
  /\bultron\b/i,
  /\bultran\b/i,
  /\baltron\b/i,
  /\boltron\b/i,
  /\balltron\b/i,
  /\bold\s*tron\b/i,
  /\ball\s*tron\b/i,
  /\bultra\s*on\b/i,
  /\bulton\b/i,
  /\baltren\b/i,
  /\bultren\b/i,
  /\bultrom\b/i,
  /\bఅల్ట్రాన్\b/,
  /\bఅల్ట్రన్\b/,
];

function matchesWakePhrase(rawTranscript: string): boolean {
  const cleaned = rawTranscript
    .trim()
    .toLowerCase()
    .replace(/[.,!?'"`]+/g, ' ')
    .replace(/\s+/g, ' ');
  if (!cleaned) return false;

  if (
    WAKE_PHRASES.some(
      (phrase) =>
        cleaned === phrase ||
        cleaned.endsWith(` ${phrase}`) ||
        cleaned.startsWith(`${phrase} `) ||
        cleaned.includes(` ${phrase} `)
    )
  ) {
    return true;
  }

  return PHONETIC_WAKE_PATTERNS.some((pattern) => pattern.test(cleaned));
}

export interface WakeWordCallbacks {
  onWake: (matchedTranscript: string) => void;
  onActiveChange?: (listening: boolean) => void;
  onPermissionDenied?: () => void;
}

export class WakeWordEngine {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private shouldRestart = false;
  private restartTimer = 0;
  private lastWakeAt = 0;
  private callbacks: WakeWordCallbacks;

  constructor(callbacks: WakeWordCallbacks) {
    this.callbacks = callbacks;
  }

  public isRunning(): boolean {
    return this.active || this.recognition !== null;
  }

  public start(): boolean {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return false;
    if (this.active || this.recognition) return true;

    this.shouldRestart = true;
    this.active = true;

    const recognition = new Ctor();
    recognition.continuous = true;
    // Enable interimResults so "ultron" / "ultran" wakes immediately without waiting for silence
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;
    recognition.lang = 'en-IN';

    recognition.onstart = () => {
      if (this.recognition === recognition && this.active) {
        this.callbacks.onActiveChange?.(true);
      }
    };

    recognition.onresult = (event) => {
      if (!this.active) return;
      const now = performance.now();
      if (now - this.lastWakeAt < 1200) return;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        for (let alt = 0; alt < result.length; alt++) {
          const transcript = result[alt]?.transcript || '';
          if (matchesWakePhrase(transcript)) {
            this.lastWakeAt = now;
            this.stop();
            this.callbacks.onWake(transcript.trim());
            return;
          }
        }
      }
    };

    recognition.onerror = (event) => {
      const err = event.error;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        this.shouldRestart = false;
        this.active = false;
        this.callbacks.onActiveChange?.(false);
        this.callbacks.onPermissionDenied?.();
        return;
      }
      if (err === 'audio-capture') {
        this.shouldRestart = false;
        this.active = false;
        this.callbacks.onActiveChange?.(false);
      }
      // Recover silently from 'no-speech', 'network', 'aborted' via onend restart
    };

    recognition.onend = () => {
      this.recognition = null;
      this.callbacks.onActiveChange?.(false);
      if (this.shouldRestart && this.active) {
        this.restartTimer = window.setTimeout(() => {
          this.restartTimer = 0;
          if (this.shouldRestart && this.active) {
            this.active = false;
            this.start();
          }
        }, 250);
      } else {
        this.active = false;
      }
    };

    this.recognition = recognition;
    try {
      recognition.start();
      return true;
    } catch {
      this.recognition = null;
      this.active = false;
      this.shouldRestart = false;
      this.callbacks.onActiveChange?.(false);
      return false;
    }
  }

  public stop(): void {
    const hadResources = this.active || this.recognition !== null || this.restartTimer !== 0;
    this.shouldRestart = false;
    this.active = false;

    if (this.restartTimer) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = 0;
    }

    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        try {
          rec.stop();
        } catch {
          // ignore stop errors
        }
      }
    }

    if (hadResources) {
      this.callbacks.onActiveChange?.(false);
    }
  }

  public async stopAndWait(releaseDelayMs = 150): Promise<void> {
    const wasActive = this.isRunning();
    this.stop();
    if (wasActive && releaseDelayMs > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, releaseDelayMs));
    }
  }
}
