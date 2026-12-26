import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'

import { useAuth } from '../auth/useAuth.ts'
import { BRAND } from '../brand.ts'
import { BrandMark } from '../ui/BrandMark.tsx'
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
          <BrandMark className="brand__mark" />
          <span className="brand__lockup">
            <strong>{BRAND.name}</strong>
            <span className="brand__descriptor">{BRAND.descriptor}</span>
          </span>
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
          <span title={email}>{email}</span>
          <button type="button" onClick={handleLogout} disabled={signingOut}>
            {signingOut ? 'Signing out' : 'Sign out'}
          </button>
        </div>
      </header>

      <Outlet />
    </div>
  )
}
