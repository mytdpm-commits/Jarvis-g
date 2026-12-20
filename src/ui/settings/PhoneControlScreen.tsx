import { isWakeWordSupported } from '../../wake/wakeWordEngine';

export interface PhoneControlScreenProps {
  micPermission: 'granted' | 'denied' | 'prompt' | 'unknown';
  onRequestMic: () => Promise<void>;
  onBack: () => void;
}

export function PhoneControlScreen({
  micPermission,
  onRequestMic,
  onBack,
}: PhoneControlScreenProps) {
  const wakeSupported = isWakeWordSupported();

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
            phone control
          </span>
        </header>

        <div className="flex flex-col border-t border-[var(--ultron-divider)]">
          {/* Microphone permission */}
          <div className="py-6 border-b border-[var(--ultron-divider)] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-light text-[var(--ultron-fg)]">
                microphone access
              </span>
              <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
                {micPermission === 'granted' ? 'on' : micPermission}
              </span>
            </div>
            <p className="text-[14px] font-light leading-relaxed text-[var(--ultron-muted)] m-0">
              Required for live voice calls and wake phrase detection. Only one audio engine holds the microphone at a time.
            </p>
            <div>
              <button
                type="button"
                onClick={() => void onRequestMic()}
                className="ultron-mono min-h-[44px] px-5 border border-[var(--ultron-fg)] text-[12px] text-[var(--ultron-fg)] bg-transparent cursor-pointer hover:bg-[var(--ultron-fg)] hover:text-[var(--ultron-bg)] transition-colors duration-150"
              >
                {micPermission === 'granted' ? 'recheck mic' : 'allow mic'}
              </button>
            </div>
          </div>

          {/* Wake word capability */}
          <div className="py-6 border-b border-[var(--ultron-divider)] flex items-center justify-between">
            <div className="flex flex-col gap-1 pr-4">
              <span className="text-[15px] font-light text-[var(--ultron-fg)]">
                wake phrases
              </span>
              <span className="text-[13px] font-light text-[var(--ultron-muted)]">
                hey ultron · ok ultron · ultron
              </span>
            </div>
            <span className="ultron-mono text-[12px] text-[var(--ultron-muted)] shrink-0">
              {wakeSupported ? 'available' : 'tap orb'}
            </span>
          </div>

          {/* Android project download */}
          <div className="py-6 border-b border-[var(--ultron-divider)] flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-light text-[var(--ultron-fg)]">
                native android project
              </span>
              <span className="ultron-mono text-[12px] text-[var(--ultron-muted)]">
                kotlin · compose
              </span>
            </div>
            <p className="text-[14px] font-light leading-relaxed text-[var(--ultron-muted)] m-0">
              Download the complete Kotlin and Jetpack Compose Gradle project (com.ultron.assistant, min SDK 26) with a GitHub Actions workflow to build app-debug.apk.
            </p>
            <div>
              <a
                href="/api/download/android-project"
                download="ultron-android.zip"
                className="ultron-mono inline-flex items-center min-h-[44px] px-5 border border-[var(--ultron-fg)] text-[12px] text-[var(--ultron-fg)] no-underline bg-transparent hover:bg-[var(--ultron-fg)] hover:text-[var(--ultron-bg)] transition-colors duration-150"
              >
                download android zip
              </a>
            </div>
          </div>

          {/* Android Accessibility explainer */}
          <div className="py-6 border-b border-[var(--ultron-divider)] flex flex-col gap-4">
            <span className="text-[15px] font-light text-[var(--ultron-fg)]">
              android accessibility setup
            </span>
            <p className="text-[14px] font-light leading-relaxed text-[var(--ultron-muted)] m-0">
              On Android devices, Ultron uses an Accessibility Service to perform hands-free navigation and screen actions only when requested. For Android 13+ sideloaded APKs, restricted settings must be allowed once.
            </p>
            <ol className="m-0 pl-5 flex flex-col gap-2 text-[14px] font-light leading-relaxed text-[var(--ultron-fg)]">
              <li>Open Android App info for Ultron.</li>
              <li>Tap the three dots menu in the top-right corner.</li>
              <li>Choose Allow restricted settings and confirm.</li>
              <li>Return to Settings, open Accessibility, and enable Ultron.</li>
            </ol>
          </div>
        </div>
      </div>
    </main>
  );
}
