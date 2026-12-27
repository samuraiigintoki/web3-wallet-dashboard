import { useEffect, useState } from 'react'

/**
 * How long a pending screen waits before it explains itself.
 *
 * The hosted API stops after fifteen idle minutes, so the first read of a
 * visit waits for the whole service to boot. That is tens of seconds, far
 * longer than an ordinary read, and a screen that only says "Loading" for that
 * long looks frozen.
 */
export const WAKE_NOTICE_DELAY_MS = 4_000

/**
 * The sentence a long pending screen shows once the wait is past a wake.
 *
 * It says what the page is doing on its own, because the read is retrying on a
 * fixed schedule behind it; it never tells the reader to reload.
 */
export const WAKE_NOTICE_SENTENCE =
  'The API had stopped while nobody was using it and is starting again. This can take up to a minute; the page continues on its own.'

/**
 * A live region that stays silent until the wait is long enough to be a wake.
 *
 * The region is rendered from the first frame and its text changes later, so a
 * screen reader announces the sentence instead of a new region appearing.
 */
export function WakeNotice() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setShow(true), WAKE_NOTICE_DELAY_MS)

    return () => clearTimeout(timer)
  }, [])

  return <p aria-live="polite">{show ? WAKE_NOTICE_SENTENCE : ''}</p>
}
