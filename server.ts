import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket, type RawData } from 'ws';
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_TIME_ZONE,
  buildSystemPrompt,
  formatCurrentDateTime,
  resolveTimeZone,
} from './src/live/promptBuilder.ts';
import { LANGUAGE_OPTIONS, DEFAULT_VOICE, VOICE_NAMES, type VoiceName } from './src/types/ultron.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const LIVE_MODEL = 'gemini-4-live';
const PREVIEW_PROMPT = 'Say only: Hi, this is my new voice.';
const TEST_TIMEOUT_MS = 9000;
const CLIENT_TIME_TIMEOUT_MS = 800;

let cachedApiKey = '';
let cachedLiveClient: GoogleGenAI | null = null;

// Live API (BidiGenerateContent) requires v1beta; rebuild automatically if env key updates
function getLiveClient(): GoogleGenAI {
  const currentKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!cachedLiveClient || cachedApiKey !== currentKey) {
    cachedApiKey = currentKey;
    cachedLiveClient = new GoogleGenAI({
      apiKey: currentKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedLiveClient;
}

const ULTRON_TOOLS: FunctionDeclaration[] = [
  {
    name: 'set_voice',
    description:
      'Switch Ultron speaking voice when the user asks to change voices.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          enum: [...VOICE_NAMES],
          description: 'Voice name from the supported list.',
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'set_theme',
    description: 'Switch the app display theme between black and white.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        theme: {
          type: Type.STRING,
          enum: ['black', 'white'],
          description: 'Target monochrome theme.',
        },
      },
      required: ['theme'],
    },
  },
  {
    name: 'set_language',
    description:
      'Switch Ultron conversation language when requested (for example Telugu, Tenglish, English, Hindi, or auto).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        language: {
          type: Type.STRING,
          enum: [...LANGUAGE_OPTIONS],
          description: 'Target language option.',
        },
      },
      required: ['language'],
    },
  },
  {
    name: 'get_current_time',
    description:
      'Return the user browser exact live local time, date, weekday, and timezone.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

function resolveVoice(input: string | null | undefined): VoiceName {
  if (!input) return DEFAULT_VOICE;
  const normalized = input.trim().toLowerCase();
  const match = VOICE_NAMES.find((v) => v.toLowerCase() === normalized);
  return match ?? DEFAULT_VOICE;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function safeClose(ws: WebSocket, code = 1000, reason = ''): void {
  if (ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
    return;
  }
  const truncatedReason = reason.slice(0, 120);
  try {
    ws.close(code, truncatedReason);
  } catch {
    try {
      ws.close();
    } catch {
      // ignore
    }
  }
}

function rawDataToBuffer(raw: RawData): Buffer {
  if (Buffer.isBuffer(raw)) return raw;
  if (Array.isArray(raw)) return Buffer.concat(raw);
  return Buffer.from(raw);
}

function inlineDataToBase64(data: unknown): string | null {
  if (typeof data === 'string' && data.length > 0) return data;
  if (data instanceof ArrayBuffer) {
    return Buffer.from(data).toString('base64');
  }
  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64');
  }
  return null;
}

function formatLiveError(err: unknown): string {
  if (!err) return 'connection failed';
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('1007')) {
    return `1007: ${raw.slice(0, 64).toLowerCase()}`;
  }
  if (raw.includes('401') || raw.includes('API_KEY') || raw.includes('UNAUTHENTICATED')) {
    return '401: invalid api key';
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return '403: access denied';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return '429: quota exceeded';
  }
  if (raw.includes('404') || raw.includes('NOT_FOUND')) {
    return '404: model unavailable';
  }
  return raw.length > 72 ? raw.slice(0, 72).toLowerCase() : raw.toLowerCase();
}

function isKeyConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

async function createApp(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/status', (_req, res) => {
    res.json({
      configured: isKeyConfigured(),
      model: LIVE_MODEL,
    });
  });

  app.get('/api/download/android-project', (_req, res) => {
    const zipPath = path.resolve(__dirname, 'public', 'ultron-android.zip');
    res.download(zipPath, 'ultron-android.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ ok: false, error: 'android project archive not found' });
      }
    });
  });

  app.post('/api/test-live', async (_req, res) => {
    if (!isKeyConfigured()) {
      res.status(503).json({
        ok: false,
        error: 'server api key not configured',
      });
      return;
    }

    let settled = false;
    let sessionRef: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          sessionRef?.close();
        } catch {
          // ignore close errors on timeout
        }
        res.status(504).json({ ok: false, error: 'timed out after 9s' });
      }
    }, TEST_TIMEOUT_MS);

    try {
      sessionRef = await getLiveClient().live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: DEFAULT_VOICE },
            },
          },
          systemInstruction: 'Respond briefly when prompted.',
        },
        callbacks: {
          onmessage: () => {
            // Connection handshake verified
          },
          onerror: (event) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              const message = formatLiveError(event?.message ?? event);
              res.status(502).json({ ok: false, error: message });
            }
          },
          onclose: (event) => {
            if (!settled && event?.code && event.code !== 1000) {
              settled = true;
              clearTimeout(timer);
              res.status(502).json({
                ok: false,
                error: event.reason
                  ? `${event.code}: ${event.reason.toLowerCase()}`
                  : `closed (${event.code})`,
              });
            }
          },
        },
      });

      if (!settled) {
        settled = true;
        clearTimeout(timer);
        try {
          sessionRef.close();
        } catch {
          // ignore close errors
        }
        res.json({ ok: true, model: LIVE_MODEL });
      }
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        res.status(502).json({
          ok: false,
          error: formatLiveError(err),
        });
      }
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || `localhost:${PORT}`;
      const url = new URL(request.url || '/', `http://${host}`);

      if (url.pathname === '/ws/live' || url.pathname === '/ws/preview') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request, url);
        });
        return;
      }

      socket.destroy();
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (clientWs: WebSocket, _req: http.IncomingMessage, url: URL) => {
    if (!isKeyConfigured()) {
      sendJson(clientWs, {
        type: 'error',
        code: 1008,
        message: 'api key missing on server',
      });
      safeClose(clientWs, 1008, 'missing key');
      return;
    }

    const voice = resolveVoice(url.searchParams.get('voice'));

    if (url.pathname === '/ws/preview') {
      void handleVoicePreview(clientWs, voice);
      return;
    }

    const userName = url.searchParams.get('userName') || '';
    const language = url.searchParams.get('language') || 'auto';
    const timeZone = resolveTimeZone(url.searchParams.get('timeZone') || DEFAULT_TIME_ZONE);
    const localDateTime = url.searchParams.get('localDateTime') || '';

    void handleLiveSession(clientWs, voice, userName, language, timeZone, localDateTime);
  });

  async function handleVoicePreview(clientWs: WebSocket, voice: VoiceName): Promise<void> {
    let closedByClient = false;
    let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;

    const closeAll = () => {
      try {
        session?.close();
      } catch {
        // ignore
      }
      session = null;
    };

    clientWs.on('close', () => {
      closedByClient = true;
      closeAll();
    });

    clientWs.on('message', (raw) => {
      try {
        const text = rawDataToBuffer(raw).toString('utf8');
        const msg = JSON.parse(text) as { type?: string };
        if (msg.type === 'end') {
          closedByClient = true;
          closeAll();
          safeClose(clientWs, 1000, 'ended');
        }
      } catch {
        // ignore malformed frames
      }
    });

    try {
      session = await getLiveClient().live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
          systemInstruction:
            'You are Ultron. Speak naturally and concisely. Follow the user turn exactly.',
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (closedByClient) return;

            for (const part of message.serverContent?.modelTurn?.parts ?? []) {
              const audioBase64 = inlineDataToBase64(part.inlineData?.data);
              if (audioBase64) {
                sendJson(clientWs, { type: 'audio', data: audioBase64 });
              }
            }

            if (message.serverContent?.turnComplete) {
              sendJson(clientWs, { type: 'preview_done' });
              closeAll();
              safeClose(clientWs, 1000, 'preview done');
            }
          },
          onerror: (err) => {
            if (!closedByClient) {
              sendJson(clientWs, {
                type: 'error',
                message: formatLiveError(err?.message ?? err),
              });
            }
          },
          onclose: (event) => {
            if (!closedByClient && event?.code && event.code !== 1000) {
              const message = event.reason
                ? `${event.code}: ${event.reason.toLowerCase()}`
                : `socket closed (${event.code})`;
              sendJson(clientWs, {
                type: 'error',
                code: event.code,
                message,
              });
              safeClose(clientWs, event.code, event.reason || 'upstream closed');
            }
          },
        },
      });

      if (closedByClient) {
        closeAll();
        return;
      }

      sendJson(clientWs, { type: 'ready' });
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: PREVIEW_PROMPT }] }],
        turnComplete: true,
      });
    } catch (err) {
      if (!closedByClient) {
        const message = formatLiveError(err);
        sendJson(clientWs, {
          type: 'error',
          code: 1011,
          message,
        });
        safeClose(clientWs, 1011, message);
      }
    }
  }

  async function handleLiveSession(
    clientWs: WebSocket,
    voice: VoiceName,
    userName: string,
    language: string,
    timeZone: string,
    localDateTime: string
  ): Promise<void> {
    let closedByClient = false;
    let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    const pendingAudio: string[] = [];
    const pendingTimeRequests = new Map<
      string,
      {
        timer: NodeJS.Timeout;
        respond: (payload: Record<string, unknown>) => void;
      }
    >();

    const closeSession = () => {
      for (const [, pending] of pendingTimeRequests) {
        clearTimeout(pending.timer);
      }
      pendingTimeRequests.clear();
      try {
        session?.close();
      } catch {
        // ignore
      }
      session = null;
    };

    clientWs.on('close', () => {
      closedByClient = true;
      closeSession();
    });

    clientWs.on('message', (raw, isBinary) => {
      if (closedByClient) return;
      const buf = rawDataToBuffer(raw);

      // First try UTF-8 JSON envelope; if raw binary PCM arrives directly, forward as 16kHz PCM
      const text = buf.toString('utf8');
      let parsed: {
        type?: string;
        audio?: string;
        text?: string;
        callId?: string;
        now?: string;
        time?: string;
        date?: string;
        weekday?: string;
        timeZone?: string;
      } | null = null;

      if (!isBinary || text.trimStart().startsWith('{')) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
      }

      if (!parsed && isBinary && buf.length > 0) {
        const base64Audio = buf.toString('base64');
        if (session) {
          session.sendRealtimeInput({
            audio: { data: base64Audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (pendingAudio.length < 16) {
          pendingAudio.push(base64Audio);
        }
        return;
      }

      if (!parsed) return;

      if (parsed.type === 'end') {
        closedByClient = true;
        closeSession();
        safeClose(clientWs, 1000, 'ended');
        return;
      }

      if (parsed.type === 'get_time_response') {
        const key = parsed.callId || 'latest';
        const pending = pendingTimeRequests.get(key);
        if (pending) {
          clearTimeout(pending.timer);
          pendingTimeRequests.delete(key);
          pending.respond({
            now: parsed.now || formatCurrentDateTime(new Date(), parsed.timeZone || timeZone),
            time: parsed.time,
            date: parsed.date,
            weekday: parsed.weekday,
            timeZone: parsed.timeZone || timeZone,
          });
        }
        return;
      }

      if (parsed.audio) {
        if (session) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (pendingAudio.length < 16) {
          pendingAudio.push(parsed.audio);
        }
        return;
      }

      if (parsed.text && session) {
        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text: parsed.text }] }],
          turnComplete: true,
        });
      }
    });

    try {
      const systemInstruction = buildSystemPrompt({
        userName,
        language,
        timeZone,
        localDateTime,
        now: new Date(),
      });

      session = await getLiveClient().live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
          systemInstruction,
          realtimeInputConfig: {
            automaticActivityDetection: {
              disabled: false,
              silenceDurationMs: 600,
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: ULTRON_TOOLS }],
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (closedByClient) return;

            const content = message.serverContent;
            if (content?.interrupted) {
              sendJson(clientWs, { type: 'interrupted' });
            }

            if (content?.inputTranscription?.text) {
              sendJson(clientWs, {
                type: 'user_transcript',
                text: content.inputTranscription.text,
              });
            }

            if (content?.outputTranscription?.text) {
              sendJson(clientWs, {
                type: 'assistant_transcript',
                text: content.outputTranscription.text,
              });
            }

            for (const part of content?.modelTurn?.parts ?? []) {
              const audioBase64 = inlineDataToBase64(part.inlineData?.data);
              if (audioBase64) {
                sendJson(clientWs, {
                  type: 'audio',
                  data: audioBase64,
                });
              }
            }

            for (const call of message.toolCall?.functionCalls ?? []) {
              handleToolCall(call, session, clientWs, timeZone, pendingTimeRequests);
            }

            if (content?.turnComplete) {
              sendJson(clientWs, { type: 'turn_complete' });
            }

            if (message.goAway) {
              sendJson(clientWs, {
                type: 'go_away',
                reason: message.goAway.timeLeft || 'reconnecting',
              });
            }
          },
          onerror: (err) => {
            if (!closedByClient) {
              sendJson(clientWs, {
                type: 'error',
                message: formatLiveError(err?.message ?? err),
              });
            }
          },
          onclose: (event) => {
            if (!closedByClient && event?.code && event.code !== 1000) {
              const message = event.reason
                ? `${event.code}: ${event.reason.toLowerCase()}`
                : `socket closed (${event.code})`;
              sendJson(clientWs, {
                type: 'error',
                code: event.code,
                message,
              });
              safeClose(clientWs, event.code, event.reason || 'upstream closed');
            }
          },
        },
      });

      if (closedByClient) {
        closeSession();
        return;
      }

      sendJson(clientWs, { type: 'ready' });

      while (pendingAudio.length > 0 && session) {
        const chunk = pendingAudio.shift();
        if (chunk) {
          session.sendRealtimeInput({
            audio: { data: chunk, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      }
    } catch (err) {
      if (!closedByClient) {
        const message = formatLiveError(err);
        sendJson(clientWs, {
          type: 'error',
          code: 1011,
          message,
        });
        safeClose(clientWs, 1011, message);
      }
    }
  }

  function handleToolCall(
    call: { id?: string; name?: string; args?: Record<string, unknown> },
    session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null,
    clientWs: WebSocket,
    timeZone: string,
    pendingTimeRequests: Map<
      string,
      {
        timer: NodeJS.Timeout;
        respond: (payload: Record<string, unknown>) => void;
      }
    >
  ): void {
    if (!session || !call.name) return;

    if (call.name === 'set_language') {
      const requested = typeof call.args?.language === 'string' ? call.args.language : '';
      const validLanguage = LANGUAGE_OPTIONS.find(
        (lang) => lang.toLowerCase() === requested.trim().toLowerCase()
      );
      if (validLanguage) {
        sendJson(clientWs, { type: 'set_language', language: validLanguage });
        session.sendToolResponse({
          functionResponses: [
            {
              id: call.id,
              name: call.name,
              response: { ok: true, language: validLanguage },
            },
          ],
        });
      } else {
        session.sendToolResponse({
          functionResponses: [
            {
              id: call.id,
              name: call.name,
              response: {
                ok: false,
                error: 'unsupported language',
                supported: [...LANGUAGE_OPTIONS],
              },
            },
          ],
        });
      }
      return;
    }

    if (call.name === 'set_voice') {
      const requested = typeof call.args?.name === 'string' ? call.args.name : '';
      const validVoice = VOICE_NAMES.find(
        (v) => v.toLowerCase() === requested.trim().toLowerCase()
      );
      if (validVoice) {
        sendJson(clientWs, { type: 'set_voice', voice: validVoice });
        session.sendToolResponse({
          functionResponses: [
            {
              id: call.id,
              name: call.name,
              response: { ok: true, voice: validVoice },
            },
          ],
        });
      } else {
        session.sendToolResponse({
          functionResponses: [
            {
              id: call.id,
              name: call.name,
              response: {
                ok: false,
                error: 'unsupported voice',
                supported: [...VOICE_NAMES],
              },
            },
          ],
        });
      }
      return;
    }

    if (call.name === 'set_theme') {
      const theme = call.args?.theme === 'white' ? 'white' : 'black';
      sendJson(clientWs, { type: 'set_theme', theme });
      session.sendToolResponse({
        functionResponses: [
          {
            id: call.id,
            name: call.name,
            response: { ok: true, theme },
          },
        ],
      });
      return;
    }

    if (call.name === 'get_current_time') {
      const key = call.id || 'latest';
      const respond = (payload: Record<string, unknown>) => {
        try {
          session.sendToolResponse({
            functionResponses: [
              {
                id: call.id,
                name: 'get_current_time',
                response: payload,
              },
            ],
          });
        } catch {
          // ignore if session already closed
        }
      };

      const existing = pendingTimeRequests.get(key);
      if (existing) {
        clearTimeout(existing.timer);
      }

      const timer = setTimeout(() => {
        pendingTimeRequests.delete(key);
        respond({
          now: formatCurrentDateTime(new Date(), timeZone),
          timeZone,
        });
      }, CLIENT_TIME_TIMEOUT_MS);

      pendingTimeRequests.set(key, { timer, respond });
      sendJson(clientWs, { type: 'get_time_request', callId: key });
      return;
    }

    session.sendToolResponse({
      functionResponses: [
        {
          id: call.id,
          name: call.name,
          response: { ok: false, error: 'unknown tool' },
        },
      ],
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Ultron server listening on http://localhost:${PORT}`);
  });
}

void createApp();
