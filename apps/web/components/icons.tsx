/** Two threads crossing, one over the other: the mark and the name. */
export function Wordmark() {
  return (
    <span className="wordmark">
      <svg viewBox="0 0 34 24" width="34" height="24" aria-hidden="true" fill="none">
        <path className="kind-help" d="M3 19C13 19 13 5 23 5h8" />
        <path className="gap" d="M3 5C13 5 13 19 23 19h8" />
        <path className="kind-work" d="M3 5C13 5 13 19 23 19h8" />
      </svg>
      Braid
    </span>
  );
}

/** Points to the start or end of the line, so it turns by itself in Arabic. */
export function ChevronIcon({ side }: { side: 'start' | 'end' }) {
  return (
    <svg
      className={`chevron-${side}`}
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m8 5 5 5-5 5" />
    </svg>
  );
}
