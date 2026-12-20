import { useState } from 'react';
import { LANGUAGE_OPTIONS, type ServerStatus } from '../../types/ultron';

export interface ConnectionScreenProps {
  serverStatus: ServerStatus | null;
  lastTestResult: 'idle' | 'testing' | 'ok' | 'failed';
  lastTestError: string | null;
  userName: string;
  language: string;
  onBack: () => void;
  onRunTest: () => Promise<void>;
  onChangeUserName: (name: string) => void;
  onChangeLanguage: (language: string) => void;
}

export function ConnectionScreen({
  serverStatus,
  lastTestResult,
  lastTestError,
  userName,
  language,
  onBack,
  onRunTest,
  onChangeUserName,
  onChangeLanguage,
}: ConnectionScreenProps) {
  const [nameDraft, setNameDraft] = useState(userName);

  const commitName = () => {
    onChangeUserName(nameDraft.trim());
  };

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
            api connection
          </span>
        </header>

        <div className="flex flex-col border-t border-[var(--ultron-divider)]">
          {/* Live endpoint status */}
          <div className="py-6 border-b border-[var(--ultron-divider)] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-light text-[var(--ultron-fg)]">
                live service
              </span>
              <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
                {serverStatus === null
                  ? 'checking'
                  : serverStatus.configured
                    ? 'ready'
                    : 'not configured'}
              </span>
            </div>

            <p className="text-[14px] font-light leading-relaxed text-[var(--ultron-muted)] m-0">
              Voice calls connect through the server bridge using the configured environment credential. Run a handshake test to confirm the live socket opens cleanly.
            </p>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={lastTestResult === 'testing'}
                onClick={() => void onRunTest()}
                className="ultron-mono min-h-[44px] px-5 border border-[var(--ultron-fg)] text-[12px] text-[var(--ultron-fg)] bg-transparent cursor-pointer hover:bg-[var(--ultron-fg)] hover:text-[var(--ultron-bg)] disabled:opacity-40 transition-colors duration-150"
              >
                {lastTestResult === 'testing' ? 'testing' : 'test'}
              </button>

              {lastTestResult !== 'idle' && (
                <span className="ultron-mono text-[12px] text-[var(--ultron-muted)] text-right max-w-[60%] truncate">
                  {lastTestResult === 'ok'
                    ? 'ok'
                    : lastTestResult === 'testing'
                      ? 'connecting'
                      : lastTestError || 'failed'}
                </span>
              )}
            </div>
          </div>

          {/* Optional name substitution for PromptBuilder */}
          <div className="py-6 border-b border-[var(--ultron-divider)] flex flex-col gap-3">
            <label
              htmlFor="ultron-user-name"
              className="text-[15px] font-light text-[var(--ultron-fg)]"
            >
              your name
            </label>
            <div className="flex items-center gap-4">
              <input
                id="ultron-user-name"
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitName();
                }}
                placeholder="not set"
                className="flex-1 min-h-[44px] bg-transparent border-0 border-b border-[var(--ultron-divider)] focus:border-[var(--ultron-fg)] text-[15px] font-light text-[var(--ultron-fg)] placeholder:text-[var(--ultron-muted)] focus:outline-none select-text"
              />
              {nameDraft.trim() !== userName && (
                <button
                  type="button"
                  onClick={commitName}
                  className="ultron-mono min-h-[44px] px-2 text-[12px] text-[var(--ultron-fg)] bg-transparent border-0 cursor-pointer hover:underline"
                >
                  save
                </button>
              )}
            </div>
          </div>

          {/* Language substitution for PromptBuilder */}
          <div className="py-6 border-b border-[var(--ultron-divider)] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-light text-[var(--ultron-fg)]">
                language
              </span>
              <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
                {language}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {LANGUAGE_OPTIONS.map((lang) => {
                const selected = lang === language;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onChangeLanguage(lang)}
                    className={`ultron-mono min-h-[40px] text-[12px] bg-transparent border-0 p-0 cursor-pointer transition-colors duration-150 ${
                      selected
                        ? 'text-[var(--ultron-fg)] underline underline-offset-4'
                        : 'text-[var(--ultron-muted)] hover:text-[var(--ultron-fg)]'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
