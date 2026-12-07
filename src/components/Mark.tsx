/** The logo: a descent path settling into a minimum, echoing the hero scene. */
export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true" focusable="false">
      <path
        d="M3 6.5c4.2 0 5.6 3.4 7.4 7.6 1.6 3.7 3.3 6.6 7.6 7.2 2.2.3 4.2-.1 6-1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="18" cy="21.3" r="2.6" fill="var(--accent)" />
    </svg>
  );
}
