import { BRAND } from '../brand.ts'
import { BrandMark } from '../ui/BrandMark.tsx'

/** The product introduction shown beside the sign-in and registration forms. */
export function AuthIntro() {
  return (
    <section className="auth-panel" aria-labelledby="auth-intro-heading">
      <span className="brand">
        <BrandMark className="brand__mark" />
        <span className="brand__lockup">
          <strong>{BRAND.name}</strong>
          <span className="brand__descriptor">{BRAND.descriptor}</span>
        </span>
      </span>

      <h1 id="auth-intro-heading">{BRAND.tagline}</h1>
      <p>
        Track Sepolia multisig contracts, review indexed activity and coordinate
        approvals without giving {BRAND.name} custody of your keys.
      </p>

      <ul className="auth-trust">
        <li>Browser-wallet signing</li>
        <li>Indexed contract events</li>
        <li>No private-key custody</li>
      </ul>
    </section>
  )
}
