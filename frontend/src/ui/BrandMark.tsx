/**
 * Vaultline's mark: three signer nodes around a central ledger block, with the
 * active threshold-approval path in amber. Drawn inline so it needs no asset
 * request and inherits the current text colour.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      role="img"
      aria-label="Vaultline"
      focusable="false"
    >
      <rect x="10" y="10" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M16 10V5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 16H5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M22 16h5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16" cy="4" r="2" fill="currentColor" />
      <circle cx="4" cy="16" r="2" fill="currentColor" />
      <circle cx="28" cy="16" r="2" fill="currentColor" />
      <path d="M16 4 L16 10" stroke="var(--accent)" strokeWidth="1.5" />
      <path d="M4 16 L10 16" stroke="var(--accent)" strokeWidth="1.5" />
      <rect x="13" y="13" width="6" height="6" rx="1" fill="var(--accent)" />
    </svg>
  )
}
