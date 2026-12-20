export type OrbState = 'standby' | 'listening' | 'thinking' | 'speaking';

export type ThemeMode = 'black' | 'white';

export type AppScreen =
  | 'home'
  | 'settings'
  | 'connection'
  | 'voice'
  | 'phone-control';

export const WAKE_PHRASES = ['hey ultron', 'ok ultron', 'ultron'] as const;

export const VOICE_NAMES = [
  'Aoede',
  'Charon',
  'Kore',
  'Fenrir',
  'Puck',
  'Leda',
  'Orus',
  'Zephyr',
] as const;

export type VoiceName = (typeof VOICE_NAMES)[number];

export const DEFAULT_VOICE: VoiceName = 'Kore';

export interface VoiceOption {
  name: VoiceName;
  gender: 'female' | 'male';
  tone: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { name: 'Kore', gender: 'female', tone: 'firm, warm, sharp' },
  { name: 'Aoede', gender: 'female', tone: 'breezy, calm, clear' },
  { name: 'Leda', gender: 'female', tone: 'youthful, crisp' },
  { name: 'Zephyr', gender: 'female', tone: 'bright, articulate' },
  { name: 'Charon', gender: 'male', tone: 'measured, informative' },
  { name: 'Fenrir', gender: 'male', tone: 'dynamic, direct' },
  { name: 'Orus', gender: 'male', tone: 'steady, grounded' },
  { name: 'Puck', gender: 'male', tone: 'light, quick' },
];

export const LANGUAGE_OPTIONS = [
  'auto',
  'telugu',
  'tenglish',
  'english',
  'hindi',
  'hinglish',
  'spanish',
  'french',
  'german',
  'japanese',
] as const;

export interface UltronPreferences {
  voice: VoiceName;
  wakeWordEnabled: boolean;
  theme: ThemeMode;
  userName: string;
  language: string;
}

export const DEFAULT_PREFERENCES: UltronPreferences = {
  voice: DEFAULT_VOICE,
  wakeWordEnabled: true,
  theme: 'black',
  userName: '',
  language: 'auto',
};

export interface ServerStatus {
  configured: boolean;
  model: string;
}

export type LiveServerMessagePayload =
  | { type: 'ready' }
  | { type: 'audio'; data: string }
  | { type: 'interrupted' }
  | { type: 'turn_complete' }
  | { type: 'preview_done' }
  | { type: 'user_transcript'; text: string }
  | { type: 'assistant_transcript'; text: string }
  | { type: 'set_voice'; voice: VoiceName }
  | { type: 'set_theme'; theme: ThemeMode }
  | { type: 'set_language'; language: string }
  | { type: 'get_time_request'; callId?: string }
  | { type: 'go_away'; reason?: string }
  | { type: 'error'; message: string; code?: number };
