const LETTER_COLORS = [
  'text-primary',
  'text-joy-green-shadow',
  'text-coral-orange-shadow',
  'text-party-purple-shadow',
  'text-bright-blue-shadow',
];

export function BouncingWord({ word }: { word: string }) {
  const letters = Array.from(word.toUpperCase());

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-1 bottom-1 sm:bottom-3 z-10 flex justify-center"
    >
      <div className="max-w-full bg-surface border-2 border-joy-green shadow-lg rounded-full px-3 sm:px-5 py-1 sm:py-1.5 overflow-hidden">
        <span
          className="font-display font-bold whitespace-nowrap block"
          style={{ fontSize: 'clamp(0.9rem, 3.2vw, 2rem)', lineHeight: 1.2 }}
        >
          {letters.map((ch, i) =>
            ch === ' ' ? (
              <span key={i}>&nbsp;</span>
            ) : (
              <span
                key={i}
                className={`animate-letter-bounce ${LETTER_COLORS[i % LETTER_COLORS.length]}`}
                style={{ animationDelay: `${i * 65}ms` }}
              >
                {ch}
              </span>
            )
          )}
        </span>
      </div>
    </div>
  );
}
