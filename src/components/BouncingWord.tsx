const LETTER_COLORS = [
  'text-primary',
  'text-joy-green-shadow',
  'text-coral-orange-shadow',
  'text-party-purple-shadow',
  'text-bright-blue-shadow',
];

export function BouncingWord({ word }: { word: string }) {
  const words = word.trim().toUpperCase().split(/\s+/).filter(Boolean);
  let charIndex = 0;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-1 bottom-1 sm:bottom-3 z-10 flex justify-center"
    >
      <div className="max-w-full bg-surface border-2 border-joy-green shadow-lg rounded-2xl sm:rounded-full px-2.5 sm:px-5 pt-1.5 pb-1 sm:pt-2 sm:pb-1.5">
        <span
          className="font-display font-bold flex flex-wrap items-center justify-center gap-x-[0.3em] leading-tight text-center"
          style={{ fontSize: 'clamp(0.7rem, 2.8vw, 1.85rem)' }}
        >
          {words.map((token, wIdx) => (
            <span key={wIdx} className="inline-flex whitespace-nowrap">
              {Array.from(token).map((ch) => {
                const idx = charIndex++;
                return (
                  <span
                    key={idx}
                    className={`animate-letter-bounce ${LETTER_COLORS[idx % LETTER_COLORS.length]}`}
                    style={{ animationDelay: `${idx * 65}ms` }}
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}
