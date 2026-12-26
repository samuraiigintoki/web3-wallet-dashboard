import { Outlet } from 'react-router'

import { MULTISIG_ADDRESS } from '../provider/multisig.ts'
import { AddressChip } from './AddressChip.tsx'

/** The repository this application is published from. */
export const REPOSITORY_URL = 'https://github.com/samuraiigintoki/web3-wallet-dashboard'

/** Where the verified Sepolia deployment can be inspected. */
export const MULTISIG_EXPLORER_URL = `https://sepolia.etherscan.io/address/${MULTISIG_ADDRESS}`

/**
 * The network this application talks to, said before anything else on screen.
 *
 * Every write in the dashboard goes to the same Sepolia deployment, so which
 * network that is and what it is safe to send it are facts about the whole
 * application rather than about one page. They live in the chrome, above the
 * routes, so no screen can be reached without them.
 */
export function NetworkNotice() {
  return (
    <p className="network-notice">
      <span className="network-notice__badge">Ethereum Sepolia</span>
      <span>Testnet only - do not use real funds.</span>
    </p>
  )
}

/**
 * Where the code and the contract can be checked.
 *
 * The address comes from the same constant the reads use, so the link cannot
 * name a different deployment than the one the application talks to, and it is
 * printed beside the link rather than only inside it: a reviewer copying the
 * address must not have to trust the link text.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <a href={REPOSITORY_URL} target="_blank" rel="noreferrer noopener">
        Source on GitHub
      </a>
      <a href={MULTISIG_EXPLORER_URL} target="_blank" rel="noreferrer noopener">
        Multisig contract on Sepolia Etherscan
      </a>
      <AddressChip address={MULTISIG_ADDRESS} />
    </footer>
  )
}

/**
 * The chrome every route renders inside: the network notice above, the page in
 * the middle, the links below.
 */
export function SiteChrome() {
  return (
    <div className="site">
      <NetworkNotice />
      <Outlet />
      <SiteFooter />
    </div>
  )
}
