import { useState } from 'react'

/**
 * An address, shortened for the row and whole for anyone who needs it.
 *
 * The visible text is short so a table row stays readable, and the full value
 * is always one of: the title, the accessible name of the copy control, and the
 * live region the copy confirms into. A copy that the browser refuses is
 * announced too: a silent failure would leave the person pasting the previous
 * clipboard contents.
 */
export function AddressChip({ address, href }: { address: string; href?: string }) {
  const [status, setStatus] = useState('')

  const short = address.length > 14 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address

  const copy = (): void => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      setStatus('Copy is not available in this browser')
      return
    }

    navigator.clipboard.writeText(address).then(
      () => setStatus('Address copied'),
      () => setStatus('Copy failed'),
    )
  }

  return (
    <span className="address-chip">
      {href ? (
        <a className="address-chip__text mono" href={href} target="_blank" rel="noreferrer noopener" title={address}>
          {short}
        </a>
      ) : (
        <span className="address-chip__text mono" title={address}>
          {short}
        </span>
      )}
      <button type="button" className="address-chip__copy" onClick={copy} aria-label={`Copy ${address}`}>
        Copy
      </button>
      <span className="address-chip__status" role="status">
        {status}
      </span>
    </span>
  )
}
