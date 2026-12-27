import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'

import { useAuth } from '../auth/useAuth.ts'
import { contractListQuery } from '../contracts/contractQueries.ts'
import { BrowserWalletPanel } from '../provider/BrowserWalletPanel.tsx'
import { formatEth, totalWei } from '../wallets/walletBalances.ts'
import { walletBalancesQuery, walletListQuery } from '../wallets/walletQueries.ts'

/** The first page is enough for the count a summary shows. */
const SUMMARY_PAGE = 1

/**
 * The Overview screen.
 *
 * Data first: what is saved in this account, and what this browser can do with
 * it. The counts come from the same list reads the Wallets and Contracts
 * screens use, so a number here can never disagree with the list it links to.
 * Where a read fails the card says so rather than showing a zero it cannot
 * stand behind.
 *
 * The browser wallet is presented here rather than in the shell header because
 * it belongs to this browser and this tab, not to the signed-in account.
 */
export function OverviewPage() {
  const { dataSession } = useAuth()
  const wallets = useQuery(walletListQuery(dataSession, SUMMARY_PAGE))
  const contracts = useQuery(contractListQuery(dataSession, SUMMARY_PAGE))
  const balances = useQuery(walletBalancesQuery(dataSession))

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

  const portfolio = (): string => {
    if (balances.isPending) {
      return 'Loading'
    }
    if (balances.error) {
      return 'Unavailable'
    }
    return formatEth(totalWei(balances.data ?? []).toString())
  }

  return (
    <main id="main" tabIndex={-1} className="page">
      <div className="page__head">
        <div>
          <h1>Overview</h1>
          <p className="page__lead">
            Saved wallets, tracked multisig contracts and indexed activity for
            this Sepolia workspace.
          </p>
        </div>
        <div className="page__actions">
          <Link className="button button--primary" to="/contracts?action=track">
            Track contract
          </Link>
          <Link className="button" to="/wallets">
            Add wallet
          </Link>
        </div>
      </div>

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
        <Link className="stat" to="/wallets">
          <span className="stat__label">Sepolia balance</span>
          <strong className="stat__value">{portfolio()}</strong>
          <span className="stat__hint">Sum of saved wallets</span>
        </Link>
      </div>

      <section aria-labelledby="overview-actions-heading">
        <h2 id="overview-actions-heading">Next actions</h2>
        <div className="action-row">
          <Link className="action" to="/contracts?action=track">
            <span className="action__title">Track contract</span>
            <span className="action__text">
              Monitor a Sepolia multisig and its indexed events.
            </span>
            <span className="action__cta">Track contract</span>
          </Link>
          <Link className="action" to="/wallets">
            <span className="action__title">Add wallet</span>
            <span className="action__text">
              Save a labeled address for account-scoped reference.
            </span>
            <span className="action__cta">Add wallet</span>
          </Link>
        </div>
      </section>

      <BrowserWalletPanel />
    </main>
  )
}
