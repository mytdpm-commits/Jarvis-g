import { useRef, useState } from 'react';
import { FibonacciOrb } from '../orb/FibonacciOrb';
import type { OrbState, ThemeMode } from '../../types/ultron';

const DEBUG_STATES: OrbState[] = ['standby', 'listening', 'thinking', 'speaking'];

export interface HomeScreenProps {
  orbState: OrbState;
  audioLevel: number;
  statusLabel: string;
  theme: ThemeMode;
  onOrbTap: () => void;
  onOpenSettings: () => void;
}

export function HomeScreen({
  orbState,
  audioLevel,
  statusLabel,
  theme,
  onOrbTap,
  onOpenSettings,
}: HomeScreenProps) {
  const [debugVisible, setDebugVisible] = useState(false);
  const [debugState, setDebugState] = useState<OrbState | null>(null);
  const [debugLevel, setDebugLevel] = useState(0.45);
  const [pulseEnabled, setPulseEnabled] = useState(true);
  const longPressTimerRef = useRef<number | null>(null);

  const effectiveState = debugVisible && debugState ? debugState : orbState;
  const effectiveLevel = debugVisible && debugState ? debugLevel : audioLevel;
  const effectiveLabel = debugVisible && debugState ? debugState : statusLabel;

  const startLongPress = () => {
    cancelLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      setDebugVisible((prev) => {
        const next = !prev;
        if (!next) {
          setDebugState(null);
        } else {
          setDebugState(orbState);
        }
        return next;
      });
    }, 500);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  return (
    <main className="ultron-fade-in relative h-full w-full flex flex-col items-center justify-center bg-[var(--ultron-bg)] text-[var(--ultron-fg)] select-none">
      {/* Top-right plain text link: word only, no gear icon */}
      <div className="fixed top-0 right-0 z-10 p-4 sm:p-6">
        <button
          type="button"
          onClick={onOpenSettings}
          className="ultron-mono min-h-[44px] min-w-[44px] px-2 flex items-center justify-end text-[12px] text-[var(--ultron-muted)] hover:text-[var(--ultron-fg)] transition-colors duration-200 cursor-pointer bg-transparent border-0 focus:outline-none focus-visible:underline"
        >
          settings
        </button>
      </div>

      {/* Centered 3D Fibonacci Orb */}
      <div className="flex flex-col items-center justify-center px-6">
        <FibonacciOrb
          state={effectiveState}
          audioLevel={effectiveLevel}
          pulseEnabled={pulseEnabled}
          theme={theme}
          onClick={onOrbTap}
          ariaLabel={
            orbState === 'standby'
              ? 'Start voice conversation with Ultron'
              : 'Stop voice conversation with Ultron'
          }
        />

        {/* Single monospace lowercase status line under the orb; long-press toggles debug row */}
        <button
          type="button"
          onPointerDown={startLongPress}
          onPointerUp={cancelLongPress}
          onPointerLeave={cancelLongPress}
          onPointerCancel={cancelLongPress}
          onContextMenu={(e) => e.preventDefault()}
          className="ultron-mono mt-8 min-h-[44px] px-4 flex items-center justify-center text-[12px] text-[var(--ultron-muted)] cursor-pointer bg-transparent border-0 text-center max-w-[90vw] truncate focus:outline-none focus-visible:text-[var(--ultron-fg)]"
        >
          {effectiveLabel}
        </button>
      </div>

      {/* Hidden debug row toggled by long-pressing the status line */}
      {debugVisible && (
        <div className="ultron-fade-in fixed bottom-6 left-1/2 -translate-x-1/2 w-[min(92vw,460px)] border-t border-[var(--ultron-divider)] pt-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            {DEBUG_STATES.map((st) => {
              const active = effectiveState === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDebugState(st)}
                  className={`ultron-mono min-h-[36px] px-1 text-[11px] bg-transparent border-0 cursor-pointer transition-colors duration-150 ${
                    active
                      ? 'text-[var(--ultron-fg)] underline underline-offset-4'
                      : 'text-[var(--ultron-muted)] hover:text-[var(--ultron-fg)]'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4">
            <label
              htmlFor="ultron-debug-audio"
              className="ultron-mono text-[11px] text-[var(--ultron-muted)] whitespace-nowrap shrink-0 tabular-nums"
            >
              lvl {debugLevel.toFixed(2)}
            </label>
            <input
              id="ultron-debug-audio"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={debugLevel}
              onChange={(e) => setDebugLevel(parseFloat(e.target.value))}
              className="ultron-slider flex-1"
            />
            <button
              type="button"
              onClick={() => setPulseEnabled((p) => !p)}
              className="ultron-mono min-h-[36px] text-[11px] text-[var(--ultron-fg)] bg-transparent border-0 cursor-pointer whitespace-nowrap shrink-0"
            >
              pulse:{pulseEnabled ? 'on' : 'off'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
