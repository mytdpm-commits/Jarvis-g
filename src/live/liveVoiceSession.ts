import { MicRecorder } from '../audio/micRecorder';
import { PcmPlayer } from '../audio/pcmPlayer';
import { playConnectChime } from '../audio/chimePlayer';
import { formatCurrentDateTime, getBrowserTimeZone } from './promptBuilder';
import type {
  LiveServerMessagePayload,
  OrbState,
  ThemeMode,
  VoiceName,
} from '../types/ultron';

const INACTIVITY_TIMEOUT_MS = 10000;
const MAX_RECONNECT_ATTEMPTS = 2;

export interface LiveSessionCallbacks {
  onStateChange: (state: OrbState) => void;
  onStatusText: (text: string | null) => void;
  onAudioLevel: (level: number) => void;
  onError: (message: string) => void;
  onVoiceChange: (voice: VoiceName) => void;
  onThemeChange: (theme: ThemeMode) => void;
  onLanguageChange?: (language: string) => void;
  onSessionEnd: () => void;
}

export interface LiveSessionConfig {
  voice: VoiceName;
  userName: string;
  language: string;
  wakeTriggered?: boolean;
}

export class LiveVoiceSession {
  private ws: WebSocket | null = null;
  private mic: MicRecorder | null = null;
  private player: PcmPlayer | null = null;
  private callbacks: LiveSessionCallbacks;
  private config: LiveSessionConfig;
  private active = false;
  private reconnectAttempts = 0;
  private pendingVoiceSwitch: VoiceName | null = null;
  private silenceTimer = 0;
  private lastActivity = 0;
  private currentState: OrbState = 'standby';
  private errorReported = false;
  private wakeGreetingSent = false;

  constructor(config: LiveSessionConfig, callbacks: LiveSessionCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
  }

  public isActive(): boolean {
    return this.active;
  }

  public async start(): Promise<void> {
    if (this.active) return;
    this.active = true;
    this.reconnectAttempts = 0;
    this.pendingVoiceSwitch = null;
    this.errorReported = false;
    this.wakeGreetingSent = false;

    playConnectChime();
    this.setState('thinking');
    this.callbacks.onStatusText('connecting');

    this.player = new PcmPlayer({
      onLevel: (level) => {
        if (this.currentState === 'speaking') {
          this.callbacks.onAudioLevel(level);
        }
      },
      onDrain: () => {
        if (!this.active) return;
        if (this.pendingVoiceSwitch) {
          const nextVoice = this.pendingVoiceSwitch;
          this.pendingVoiceSwitch = null;
          this.config = { ...this.config, voice: nextVoice };
          void this.reconnectQuietly();
          return;
        }
        this.setState('listening');
        this.callbacks.onStatusText(null);
        this.touchActivity();
      },
    });

    try {
      await this.startMicrophone();
      if (!this.active) return;
      this.openSocket();
      this.touchActivity();
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'microphone permission denied'
          : 'microphone unavailable';
      this.reportError(msg);
      this.stop();
    }
  }

  private async startMicrophone(): Promise<void> {
    if (this.mic) {
      this.mic.stop();
    }
    const mic = new MicRecorder();
    this.mic = mic;

    await mic.start({
      onLevel: (level) => {
        if (!this.active) return;
        if (level > 0.08) {
          this.touchActivity();
        }
        if (this.currentState === 'listening') {
          this.callbacks.onAudioLevel(level);
        }
      },
      onPcmChunk: (base64Pcm) => {
        if (!this.active) return;
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ audio: base64Pcm }));
        }
      },
    });
  }

  private openSocket(): void {
    if (!this.active) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const timeZone = getBrowserTimeZone();
    const localDateTime = formatCurrentDateTime(new Date(), timeZone);
    const params = new URLSearchParams({
      voice: this.config.voice,
      userName: this.config.userName,
      language: this.config.language,
      timeZone,
      localDateTime,
    });
    const wsUrl = `${protocol}//${window.location.host}/ws/live?${params.toString()}`;
    const ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    ws.onmessage = (event) => {
      if (this.ws !== ws || !this.active) return;
      if (typeof event.data === 'string') {
        this.handleMessage(event.data);
      } else if (event.data instanceof ArrayBuffer) {
        try {
          const text = new TextDecoder('utf-8').decode(event.data);
          this.handleMessage(text);
        } catch {
          // ignore invalid binary payloads
        }
      }
    };

    ws.onerror = () => {
      if (this.ws !== ws || !this.active) return;
      if (this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        void this.reconnectQuietly();
      } else {
        this.reportError('socket error');
        this.stop();
      }
    };

    ws.onclose = (event) => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.active) return;

      const isAbnormal = event.code !== 1000 && event.code !== 1005;
      if (isAbnormal && !this.errorReported && this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        void this.reconnectQuietly();
        return;
      }

      if (isAbnormal && !this.errorReported) {
        const detail = event.reason?.trim()
          ? `${event.code}: ${event.reason.trim().toLowerCase()}`
          : `closed (${event.code})`;
        this.reportError(detail);
      }
      this.stop();
    };
  }

  private reportError(message: string): void {
    this.errorReported = true;
    this.callbacks.onError(message);
  }

  private handleMessage(raw: string): void {
    let msg: LiveServerMessagePayload;
    try {
      msg = JSON.parse(raw) as LiveServerMessagePayload;
    } catch {
      return;
    }

    switch (msg.type) {
      case 'ready':
        this.reconnectAttempts = 0;
        this.errorReported = false;
        this.setState('listening');
        this.callbacks.onStatusText(null);
        this.touchActivity();
        if (this.config.wakeTriggered && !this.wakeGreetingSent && this.ws?.readyState === WebSocket.OPEN) {
          this.wakeGreetingSent = true;
          const cue =
            this.config.language === 'telugu'
              ? 'The user just called your name Ultron. Reply immediately in one very short friendly Telugu phrase like "చెప్పండి, వింటున్నాను."'
              : this.config.language === 'tenglish'
                ? 'The user just called your name Ultron. Reply immediately in one very short friendly Tenglish phrase like "Cheppandi, vintunnanu."'
                : this.config.language === 'hindi' || this.config.language === 'hinglish'
                  ? 'The user just called your name Ultron. Reply immediately in one very short friendly phrase like "Haan, bolo."'
                  : 'The user just called your name Ultron. Reply immediately in two short words like "Yes, listening."';
          this.ws.send(JSON.stringify({ text: cue }));
          this.setState('thinking');
        }
        break;

      case 'user_transcript':
        this.touchActivity();
        if (this.currentState === 'listening') {
          this.setState('thinking');
        }
        break;

      case 'audio':
        this.touchActivity();
        this.setState('speaking');
        this.player?.enqueueBase64(msg.data);
        break;

      case 'interrupted':
        this.player?.interrupt();
        this.setState('listening');
        this.callbacks.onStatusText(null);
        this.touchActivity();
        break;

      case 'turn_complete':
        if (this.pendingVoiceSwitch && !this.player?.hasActiveAudio()) {
          const nextVoice = this.pendingVoiceSwitch;
          this.pendingVoiceSwitch = null;
          this.config = { ...this.config, voice: nextVoice };
          void this.reconnectQuietly();
          return;
        }
        if (!this.player?.hasActiveAudio()) {
          this.setState('listening');
          this.touchActivity();
        }
        break;

      case 'set_voice':
        this.callbacks.onVoiceChange(msg.voice);
        this.pendingVoiceSwitch = msg.voice;
        break;

      case 'set_theme':
        this.callbacks.onThemeChange(msg.theme);
        break;

      case 'set_language':
        this.config = { ...this.config, language: msg.language };
        this.callbacks.onLanguageChange?.(msg.language);
        break;

      case 'get_time_request': {
        const nowDate = new Date();
        const timeZone = getBrowserTimeZone();
        const now = formatCurrentDateTime(nowDate, timeZone);
        const weekday = new Intl.DateTimeFormat('en-US', {
          weekday: 'long',
          timeZone,
        }).format(nowDate);
        const time = new Intl.DateTimeFormat('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          timeZone,
          timeZoneName: 'short',
        }).format(nowDate);
        const date = new Intl.DateTimeFormat('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          timeZone,
        }).format(nowDate);

        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(
            JSON.stringify({
              type: 'get_time_response',
              callId: msg.callId,
              now,
              time,
              date,
              weekday,
              timeZone,
            })
          );
        }
        break;
      }

      case 'go_away':
        void this.reconnectQuietly();
        break;

      case 'error': {
        const formatted =
          typeof msg.code === 'number' && !msg.message.startsWith(`${msg.code}:`)
            ? `${msg.code}: ${msg.message}`
            : msg.message;
        this.reportError(formatted);
        this.stop();
        break;
      }

      default:
        break;
    }
  }

  private async reconnectQuietly(): Promise<void> {
    if (!this.active) return;
    this.reconnectAttempts += 1;

    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.onmessage = null;
      old.onerror = null;
      old.onclose = null;
      try {
        old.close(1000, 'reconnect');
      } catch {
        // ignore
      }
    }

    this.setState('thinking');
    this.callbacks.onStatusText('connecting');

    await new Promise((resolve) => window.setTimeout(resolve, 250));
    if (!this.active) return;
    this.openSocket();
  }

  private touchActivity(): void {
    this.lastActivity = performance.now();
    this.scheduleSilenceCheck();
  }

  private scheduleSilenceCheck(): void {
    if (this.silenceTimer) {
      window.clearTimeout(this.silenceTimer);
    }
    this.silenceTimer = window.setTimeout(() => {
      if (!this.active) return;
      if (this.currentState === 'speaking' || this.player?.hasActiveAudio()) {
        this.touchActivity();
        return;
      }
      const idleMs = performance.now() - this.lastActivity;
      if (idleMs >= INACTIVITY_TIMEOUT_MS - 50) {
        this.stop();
      } else {
        this.scheduleSilenceCheck();
      }
    }, INACTIVITY_TIMEOUT_MS);
  }

  private setState(next: OrbState): void {
    this.currentState = next;
    this.callbacks.onStateChange(next);
  }

  public stop(): void {
    if (!this.active) return;
    this.active = false;
    this.pendingVoiceSwitch = null;

    if (this.silenceTimer) {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = 0;
    }

    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'end' }));
        }
        ws.close(1000, 'ended');
      } catch {
        // ignore
      }
    }

    if (this.mic) {
      this.mic.stop();
      this.mic = null;
    }

    if (this.player) {
      this.player.close();
      this.player = null;
    }

    this.callbacks.onAudioLevel(0);
    this.callbacks.onStatusText(null);
    this.setState('standby');
    this.callbacks.onSessionEnd();
  }
}
