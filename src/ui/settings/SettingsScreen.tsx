import type { ThemeMode, VoiceName } from '../../types/ultron';

export interface SettingsScreenProps {
  connectionLabel: string;
  voice: VoiceName;
  wakeWordEnabled: boolean;
  theme: ThemeMode;
  phoneControlEnabled: boolean;
  onBack: () => void;
  onOpenConnection: () => void;
  onOpenVoice: () => void;
  onToggleWakeWord: () => void;
  onToggleTheme: () => void;
  onOpenPhoneControl: () => void;
}

export function SettingsScreen({
  connectionLabel,
  voice,
  wakeWordEnabled,
  theme,
  phoneControlEnabled,
  onBack,
  onOpenConnection,
  onOpenVoice,
  onToggleWakeWord,
  onToggleTheme,
  onOpenPhoneControl,
}: SettingsScreenProps) {
  return (
    <main className="ultron-fade-in h-full w-full flex flex-col bg-[var(--ultron-bg)] text-[var(--ultron-fg)] overflow-y-auto">
      <div className="w-full max-w-[640px] mx-auto px-6 sm:px-10 py-6 sm:py-10 flex flex-col flex-1">
        <header className="flex items-center justify-between mb-12">
          <button
            type="button"
            onClick={onBack}
            className="ultron-mono min-h-[44px] min-w-[44px] flex items-center text-[12px] text-[var(--ultron-muted)] hover:text-[var(--ultron-fg)] transition-colors duration-200 cursor-pointer bg-transparent border-0 p-0 focus:outline-none focus-visible:underline"
          >
            back
          </button>
          <span className="ultron-mono text-[12px] text-[var(--ultron-fg)]">
            settings
          </span>
        </header>

        {/* Exactly five left-aligned rows separated by 1px hairline dividers */}
        <section aria-label="Settings options" className="flex flex-col border-t border-[var(--ultron-divider)]">
          {/* Row 1: connection */}
          <button
            type="button"
            onClick={onOpenConnection}
            className="w-full min-h-[72px] py-5 flex items-center justify-between border-b border-[var(--ultron-divider)] bg-transparent text-left cursor-pointer hover:opacity-75 transition-opacity duration-150 focus:outline-none focus-visible:opacity-60"
          >
            <span className="text-[16px] font-light tracking-wide text-[var(--ultron-fg)]">
              api connection
            </span>
            <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
              {connectionLabel}
            </span>
          </button>

          {/* Row 2: voice */}
          <button
            type="button"
            onClick={onOpenVoice}
            className="w-full min-h-[72px] py-5 flex items-center justify-between border-b border-[var(--ultron-divider)] bg-transparent text-left cursor-pointer hover:opacity-75 transition-opacity duration-150 focus:outline-none focus-visible:opacity-60"
          >
            <span className="text-[16px] font-light tracking-wide text-[var(--ultron-fg)]">
              voice
            </span>
            <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
              {voice.toLowerCase()}
            </span>
          </button>

          {/* Row 3: wake word */}
          <button
            type="button"
            role="switch"
            aria-checked={wakeWordEnabled}
            onClick={onToggleWakeWord}
            className="w-full min-h-[72px] py-5 flex items-center justify-between border-b border-[var(--ultron-divider)] bg-transparent text-left cursor-pointer hover:opacity-75 transition-opacity duration-150 focus:outline-none focus-visible:opacity-60"
          >
            <span className="text-[16px] font-light tracking-wide text-[var(--ultron-fg)]">
              wake word
            </span>
            <div className="flex items-center gap-3">
              <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
                {wakeWordEnabled ? 'on' : 'off'}
              </span>
              <span
                aria-hidden="true"
                className="relative inline-flex items-center w-10 h-5 border border-[var(--ultron-fg)] rounded-full transition-colors duration-150"
              >
                <span
                  className={`block w-3 h-3 rounded-full bg-[var(--ultron-fg)] transition-transform duration-150 ${
                    wakeWordEnabled ? 'translate-x-[22px]' : 'translate-x-[3px] opacity-35'
                  }`}
                />
              </span>
            </div>
          </button>

          {/* Row 4: theme */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full min-h-[72px] py-5 flex items-center justify-between border-b border-[var(--ultron-divider)] bg-transparent text-left cursor-pointer hover:opacity-75 transition-opacity duration-150 focus:outline-none focus-visible:opacity-60"
          >
            <span className="text-[16px] font-light tracking-wide text-[var(--ultron-fg)]">
              theme
            </span>
            <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
              {theme}
            </span>
          </button>

          {/* Row 5: phone control */}
          <button
            type="button"
            onClick={onOpenPhoneControl}
            className="w-full min-h-[72px] py-5 flex items-center justify-between border-b border-[var(--ultron-divider)] bg-transparent text-left cursor-pointer hover:opacity-75 transition-opacity duration-150 focus:outline-none focus-visible:opacity-60"
          >
            <span className="text-[16px] font-light tracking-wide text-[var(--ultron-fg)]">
              phone control
            </span>
            <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
              {phoneControlEnabled ? 'on' : 'off'}
            </span>
          </button>
        </section>
      </div>
    </main>
  );
}
