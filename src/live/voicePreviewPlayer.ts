import { PcmPlayer } from '../audio/pcmPlayer';
import type { LiveServerMessagePayload, VoiceName } from '../types/ultron';

export interface PreviewCallbacks {
  onStatus?: (status: 'connecting' | 'playing' | 'done' | 'error', message?: string) => void;
  onLevel?: (level: number) => void;
}

export class VoicePreviewPlayer {
  private ws: WebSocket | null = null;
  private player: PcmPlayer | null = null;
  private previewDone = false;

  public play(voice: VoiceName, callbacks: PreviewCallbacks = {}): void {
    this.stop();
    this.previewDone = false;
    callbacks.onStatus?.('connecting');

    this.player = new PcmPlayer({
      onLevel: callbacks.onLevel,
      onDrain: () => {
        if (this.previewDone) {
          callbacks.onStatus?.('done');
        }
      },
    });

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/preview?voice=${encodeURIComponent(voice)}`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      try {
        const msg = JSON.parse(String(event.data)) as LiveServerMessagePayload;
        if (msg.type === 'audio') {
          callbacks.onStatus?.('playing');
          this.player?.enqueueBase64(msg.data);
        } else if (msg.type === 'preview_done') {
          this.previewDone = true;
          if (!this.player?.hasActiveAudio()) {
            callbacks.onStatus?.('done');
          }
        } else if (msg.type === 'error') {
          callbacks.onStatus?.('error', msg.message);
          this.stop();
        }
      } catch {
        // ignore malformed frames
      }
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      callbacks.onStatus?.('error', 'preview connection failed');
      this.stop();
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
        if (!this.previewDone) {
          callbacks.onStatus?.('done');
        }
      }
    };
  }

  public stop(): void {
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
        ws.close();
      } catch {
        // ignore close errors
      }
    }
    if (this.player) {
      this.player.close();
      this.player = null;
    }
  }
}
