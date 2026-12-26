import { useEffect, useRef, useState } from 'react'

/**
 * An address with a copy control.
 *
 * The whole address stays on screen: a shortened hex string cannot be checked
 * against another record by eye, and the table already wraps it. The copy
 * control carries the full value in its accessible name, and its own label
 * reports the outcome, including a refusal from the browser: a silent failure
 * would leave the person pasting the previous clipboard contents. The label
 * returns to "Copy" after a moment so the row reads the same as the one above.
 */
export function AddressChip({ address, href }: { address: string; href?: string }) {
  const [outcome, setOutcome] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current !== null) {
        clearTimeout(timer.current)
      }
    }
  }, [])

  const settle = (value: 'copied' | 'failed'): void => {
    setOutcome(value)
    if (timer.current !== null) {
      clearTimeout(timer.current)
    }
    timer.current = setTimeout(() => setOutcome('idle'), 2000)
  }

  const copy = (): void => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      settle('failed')
      return
    }

    navigator.clipboard.writeText(address).then(
      () => settle('copied'),
      () => settle('failed'),
    )
  }

  const label = outcome === 'copied' ? 'Copied' : outcome === 'failed' ? 'Copy failed' : 'Copy'

  return (
    <span className="address-chip">
      {href === undefined ? (
        <span className="address-chip__text mono">{address}</span>
      ) : (
        <a className="address-chip__text mono" href={href} target="_blank" rel="noreferrer noopener">
          {address}
        </a>
      )}
      <button type="button" className="address-chip__copy" onClick={copy} aria-label={`Copy ${address}`}>
        {label}
      </button>
    </span>
  )
}
