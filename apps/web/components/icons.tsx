/** Three strands crossing: the mark and the name. */
export function Wordmark() {
  return (
    <span className="wordmark">
      <svg viewBox="0 0 36 20" width="36" height="20" aria-hidden="true" fill="none">
        <path className="strand-help" d="M1 17C9 17 10 3 18 3s9 14 17 14" />
        <path className="strand-meeting" d="M1 10h34" />
        <path className="strand-work" d="M1 3c8 0 9 14 17 14S27 3 35 3" />
      </svg>
      Braid
    </span>
  );
}

/** Points to the start or end of the line, so it turns by itself in Arabic. */
export function ChevronIcon({ side }: { side: 'start' | 'end' }) {
  return (
    <svg
      className={`chevron chevron-${side}`}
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
