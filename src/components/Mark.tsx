export const MARK_PATH = "M0 28 6 4h6.5l4.3 13.4L27.5 4H34l-6 24h-7l3.2-12.8-9.5 11.5-4.2-11.6L7 28H0Zm31 0 6-24h7l-2.4 9.5L52 4h9L47.5 15.8 55 28h-8.2l-5.2-8.7-2.1 1.8-1.7 6.9Z";

export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 62 32" className={className} aria-hidden="true" focusable="false">
      <path fill="currentColor" d={MARK_PATH} />
      <circle cx="59.2" cy="25.4" r="2.6" fill="var(--accent)" />
    </svg>
  );
}
