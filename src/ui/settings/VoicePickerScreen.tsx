import { useEffect, useRef, useState } from 'react';
import { VoicePreviewPlayer } from '../../live/voicePreviewPlayer';
import { VOICE_OPTIONS, type VoiceName } from '../../types/ultron';

export interface VoicePickerScreenProps {
  selectedVoice: VoiceName;
  onSelectVoice: (voice: VoiceName) => void;
  onBack: () => void;
}

export function VoicePickerScreen({
  selectedVoice,
  onSelectVoice,
  onBack,
}: VoicePickerScreenProps) {
  const playerRef = useRef<VoicePreviewPlayer | null>(null);
  const [previewingVoice, setPreviewingVoice] = useState<VoiceName | null>(null);
  const [previewStatus, setPreviewStatus] = useState<string | null>(null);

  useEffect(() => {
    playerRef.current = new VoicePreviewPlayer();
    return () => {
      playerRef.current?.stop();
      playerRef.current = null;
    };
  }, []);

  const handlePlayToggle = (voice: VoiceName) => {
    onSelectVoice(voice);

    if (previewingVoice === voice) {
      playerRef.current?.stop();
      setPreviewingVoice(null);
      setPreviewStatus(null);
      return;
    }

    setPreviewingVoice(voice);
    setPreviewStatus('connecting');
    playerRef.current?.play(voice, {
      onStatus: (status, message) => {
        if (status === 'connecting') {
          setPreviewStatus('connecting');
        } else if (status === 'playing') {
          setPreviewStatus('playing');
        } else if (status === 'done') {
          setPreviewingVoice(null);
          setPreviewStatus(null);
        } else if (status === 'error') {
          setPreviewingVoice(null);
          setPreviewStatus(message || 'failed');
        }
      },
    });
  };

  return (
    <main className="ultron-fade-in h-full w-full flex flex-col bg-[var(--ultron-bg)] text-[var(--ultron-fg)] overflow-y-auto">
      <div className="w-full max-w-[640px] mx-auto px-6 sm:px-10 py-6 sm:py-10 flex flex-col flex-1">
        <header className="flex items-center justify-between mb-12">
          <button
            type="button"
            onClick={() => {
              playerRef.current?.stop();
              onBack();
            }}
            className="ultron-mono min-h-[44px] min-w-[44px] flex items-center text-[12px] text-[var(--ultron-muted)] hover:text-[var(--ultron-fg)] transition-colors duration-200 cursor-pointer bg-transparent border-0 p-0 focus:outline-none focus-visible:underline"
          >
            back
          </button>
          <span className="ultron-mono text-[12px] text-[var(--ultron-fg)]">
            voice
          </span>
        </header>

        <section
          aria-label="Available voices"
          className="flex flex-col border-t border-[var(--ultron-divider)]"
        >
          {VOICE_OPTIONS.map((option) => {
            const isSelected = option.name === selectedVoice;
            const isPreviewing = option.name === previewingVoice;

            return (
              <div
                key={option.name}
                className="min-h-[72px] py-4 flex items-center justify-between border-b border-[var(--ultron-divider)] gap-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectVoice(option.name)}
                  className="flex-1 flex flex-col items-start text-left bg-transparent border-0 p-0 min-h-[44px] justify-center cursor-pointer hover:opacity-75 transition-opacity duration-150 focus:outline-none"
                >
                  <div className="flex items-baseline gap-3">
                    <span
                      className={`text-[16px] tracking-wide ${
                        isSelected
                          ? 'font-normal text-[var(--ultron-fg)]'
                          : 'font-light text-[var(--ultron-muted)]'
                      }`}
                    >
                      {option.name.toLowerCase()}
                    </span>
                    <span className="text-[12px] font-light text-[var(--ultron-muted)]">
                      {option.gender} · {option.tone}
                    </span>
                  </div>
                  {isSelected && (
                    <span className="ultron-mono text-[10px] text-[var(--ultron-fg)] mt-1">
                      active
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handlePlayToggle(option.name)}
                  className="ultron-mono min-h-[44px] min-w-[64px] px-3 text-[12px] text-[var(--ultron-fg)] border border-[var(--ultron-divider)] hover:border-[var(--ultron-fg)] bg-transparent cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  {isPreviewing
                    ? previewStatus === 'connecting'
                      ? 'wait'
                      : 'stop'
                    : 'play'}
                </button>
              </div>
            );
          })}
        </section>

        {previewStatus && !previewingVoice && (
          <p className="ultron-mono text-[11px] text-[var(--ultron-muted)] mt-6">
            {previewStatus}
          </p>
        )}
      </div>
    </main>
  );
}
