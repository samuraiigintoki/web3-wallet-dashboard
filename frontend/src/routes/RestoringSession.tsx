import { WakeNotice, WAKE_NOTICE_DELAY_MS } from '../ui/WakeNotice.tsx'

export { WAKE_NOTICE_DELAY_MS }

/**
 * What both route guards show while the stored credential is being checked.
 *
 * The sentence about the session is present from the first frame, because an
 * ordinary restore finishes in milliseconds and does not need an explanation.
 * The wake sentence appears only if the wait is long enough to be a wake, and
 * the shared component owns that timer so every pending screen explains itself
 * the same way.
 */
export function RestoringSession() {
  return (
    <main id="main" tabIndex={-1} className="page" aria-busy="true">
      <p role="status">Restoring your session.</p>
      <WakeNotice />
    </main>
  )
}
