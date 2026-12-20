import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applyThemeToDocument,
  loadPreferences,
  savePreferences,
} from './data/preferences';
import { LiveVoiceSession } from './live/liveVoiceSession';
import { WakeWordEngine } from './wake/wakeWordEngine';
import { HomeScreen } from './ui/home/HomeScreen';
import { SettingsScreen } from './ui/settings/SettingsScreen';
import { ConnectionScreen } from './ui/settings/ConnectionScreen';
import { VoicePickerScreen } from './ui/settings/VoicePickerScreen';
import { PhoneControlScreen } from './ui/settings/PhoneControlScreen';
import type {
  AppScreen,
  OrbState,
  ServerStatus,
  ThemeMode,
  UltronPreferences,
  VoiceName,
} from './types/ultron';

const ERROR_DISPLAY_MS = 4500;

export default function App() {
  const [prefs, setPrefs] = useState<UltronPreferences>(() => {
    const initial = loadPreferences();
    applyThemeToDocument(initial.theme);
    return initial;
  });
  const [screen, setScreen] = useState<AppScreen>('home');
  const [orbState, setOrbState] = useState<OrbState>('standby');
  const [audioLevel, setAudioLevel] = useState(0);
  const [overrideStatus, setOverrideStatus] = useState<string | null>(null);
  const [transientError, setTransientError] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [lastTestResult, setLastTestResult] = useState<
    'idle' | 'testing' | 'ok' | 'failed'
  >('idle');
  const [lastTestError, setLastTestError] = useState<string | null>(null);
  const [micPermission, setMicPermission] = useState<
    'granted' | 'denied' | 'prompt' | 'unknown'
  >('unknown');
  const [wakeListening, setWakeListening] = useState(false);

  const prefsRef = useRef<UltronPreferences>(prefs);
  const screenRef = useRef<AppScreen>(screen);
  const orbStateRef = useRef<OrbState>(orbState);
  const micPermRef = useRef(micPermission);
  const sessionRef = useRef<LiveVoiceSession | null>(null);
  const wakeRef = useRef<WakeWordEngine | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const transitioningRef = useRef(false);
  const startLiveSessionRef = useRef<(wakeTriggered?: boolean) => Promise<void>>(
    async () => undefined
  );

  useEffect(() => {
    prefsRef.current = prefs;
    savePreferences(prefs);
    applyThemeToDocument(prefs.theme);
  }, [prefs]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    orbStateRef.current = orbState;
  }, [orbState]);

  useEffect(() => {
    micPermRef.current = micPermission;
  }, [micPermission]);

  const showTransientError = useCallback((message: string) => {
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
    }
    setTransientError(message.toLowerCase());
    errorTimerRef.current = window.setTimeout(() => {
      setTransientError(null);
      errorTimerRef.current = null;
    }, ERROR_DISPLAY_MS);
  }, []);

  const refreshServerStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/status');
      if (!res.ok) return;
      const data = (await res.json()) as ServerStatus;
      setServerStatus(data);
    } catch {
      // keep previous status
    }
  }, []);

  const refreshMicPermission = useCallback(async () => {
    try {
      if (!navigator.permissions?.query) return;
      const status = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      setMicPermission(status.state);
      status.onchange = () => {
        setMicPermission(status.state);
      };
    } catch {
      setMicPermission('unknown');
    }
  }, []);

  useEffect(() => {
    void refreshServerStatus();
    void refreshMicPermission();

    const onFocus = () => {
      void refreshMicPermission();
      void refreshServerStatus();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshMicPermission, refreshServerStatus]);

  const stopWakeEngine = useCallback(() => {
    wakeRef.current?.stop();
  }, []);

  const startWakeIfEligible = useCallback(() => {
    if (
      transitioningRef.current ||
      !prefsRef.current.wakeWordEnabled ||
      screenRef.current !== 'home' ||
      sessionRef.current?.isActive() ||
      micPermRef.current === 'denied'
    ) {
      return;
    }
    wakeRef.current?.start();
  }, []);

  const startLiveSession = useCallback(async (wakeTriggered = false) => {
    if (sessionRef.current?.isActive() || transitioningRef.current) return;
    transitioningRef.current = true;

    try {
      // One mic owner at a time: fully stop SpeechRecognition and wait 150ms for release
      if (wakeRef.current) {
        await wakeRef.current.stopAndWait(150);
      }

      if (serverStatus && !serverStatus.configured) {
        showTransientError('api key not configured on server');
        return;
      }

      const session = new LiveVoiceSession(
        {
          voice: prefsRef.current.voice,
          userName: prefsRef.current.userName,
          language: prefsRef.current.language,
          wakeTriggered,
        },
        {
          onStateChange: (next) => setOrbState(next),
          onStatusText: (text) => setOverrideStatus(text),
          onAudioLevel: (lvl) => setAudioLevel(lvl),
          onError: (msg) => showTransientError(msg),
          onVoiceChange: (voice: VoiceName) => {
            setPrefs((prev) => ({ ...prev, voice }));
          },
          onThemeChange: (theme: ThemeMode) => {
            setPrefs((prev) => ({ ...prev, theme }));
          },
          onLanguageChange: (language: string) => {
            setPrefs((prev) => ({ ...prev, language }));
          },
          onSessionEnd: () => {
            sessionRef.current = null;
            setMicPermission((prev) => (prev === 'unknown' ? 'granted' : prev));
            window.setTimeout(() => {
              startWakeIfEligible();
            }, 350);
          },
        }
      );

      sessionRef.current = session;
      await session.start();
      if (sessionRef.current === session) {
        setMicPermission('granted');
      }
    } finally {
      transitioningRef.current = false;
    }
  }, [serverStatus, showTransientError, startWakeIfEligible]);

  useEffect(() => {
    startLiveSessionRef.current = startLiveSession;
  }, [startLiveSession]);

  const stopLiveSession = useCallback(() => {
    sessionRef.current?.stop();
    sessionRef.current = null;
  }, []);

  useEffect(() => {
    wakeRef.current = new WakeWordEngine({
      onWake: () => {
        void startLiveSessionRef.current(true);
      },
      onActiveChange: (listening) => {
        setWakeListening(listening);
      },
      onPermissionDenied: () => {
        setMicPermission('denied');
        showTransientError('allow microphone for wake word');
      },
    });
    return () => {
      wakeRef.current?.stop();
      wakeRef.current = null;
      sessionRef.current?.stop();
      sessionRef.current = null;
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
      }
    };
  }, [showTransientError]);

  // Synchronize wake word ownership automatically without requiring a tap on the orb
  useEffect(() => {
    if (
      screen === 'home' &&
      prefs.wakeWordEnabled &&
      micPermission !== 'denied' &&
      orbState === 'standby' &&
      !sessionRef.current?.isActive()
    ) {
      startWakeIfEligible();
    } else {
      stopWakeEngine();
    }
  }, [screen, prefs.wakeWordEnabled, micPermission, orbState, startWakeIfEligible, stopWakeEngine]);

  // If browser blocked auto-starting SpeechRecognition before any gesture, arm it on first interaction
  useEffect(() => {
    const retryWake = () => {
      if (
        screenRef.current === 'home' &&
        prefsRef.current.wakeWordEnabled &&
        micPermRef.current !== 'denied' &&
        !sessionRef.current?.isActive() &&
        !wakeRef.current?.isRunning()
      ) {
        startWakeIfEligible();
      }
    };
    window.addEventListener('pointerdown', retryWake, { passive: true });
    window.addEventListener('keydown', retryWake, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', retryWake);
      window.removeEventListener('keydown', retryWake);
    };
  }, [startWakeIfEligible]);

  const handleOrbTap = useCallback(() => {
    if (sessionRef.current?.isActive()) {
      stopLiveSession();
    } else {
      void startLiveSession();
    }
  }, [startLiveSession, stopLiveSession]);

  const handleOpenSettings = useCallback(() => {
    stopWakeEngine();
    if (sessionRef.current?.isActive()) {
      stopLiveSession();
    }
    setScreen('settings');
  }, [stopLiveSession, stopWakeEngine]);

  const handleRunConnectionTest = useCallback(async () => {
    setLastTestResult('testing');
    setLastTestError(null);
    try {
      const res = await fetch('/api/test-live', { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setLastTestResult('ok');
        setLastTestError(null);
        void refreshServerStatus();
      } else {
        setLastTestResult('failed');
        setLastTestError(data.error || 'failed');
      }
    } catch {
      setLastTestResult('failed');
      setLastTestError('network error');
    }
  }, [refreshServerStatus]);

  const handleRequestMic = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) {
        track.stop();
      }
      setMicPermission('granted');
    } catch (err) {
      if (err instanceof Error && err.name === 'NotAllowedError') {
        setMicPermission('denied');
      }
    }
  }, []);

  const statusLabel = (() => {
    if (transientError) return transientError;
    if (serverStatus && !serverStatus.configured) {
      return 'server api key not configured';
    }
    if (overrideStatus) return overrideStatus;
    if (orbState === 'standby' && prefs.wakeWordEnabled && wakeListening) {
      return 'say ultron';
    }
    return orbState;
  })();

  const connectionLabel = (() => {
    if (lastTestResult === 'ok') return 'ok';
    if (lastTestResult === 'failed') return 'failed';
    if (serverStatus === null) return 'checking';
    return serverStatus.configured ? 'ready' : 'not set';
  })();

  if (screen === 'settings') {
    return (
      <SettingsScreen
        connectionLabel={connectionLabel}
        voice={prefs.voice}
        wakeWordEnabled={prefs.wakeWordEnabled}
        theme={prefs.theme}
        phoneControlEnabled={micPermission === 'granted'}
        onBack={() => setScreen('home')}
        onOpenConnection={() => setScreen('connection')}
        onOpenVoice={() => setScreen('voice')}
        onToggleWakeWord={() =>
          setPrefs((prev) => ({
            ...prev,
            wakeWordEnabled: !prev.wakeWordEnabled,
          }))
        }
        onToggleTheme={() =>
          setPrefs((prev) => ({
            ...prev,
            theme: prev.theme === 'black' ? 'white' : 'black',
          }))
        }
        onOpenPhoneControl={() => setScreen('phone-control')}
      />
    );
  }

  if (screen === 'connection') {
    return (
      <ConnectionScreen
        serverStatus={serverStatus}
        lastTestResult={lastTestResult}
        lastTestError={lastTestError}
        userName={prefs.userName}
        language={prefs.language}
        onBack={() => setScreen('settings')}
        onRunTest={handleRunConnectionTest}
        onChangeUserName={(userName) =>
          setPrefs((prev) => ({ ...prev, userName }))
        }
        onChangeLanguage={(language) =>
          setPrefs((prev) => ({ ...prev, language }))
        }
      />
    );
  }

  if (screen === 'voice') {
    return (
      <VoicePickerScreen
        selectedVoice={prefs.voice}
        onSelectVoice={(voice) => setPrefs((prev) => ({ ...prev, voice }))}
        onBack={() => setScreen('settings')}
      />
    );
  }

  if (screen === 'phone-control') {
    return (
      <PhoneControlScreen
        micPermission={micPermission}
        onRequestMic={handleRequestMic}
        onBack={() => setScreen('settings')}
      />
    );
  }

  return (
    <HomeScreen
      orbState={orbState}
      audioLevel={audioLevel}
      statusLabel={statusLabel}
      theme={prefs.theme}
      onOrbTap={handleOrbTap}
      onOpenSettings={handleOpenSettings}
    />
  );
}
