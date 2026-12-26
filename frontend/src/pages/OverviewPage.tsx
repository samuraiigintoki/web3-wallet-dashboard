import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'

import { useAuth } from '../auth/useAuth.ts'
import { contractListQuery } from '../contracts/contractQueries.ts'
import { BrowserWalletPanel } from '../provider/BrowserWalletPanel.tsx'
import { walletListQuery } from '../wallets/walletQueries.ts'

/** The first page is enough for the count a summary shows. */
const SUMMARY_PAGE = 1

/**
 * The Overview screen.
 *
 * It answers two questions before anything else: what is saved in this account,
 * and what this browser can do with it. The counts come from the same list reads
 * the Wallets and Contracts screens use, so a number here can never disagree with
 * the list it links to. Where a read fails the card says so rather than showing
 * a zero it cannot stand behind.
 *
 * The browser wallet is presented here rather than in the shell header because
 * it belongs to this browser and this tab, not to the signed-in account.
 */
export function OverviewPage() {
  const { dataSession } = useAuth()
  const wallets = useQuery(walletListQuery(dataSession, SUMMARY_PAGE))
  const contracts = useQuery(contractListQuery(dataSession, SUMMARY_PAGE))

  const figure = (state: {
    isPending: boolean
    error: unknown
    data?: { pagination: { totalItems: number } }
  }): string => {
    if (state.isPending) {
      return 'Loading'
    }
    if (state.error) {
      return 'Unavailable'
    }
    return String(state.data?.pagination.totalItems ?? 0)
  }

  return (
    <main id="main" tabIndex={-1} className="page">
      <h1>Overview</h1>
      <p>
        Monitor saved wallets, tracked multisig contracts and indexed activity
        across this testnet workspace.
      </p>

      <div className="stat-row">
        <Link className="stat" to="/wallets">
          <span className="stat__label">Saved wallets</span>
          <strong className="stat__value">{figure(wallets)}</strong>
          <span className="stat__hint">Manage wallets</span>
        </Link>
        <Link className="stat" to="/contracts">
          <span className="stat__label">Tracked contracts</span>
          <strong className="stat__value">{figure(contracts)}</strong>
          <span className="stat__hint">Contracts and indexed events</span>
        </Link>
      </div>

      <section aria-labelledby="overview-actions-heading">
        <h2 id="overview-actions-heading">Next actions</h2>
        <ul>
          <li>
            <Link to="/contracts?action=track">Track contract</Link>
            <span className="hint">
              {' '}
              Open the tracking form on Contracts, then choose Track showcase
              multisig to prefill the Sepolia deployment.
            </span>
          </li>
          <li>
            <Link to="/wallets">Add wallet</Link>
            <span className="hint">
              {' '}
              Save a labeled address for this account. Saving does not connect
              the wallet or prove ownership.
            </span>
          </li>
        </ul>
      </section>

      <BrowserWalletPanel />
    </main>
  )
}
