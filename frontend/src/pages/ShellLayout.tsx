import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'

import { useAuth } from '../auth/useAuth.ts'
import { SkipLink } from '../ui/SkipLink.tsx'

export function ShellLayout() {
  const { session, logout } = useAuth()
  const [signingOut, setSigningOut] = useState(false)

  const email = session.status === 'authenticated' ? session.user.email : ''

  const handleLogout = (): void => {
    if (signingOut) {
      return
    }

    setSigningOut(true)
    void logout().finally(() => {
      setSigningOut(false)
    })
  }

  return (
    <div className="shell">
      <SkipLink targetId="main" />

      <header className="shell__header">
        <span className="brand">
          {/* Three signer nodes round a transaction square: the shape of a
              multisig, drawn in the accent and hidden from assistive tech
              because the name beside it says the same thing. */}
          <svg
            className="brand__mark"
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
          >
            <rect
              x="7.5"
              y="7.5"
              width="9"
              height="9"
              rx="1.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx="12" cy="3" r="1.5" fill="currentColor" />
            <circle cx="4" cy="18" r="1.5" fill="currentColor" />
            <circle cx="20" cy="18" r="1.5" fill="currentColor" />
          </svg>
          <strong>Web3 Wallet Dashboard</strong>
        </span>

        <nav className="shell__nav" aria-label="Sections">
          <ul>
            <li>
              <NavLink to="/" end>
                Overview
              </NavLink>
            </li>
            <li>
              <NavLink to="/wallets">Wallets</NavLink>
            </li>
            <li>
              <NavLink to="/contracts">Contracts</NavLink>
            </li>
          </ul>
        </nav>

        <div className="shell__identity">
          <span>{email}</span>
          <button type="button" onClick={handleLogout} disabled={signingOut}>
            {signingOut ? 'Signing out' : 'Sign out'}
          </button>
        </div>
      </header>

      <Outlet />
    </div>
  )
}
