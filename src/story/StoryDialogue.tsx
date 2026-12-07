import React, { useEffect, useRef, useState } from 'react';
import { DialogueLine, StoryEmotion, StorySpeakerId } from './storyTypes';

interface StoryDialogueProps {
  lines: readonly DialogueLine[];
  currentIndex: number;
  cinematicLetterbox?: boolean;
  isPortrait?: boolean;
  onToggleOrientation?: () => void;
  onBlipChar: (speakerId: StorySpeakerId, charIndex: number) => void;
  onStopBlip: () => void;
  onAdvance: () => void;
}

/**
 * Stylized Low-Poly Egyptian Character Portrait Badge (100% inline SVG, zero external assets).
 * Renders distinct silhouettes & facial emotions matching the comic-book cutscene references.
 */
const StoryCharacterPortrait: React.FC<{
  speakerId: StorySpeakerId;
  emotion: StoryEmotion;
  isSpeaking?: boolean;
  mouthOpen?: boolean;
}> = ({ speakerId, emotion, isSpeaking = false, mouthOpen = false }) => {
  const isAngry = emotion === 'angry' || emotion === 'smug';
  const isSmiling = emotion === 'smiling' || emotion === 'warm' || emotion === 'shy';

  const bgGradient =
    speakerId === 'landlord'
      ? isSmiling
        ? '#5b3c20'
        : '#4c1d18'
      : speakerId === 'benefactor'
        ? '#3f4b38'
        : speakerId === 'uncle_ahmed'
          ? '#4b3722'
          : speakerId === 'salma'
            ? '#52293e'
            : speakerId === 'abu_anas'
              ? '#3f1e26'
              : '#2b3c4d';

  const skinColor =
    speakerId === 'salma'
      ? '#f0c4a0'
      : speakerId === 'uncle_ahmed'
        ? '#e8b68e'
        : speakerId === 'landlord'
          ? '#d6976c'
          : speakerId === 'abu_anas'
            ? '#cc8c62'
            : '#dca175';

  const hairColor =
    speakerId === 'uncle_ahmed'
      ? '#e5e7eb'
      : speakerId === 'salma'
        ? '#5b2144' // neat hijab/scarf tone
        : '#241a15';

  return (
    <div
      data-portrait-speaking={isSpeaking ? 'true' : 'false'}
      className={`relative w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-full border-[3px] overflow-hidden shrink-0 flex items-center justify-center transition-transform duration-100 ${
        isSpeaking
          ? 'border-[#ffd966] ring-4 ring-[#ffd966]/35 shadow-[0_0_22px_rgba(255,217,102,0.5)]'
          : 'border-[#e6b35a] shadow-[0_6px_16px_rgba(0,0,0,0.55)]'
      }`}
      style={{
        backgroundColor: bgGradient,
        transform: isSpeaking ? (mouthOpen ? 'translateY(-2px) scale(1.03)' : 'translateY(0px) scale(1.0)') : 'none',
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 80 80" className="w-full h-full">
        {/* Subtle radial glow */}
        <circle cx="40" cy="40" r="38" fill={bgGradient} />
        <circle cx="40" cy="34" r="24" fill="rgba(255,224,160,0.12)" />

        {/* Shoulders / Outfit */}
        {speakerId === 'landlord' && (
          <>
            <path d="M12 80 L22 57 L58 57 L68 80 Z" fill="#2e2925" />
            {/* Beige traditional scarf */}
            <path d="M24 56 Q40 66 56 56 L54 66 Q40 73 26 66 Z" fill="#cfc2a8" />
          </>
        )}
        {speakerId === 'benefactor' && (
          <>
            <path d="M12 80 L22 57 L58 57 L68 80 Z" fill="#6f5a42" />
            <path d="M32 57 L48 57 L45 80 L35 80 Z" fill="#ebe7dc" />
          </>
        )}
        {speakerId === 'uncle_ahmed' && (
          <>
            <path d="M12 80 L22 57 L58 57 L68 80 Z" fill="#e5d7c4" />
            {/* Patterned Egyptian scarf collar */}
            <path d="M25 56 Q40 65 55 56 L53 64 Q40 71 27 64 Z" fill="#f3f4f6" />
            <circle cx="33" cy="61" r="1.7" fill="#1f2937" />
            <circle cx="40" cy="63" r="1.7" fill="#1f2937" />
            <circle cx="47" cy="61" r="1.7" fill="#1f2937" />
          </>
        )}
        {speakerId === 'player' && (
          <>
            <path d="M12 80 L22 57 L58 57 L68 80 Z" fill="#2563eb" />
            <path d="M33 57 L47 57 L44 69 L36 69 Z" fill="#f8fafc" />
          </>
        )}
        {speakerId === 'salma' && (
          <>
            <path d="M12 80 L20 56 L60 56 L68 80 Z" fill="#9d174d" />
            {/* Hijab drape */}
            <path d="M19 36 C19 15 61 15 61 36 L63 64 Q40 72 17 64 Z" fill="#701a4b" />
          </>
        )}
        {speakerId === 'abu_anas' && (
          <>
            <path d="M12 80 L22 57 L58 57 L68 80 Z" fill="#7f1d1d" />
            <path d="M32 57 L48 57 L45 72 L35 72 Z" fill="#111827" />
          </>
        )}

        {/* Low-poly neck & faceted head */}
        <rect x="34" y="48" width="12" height="11" rx="3" fill={skinColor} />
        <polygon
          points="24,26 40,17 56,26 55,46 46,55 34,55 25,46"
          fill={skinColor}
          stroke="rgba(40,20,10,0.22)"
          strokeWidth="1.2"
        />
        {/* Subtle low-poly cheek facet */}
        <polygon points="40,17 56,26 55,46 46,55 40,55" fill="rgba(0,0,0,0.06)" />

        {/* Hair / Cap */}
        {speakerId === 'uncle_ahmed' ? (
          <path d="M23 28 C24 14 56 14 57 28 L55 24 L25 24 Z" fill="#e5e7eb" />
        ) : speakerId === 'salma' ? (
          <path d="M23 28 C25 18 55 18 57 28 Q40 22 23 28 Z" fill="#861957" />
        ) : (
          <path d="M23 29 L26 17 L40 14 L54 17 L57 29 L53 23 L27 23 Z" fill={hairColor} />
        )}

        {/* Eyebrows */}
        {isAngry ? (
          <>
            <path d="M28 31 L37 34" stroke="#1f1410" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M52 31 L43 34" stroke="#1f1410" strokeWidth="2.6" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M28 32 Q33 29 37 31" stroke="#241812" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M43 31 Q47 29 52 32" stroke="#241812" strokeWidth="2" fill="none" strokeLinecap="round" />
          </>
        )}

        {/* Eyes */}
        <circle cx="33" cy="37" r="2.6" fill="#1b120d" />
        <circle cx="47" cy="37" r="2.6" fill="#1b120d" />
        <circle cx="33.8" cy="36.2" r="0.85" fill="#ffffff" />
        <circle cx="47.8" cy="36.2" r="0.85" fill="#ffffff" />

        {/* Nose */}
        <path d="M40 37 L38.5 43 L41.5 43" fill="none" stroke="rgba(90,48,25,0.45)" strokeWidth="1.4" strokeLinecap="round" />

        {/* Mustache for Landlord, Uncle Ahmed, Abu Anas */}
        {speakerId === 'landlord' && (
          <path d="M31 46 Q40 42 49 46 L48 49 Q40 46.5 32 49 Z" fill="#1d1410" />
        )}
        {speakerId === 'uncle_ahmed' && (
          <path d="M32 46 Q40 43 48 46 L47 48.5 Q40 46.5 33 48.5 Z" fill="#e5e7eb" />
        )}
        {speakerId === 'abu_anas' && (
          <path d="M31 46 L40 44 L49 46 L47 48 L33 48 Z" fill="#1b1410" />
        )}

        {/* Mouth by speaking state & emotion */}
        {isSpeaking && mouthOpen ? (
          <ellipse
            cx="40"
            cy="50"
            rx={isAngry ? 5.2 : 4.2}
            ry={isAngry ? 3.2 : 2.6}
            fill="#3b120c"
            stroke="#5c2818"
            strokeWidth="1.2"
          />
        ) : isAngry ? (
          <path d="M34 50 Q40 46.5 46 50" fill="none" stroke="#451a12" strokeWidth="2.2" strokeLinecap="round" />
        ) : isSmiling ? (
          <path d="M34 48 Q40 53.5 46 48" fill="none" stroke="#5c2818" strokeWidth="2.1" strokeLinecap="round" />
        ) : (
          <path d="M35 49.5 L45 49.5" stroke="#5c2818" strokeWidth="2" strokeLinecap="round" />
        )}

        {/* Rosy cheeks for Salma */}
        {speakerId === 'salma' && (
          <>
            <circle cx="29" cy="43" r="2.6" fill="rgba(244,114,182,0.35)" />
            <circle cx="51" cy="43" r="2.6" fill="rgba(244,114,182,0.35)" />
          </>
        )}
      </svg>
    </div>
  );
};

/**
 * Comic-Book Cutscene Engine matching the attached 16:9 dark-brown & gold reference cards.
 * - Top/bottom cinematic letterbox bars during pure cutscenes
 * - Right-aligned (RTL) circular character portrait + Gold Speaker Name + Typewriter Arabic text
 * - Strictly stops/disconnects voice blip audio the exact millisecond typing finishes, skips, or unmounts
 */
export const StoryDialogue: React.FC<StoryDialogueProps> = ({
  lines,
  currentIndex,
  cinematicLetterbox = true,
  isPortrait = false,
  onToggleOrientation,
  onBlipChar,
  onStopBlip,
  onAdvance,
}) => {
  const line = lines[currentIndex];
  const [visibleChars, setVisibleChars] = useState(0);
  const onBlipRef = useRef(onBlipChar);
  const onStopRef = useRef(onStopBlip);
  const typingTimerRef = useRef<number | null>(null);
  onBlipRef.current = onBlipChar;
  onStopRef.current = onStopBlip;

  const fullText = line?.text ?? '';
  const isTypingDone = visibleChars >= fullText.length;

  useEffect(() => {
    if (typingTimerRef.current !== null) {
      window.clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (!line) {
      onStopRef.current();
      return;
    }

    setVisibleChars(0);
    onStopRef.current();

    let count = 0;
    let blipCounter = 0;
    const text = line.text;

    const timerId = window.setInterval(() => {
      count += 1;
      if (count >= text.length) {
        setVisibleChars(text.length);
        window.clearInterval(timerId);
        if (typingTimerRef.current === timerId) typingTimerRef.current = null;
        // CRITICAL: Immediately stop & disconnect voice blip audio the exact millisecond text ends
        onStopRef.current();
        return;
      }
      setVisibleChars(count);
      const ch = text[count - 1];
      if (ch && ch.trim().length > 0 && ch !== '.' && ch !== '،') {
        blipCounter += 1;
        // Fire crisp blip every 2 non-space chars for authentic Deltarune-like cadence
        if (blipCounter % 2 === 1) {
          onBlipRef.current(line.speakerId, count);
        }
      }
    }, 34);
    typingTimerRef.current = timerId;

    return () => {
      window.clearInterval(timerId);
      if (typingTimerRef.current === timerId) typingTimerRef.current = null;
      onStopRef.current();
    };
  }, [line?.id, line?.text, line?.speakerId]);

  if (!line) return null;

  const handleBoxClick = () => {
    // CRITICAL: Always hard-stop any active blip immediately on tap
    onStopRef.current();
    if (!isTypingDone) {
      if (typingTimerRef.current !== null) {
        window.clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      setVisibleChars(fullText.length);
      return;
    }
    onAdvance();
  };

  return (
    <div
      data-story-dialogue="true"
      className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between"
    >
      {/* Top cinematic letterbox bar with optional quick orientation flip */}
      <div
        className={`w-full bg-[#0e0704]/95 border-b border-[#e6b35a]/25 transition-all duration-300 flex items-center justify-end px-3 ${
          cinematicLetterbox ? 'h-8 sm:h-9 opacity-100' : 'h-0 opacity-0'
        }`}
      >
        {cinematicLetterbox && onToggleOrientation && (
          <button
            type="button"
            data-story-cutscene-rotate="true"
            data-story-hud-control="true"
            onClick={(e) => {
              e.stopPropagation();
              onToggleOrientation();
            }}
            className="pointer-events-auto px-2.5 py-0.5 rounded-lg border border-[#e6b35a]/60 bg-[#2a150b] text-[#ffd966] text-[11px] font-black cursor-pointer active:scale-95"
          >
            {isPortrait ? 'اقلب بالعرض 📺' : 'اقلب بالطول 📱'}
          </button>
        )}
      </div>

      {/* Bottom-center dark brown & gold comic dialogue panel */}
      <div
        className="mt-auto w-full flex flex-col items-center px-3 sm:px-6 pb-3 sm:pb-4 pointer-events-auto"
        style={{ paddingBottom: cinematicLetterbox ? '10px' : '16px' }}
      >
        <button
          type="button"
          data-story-dialogue-box="true"
          data-story-hud-control="true"
          dir="rtl"
          onClick={handleBoxClick}
          className="relative w-full max-w-[680px] text-right rounded-[24px] border-[3px] border-[#e6b35a] px-4 py-3 sm:px-5 sm:py-3.5 shadow-[0_14px_36px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,236,184,0.22)] cursor-pointer active:scale-[0.995] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd966]"
          style={{
            background: 'linear-gradient(180deg, rgba(50,28,15,0.97) 0%, rgba(30,16,9,0.98) 100%)',
            fontFamily: "'Cairo', sans-serif",
          }}
        >
          {/* Speaker Name Gold Plaque riding the top-right edge */}
          <div
            data-story-speaker-name="true"
            className="inline-flex items-center px-3.5 py-0.5 mb-1.5 rounded-xl border-2 border-[#e6b35a] bg-[#2a150b] text-[#ffd966] text-xs sm:text-sm font-black shadow-md"
          >
            {line.speakerName}
          </div>

          {/* Right-aligned Portrait Badge + Typewriter Text */}
          <div className="flex items-center gap-3.5 sm:gap-4">
            <StoryCharacterPortrait
              speakerId={line.speakerId}
              emotion={line.emotion}
              isSpeaking={!isTypingDone}
              mouthOpen={!isTypingDone && Math.floor(visibleChars / 2) % 2 === 1}
            />

            <div className="flex-1 min-w-0">
              <p
                data-story-dialogue-text="true"
                className="text-[#fff8eb] text-sm sm:text-lg font-extrabold leading-relaxed min-h-[2.6em]"
              >
                {fullText.slice(0, visibleChars)}
                {!isTypingDone && (
                  <span className="inline-block w-1.5 h-4 mr-1 align-middle bg-[#ffd966]" />
                )}
              </p>

              <div className="mt-1 flex items-center justify-between text-[11px] font-bold text-[#e6b35a]">
                <span className="tabular-nums opacity-75">
                  {currentIndex + 1} / {lines.length}
                </span>
                <span className="flex items-center gap-1 text-[#ffd966]">
                  {isTypingDone ? 'اضغط للمتابعة ◀' : 'اضغط لتخطي الكتابة ◀'}
                </span>
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Bottom cinematic letterbox bar */}
      <div
        className={`w-full bg-[#0e0704]/95 border-t border-[#e6b35a]/25 transition-all duration-300 ${
          cinematicLetterbox ? 'h-4 sm:h-6 opacity-100' : 'h-0 opacity-0'
        }`}
      />
    </div>
  );
};
