import { useQuery } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { describeApiError, type TrackedContract } from '../api/index.ts'
import { useAuth } from '../auth/useAuth.ts'
import { AddressChip } from '../components/AddressChip.tsx'
import { contractQuery } from './contractEventQueries.ts'
import { indexingDescription, indexingLabel } from './indexing.ts'
import { MULTISIG_ADDRESS, SEPOLIA_CHAIN_ID } from '../provider/multisig.ts'
import { MultisigSummary } from '../provider/MultisigSummary.tsx'
import { useBrowserWallet } from '../provider/useBrowserWallet.ts'
import { chainCatalogQuery } from '../wallets/chainQueries.ts'
import { validateLabel, normalizeLabel } from '../wallets/validate.ts'
import { BRAND } from '../brand.ts'
import { formatTimestamp } from '../format/time.ts'
import { WakeNotice } from '../ui/WakeNotice.tsx'

function parseContractId(raw: string | undefined): number | null {
  if (raw === undefined || !/^\d+$/.test(raw)) {
    return null
  }

  const parsed = Number.parseInt(raw, 10)

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

function etherscanAddress(address: string): string {
  return `https://sepolia.etherscan.io/address/${address}`
}

/**
 * One tracked contract: the saved record, its indexing availability, the live
 * multisig state where this app knows how to read it, and the management
 * actions the API supports.
 *
 * Everything shown is either the server's record or a read the screen states
 * the source of. "Not read" is used wherever a live value is unavailable.
 */
export function ContractDetailPage() {
  const params = useParams()
  const contractId = parseContractId(params.id)
  const { dataSession } = useAuth()

  const query = useQuery(
    contractQuery(dataSession === null || contractId === null ? null : dataSession, contractId ?? 0),
  )

  if (contractId === null) {
    return (
      <main id="main" tabIndex={-1} className="page">
        <h1>Contract</h1>
        <p role="status">That is not a contract id.</p>
        <Link to="/contracts">Back to contracts</Link>
      </main>
    )
  }

  if (dataSession === null) {
    return (
      <main id="main" tabIndex={-1} className="page">
        <h1>Contract</h1>
        <p role="status">Waiting for your session.</p>
      </main>
    )
  }

  if (query.isPending) {
    return (
      <main id="main" tabIndex={-1} className="page">
        <h1>Contract</h1>
        <p role="status">Loading contract.</p>
        <WakeNotice />
      </main>
    )
  }

  if (query.error !== null) {
    return (
      <main id="main" tabIndex={-1} className="page">
        <h1>Contract</h1>
        <div className="status" role="alert">
          <p>{describeApiError(query.error)}</p>
          <div className="status__actions">
            <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching}>
              Retry
            </button>
          </div>
        </div>
        <Link to="/contracts">Back to contracts</Link>
      </main>
    )
  }

  const contract = query.data

  return (
    <main id="main" tabIndex={-1} className="page">
      <p>
        <Link to="/contracts">Back to contracts</Link>
      </p>
      <h1>{contract.label === '' ? 'Untitled contract' : contract.label}</h1>

      <div className="detail-grid">
        <div className="detail-grid__main">
          <ContractIdentity contract={contract} />

          <LiveState contract={contract} />

          <section aria-labelledby="contract-events-heading">
            <h2 id="contract-events-heading">Indexed events</h2>
            <p>
              The events the indexer stored for this contract. The list is the
              server's, and the totals on it are the server's totals.
            </p>
            <Link to={`/contracts/${String(contract.id)}/events`}>View events</Link>
          </section>
        </div>

        <div className="detail-grid__side">
          <ContractManagement contract={contract} onChanged={() => void query.refetch()} />
        </div>
      </div>
    </main>
  )
}

function ContractIdentity({ contract }: { contract: TrackedContract }) {
  return (
    <section className="status" aria-labelledby="contract-identity-heading">
      <h2 id="contract-identity-heading">Tracked record</h2>
      <dl className="browser-wallet__facts">
        <dt>Address</dt>
        <dd>
          <AddressChip address={contract.address} href={etherscanAddress(contract.address)} />
        </dd>
        <dt>Network</dt>
        <dd>{contract.chainId === SEPOLIA_CHAIN_ID ? BRAND.networkName : `Chain ID ${String(contract.chainId)}`}</dd>
        <dt>Chain ID</dt>
        <dd className="mono">{String(contract.chainId)}</dd>
        <dt>Start block</dt>
        <dd className="mono">{String(contract.startBlock)}</dd>
        <dt>Tracking</dt>
        <dd>{contract.enabled ? 'Enabled' : 'Disabled'}</dd>
        <dt>Indexing</dt>
        <dd>
          <span
            className={
              contract.indexingStatus === 'pending'
                ? 'status-chip status-chip--info'
                : 'status-chip'
            }
          >
            {indexingLabel(contract.indexingStatus)}.
          </span>{' '}
          {indexingDescription(contract.indexingStatus)}
        </dd>
        <dt>Tracked since</dt>
        <dd>
          <time dateTime={contract.createdAt}>{formatTimestamp(contract.createdAt)}</time>
        </dd>
      </dl>
      <p className="hint">
        This is the saved record for this account. It does not show who deployed
        or owns the contract, and enabling the record is a display preference.
      </p>
    </section>
  )
}

function ContractManagement({
  contract,
  onChanged,
}: {
  contract: TrackedContract
  onChanged: () => void
}) {
  const { dataSession } = useAuth()
  const navigate = useNavigate()
  const labelId = useId()
  const [label, setLabel] = useState(contract.label)
  const [labelError, setLabelError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const run = async (work: () => Promise<void>): Promise<void> => {
    if (busy || dataSession === null) {
      return
    }

    setBusy(true)
    setActionError(null)
    setNotice(null)

    try {
      await work()
    } catch (error) {
      setActionError(describeApiError(error))
    } finally {
      setBusy(false)
    }
  }

  const saveLabel = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()

    const error = validateLabel(label)
    setLabelError(error)

    if (error !== null || dataSession === null) {
      return
    }

    void run(async () => {
      const updated = await dataSession.client.updateContract(contract.id, {
        label: normalizeLabel(label),
      })
      setNotice(`Saved label ${updated.label}.`)
      onChanged()
    })
  }

  const toggleEnabled = (): void => {
    void run(async () => {
      const next = !contract.enabled
      await dataSession!.client.updateContract(contract.id, { enabled: next })
      setNotice(next ? 'Tracking enabled.' : 'Tracking disabled.')
      onChanged()
    })
  }

  const remove = (): void => {
    void run(async () => {
      await dataSession!.client.deleteContract(contract.id)
      await navigate('/contracts')
    })
  }

  return (
    <section className="status" aria-labelledby="contract-management-heading">
      <h2 id="contract-management-heading">Manage tracking</h2>

      <form className="form" onSubmit={saveLabel} noValidate aria-busy={busy}>
        <div className="field">
          <label htmlFor={labelId}>Label</label>
          <input
            id={labelId}
            name="label"
            type="text"
            autoComplete="off"
            value={label}
            onChange={(event) => {
              setLabel(event.target.value)
            }}
            aria-invalid={labelError !== null}
          />
          {labelError !== null && (
            <span className="field__error" role="alert">
              {labelError}
            </span>
          )}
        </div>
        <button type="submit" disabled={busy}>
          Save label
        </button>
      </form>

      <div className="status__actions">
        <button type="button" onClick={toggleEnabled} disabled={busy}>
          {contract.enabled ? 'Disable tracking' : 'Enable tracking'}
        </button>
        {!confirmingDelete ? (
          <button type="button" onClick={() => setConfirmingDelete(true)} disabled={busy}>
            Remove tracking
          </button>
        ) : (
          <>
            <button type="button" onClick={remove} disabled={busy}>
              Confirm remove tracking
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              disabled={busy}
            >
              Keep tracking
            </button>
          </>
        )}
      </div>

      {confirmingDelete && (
        <p className="hint">
          This removes the contract from {BRAND.name}. It does not modify or
          delete the on-chain contract, and other accounts tracking it are
          unaffected.
        </p>
      )}

      {notice !== null && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      {actionError !== null && (
        <p className="notice" role="alert">
          {actionError}
        </p>
      )}
    </section>
  )
}

/**
 * The contract's live state, only where this app knows how to read it.
 *
 * The multisig read targets the showcase deployment by constant, so another
 * address is not read at all; saying "Not read" and why is the honest answer.
 */
function LiveState({ contract }: { contract: TrackedContract }) {
  const wallet = useBrowserWallet()
  const catalog = useQuery({
    ...chainCatalogQuery(),
    enabled: wallet.state.status === 'connected',
  })

  const isShowcase =
    contract.address.toLowerCase() === MULTISIG_ADDRESS.toLowerCase() &&
    contract.chainId === SEPOLIA_CHAIN_ID

  if (!isShowcase) {
    return (
      <section className="status" aria-labelledby="contract-live-heading">
        <h2 id="contract-live-heading">Live state</h2>
        <p role="status">
          Not read.
          <span className="hint">
            {' '}
            Live contract reads cover the showcase multisig on Sepolia only.
          </span>
        </p>
      </section>
    )
  }

  const listed: 'listed' | 'loading' | 'failed' | 'unlisted' =
    catalog.data?.some((chain) => chain.chainId === SEPOLIA_CHAIN_ID) === true
      ? 'listed'
      : catalog.isError
        ? 'failed'
        : catalog.isPending
          ? 'loading'
          : 'unlisted'

  return (
    <MultisigSummary
      account={wallet.state.status === 'connected' ? wallet.state.account : null}
      chainId={wallet.state.status === 'connected' ? wallet.state.chainId : null}
      listed={listed}
    />
  )
}
