import type { ReactNode } from 'react'

type Props = {
  /** The visible summary, one short line. */
  summary: string
  children: ReactNode
}

/**
 * The explanations that matter but are needed less often than the data itself.
 *
 * Native `<details>`: it works with the keyboard, is announced as a button with
 * its expanded state, and survives JavaScript off. The panel keeps the full
 * accurate text, so nothing is hidden from anyone who opens it; what it stops
 * doing is making every warning compete with the numbers on first paint.
 */
export function Disclosure({ summary, children }: Props) {
  // A disclosure is an optional explanation: the panel keeps the full text for
  // anyone who opens it, but it no longer competes with the data on first paint.
  return (
    <details className="disclosure">
      <summary className="disclosure__summary">{summary}</summary>
      <div className="disclosure__body">{children}</div>
    </details>
  )
}
