import {
  DEFAULT_PREFERENCES,
  DEFAULT_VOICE,
  VOICE_NAMES,
  type ThemeMode,
  type UltronPreferences,
  type VoiceName,
} from '../types/ultron';

const STORAGE_KEY = 'ultron_preferences_v1';

export function loadPreferences(): UltronPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UltronPreferences>;

    const voice: VoiceName = VOICE_NAMES.includes(parsed.voice as VoiceName)
      ? (parsed.voice as VoiceName)
      : DEFAULT_VOICE;

    const theme: ThemeMode = parsed.theme === 'white' ? 'white' : 'black';

    return {
      voice,
      wakeWordEnabled:
        typeof parsed.wakeWordEnabled === 'boolean'
          ? parsed.wakeWordEnabled
          : DEFAULT_PREFERENCES.wakeWordEnabled,
      theme,
      userName: typeof parsed.userName === 'string' ? parsed.userName : '',
      language:
        typeof parsed.language === 'string' && parsed.language.trim()
          ? parsed.language.trim()
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: UltronPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  const root = document.documentElement;
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  if (theme === 'black') {
    root.classList.add('dark');
    metaTheme?.setAttribute('content', '#000000');
  } else {
    root.classList.remove('dark');
    metaTheme?.setAttribute('content', '#FFFFFF');
  }
}
