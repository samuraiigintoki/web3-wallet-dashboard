import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { describeApiError, type Pagination, type TrackedContract } from '../api/index.ts'
import { AddressChip } from '../components/AddressChip.tsx'
import { useAuth } from '../auth/useAuth.ts'
import { ContractCreateForm } from '../contracts/ContractCreateForm.tsx'
import { contractListQuery } from '../contracts/contractQueries.ts'
import { indexingDescription, indexingLabel } from '../contracts/indexing.ts'
import { PageControls } from '../data/PageControls.tsx'
import { parsePageParam } from '../data/page.ts'
import { WakeNotice } from '../ui/WakeNotice.tsx'
import { SEPOLIA_CHAIN_ID } from '../provider/multisig.ts'

/**
 * The tracked contracts of the signed-in account.
 *
 * The rows come from the API, the owner comes from the bearer, and every state
 * on the screen says what actually happened rather than filling the gap with a
 * figure. The form above the list creates a tracking record; nothing here reads
 * the chain, and the page says so in as many words.
 */
export function ContractsPage() {
  const { dataSession } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // The page lives in the URL, so a reload, a back button and a shared link all
  // land on the same page. Anything malformed is page 1, never a crash, and a
  // page beyond the server's ceiling is clamped rather than sent.
  const page = parsePageParam(searchParams.get('page'))
  const { data, error, isPending, isFetching, refetch } = useQuery(
    contractListQuery(dataSession, page),
  )

  const handleSaved = useCallback(
    (_identity: unknown, contract: TrackedContract): void => {
      void refetch()
      void navigate(`/contracts/${String(contract.id)}`)
    },
    [navigate, refetch],
  )

  const goToPage = useCallback(
    (next: number): void => {
      const params = new URLSearchParams(searchParams)
      params.set('page', String(next))
      setSearchParams(params)
    },
    [searchParams, setSearchParams],
  )

  return (
    <main id="main" tabIndex={-1} className="page">
      <h1>Contracts</h1>
      <p>
        Track Sepolia multisig contracts, monitor indexing progress and review
        their on-chain activity. These are saved records: being here does not
        mean a contract is deployed, that this app has read it, or that you own
        it.
      </p>

      {dataSession !== null && (
        <ContractCreateForm
          dataSession={dataSession}
          onSaved={handleSaved}
          onCheckList={() => void refetch()}
          initialOpen={searchParams.get('action') === 'track'}
        />
      )}

      {error !== null && (
        // A failed contract read is a data error, not a lost session. It clears
        // the rows and offers Retry; it never signs the user out and never
        // touches the credential. A current-session 401 is the auth layer's
        // business, and the guard that drops the cache is the route's.
        <div className="status" role="alert">
          <p>{describeApiError(error)}</p>
          <div className="status__actions">
            <button type="button" onClick={() => void refetch()} disabled={isFetching}>
              Retry
            </button>
          </div>
        </div>
      )}

      {error === null && isPending && (
        <>
          <p role="status">Loading tracked contracts.</p>
          <WakeNotice />
        </>
      )}

      {data !== undefined && (
        <ContractResults
          contracts={data.contracts}
          pagination={data.pagination}
          page={page}
          onPage={goToPage}
        />
      )}
    </main>
  )
}

type ContractResultsProps = {
  contracts: TrackedContract[]
  pagination: Pagination
  /** The page that was asked for, which the URL owns. */
  page: number
  onPage: (page: number) => void
}

function ContractResults({ contracts, pagination, page, onPage }: ContractResultsProps) {
  if (contracts.length === 0) {
    return <EmptyContracts pagination={pagination} page={page} onPage={onPage} />
  }

  return (
    <>
      <p role="status">
        {`Showing ${String(contracts.length)} of ${String(pagination.totalItems)} tracked contracts.`}
      </p>

      <div className="table-scroll">
        <table className="table">
          <caption>Tracked contracts</caption>
          <thead>
            <tr>
              <th scope="col">Label</th>
              <th scope="col">Address</th>
              <th scope="col">Network</th>
              <th scope="col">Enabled</th>
              <th scope="col">Start block</th>
              <th scope="col">Indexing</th>
              <th scope="col">Events</th>
            </tr>
          </thead>
          <tbody>
            {contracts.map((contract) => (
              <tr key={contract.id}>
                <td>
                  <Link to={`/contracts/${String(contract.id)}`}>
                    {contract.label === '' ? <span className="hint">No label</span> : contract.label}
                  </Link>
                </td>
                <td>
                  <AddressChip address={contract.address} />
                </td>
                <td>
                  {contract.chainId === SEPOLIA_CHAIN_ID
                    ? 'Ethereum Sepolia'
                    : `Chain ID ${String(contract.chainId)}`}
                </td>
                <td>{contract.enabled ? 'Yes' : 'No'}</td>
                <td>{String(contract.startBlock)}</td>
                <td>
                  {/*
                    Availability, said in words, with the reason beside it. It is
                    never a percentage, a block height or a spinner: the API does
                    not send progress, so the screen does not suggest any.
                  */}
                  <span
                    className={
                      contract.indexingStatus === 'pending'
                        ? 'status-chip status-chip--info'
                        : 'status-chip'
                    }
                  >
                    {indexingLabel(contract.indexingStatus)}.
                  </span>{' '}
                  <span className="hint">{indexingDescription(contract.indexingStatus)}</span>
                </td>
                <td>
                  <Link to={`/contracts/${String(contract.id)}/events`}>
                    View events
                    <span className="hint"> for {contract.label === '' ? contract.address : contract.label}</span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PageControls
        pagination={pagination}
        page={page}
        onPage={onPage}
        label="Contract pages"
      />
    </>
  )
}

type EmptyContractsProps = {
  pagination: Pagination
  page: number
  onPage: (page: number) => void
}

/**
 * An account with nothing tracked and a page past the end are different facts
 * and get different words.
 *
 * The difference is the real total the server sent: an empty account reports
 * zero records, while a page past the end reports records that exist on earlier
 * pages. The count is never invented, and it is never shown as zero when it is
 * not.
 */
function EmptyContracts({ pagination, page, onPage }: EmptyContractsProps) {
  if (pagination.totalItems === 0) {
    return (
      <section className="status" aria-labelledby="contracts-empty-heading">
        <h2 id="contracts-empty-heading">No tracked contracts</h2>
        <p role="status">
          Track a Sepolia multisig to review indexed events, live contract state
          and proposal progress.
        </p>
        <p className="hint">
          Use the Track contract action above and choose Track showcase multisig,
          or add any other deployment you want indexed.
        </p>
      </section>
    )
  }

  const pageWord = pagination.totalPages === 1 ? 'page' : 'pages'

  return (
    <>
      <p role="status">
        {`No tracked contracts on page ${String(page)}. This account tracks ${String(
          pagination.totalItems,
        )} over ${String(pagination.totalPages)} ${pageWord}.`}
      </p>
      <div className="status__actions">
        <button type="button" onClick={() => onPage(1)} disabled={page <= 1}>
          Back to page 1
        </button>
      </div>
      <PageControls
        pagination={pagination}
        page={page}
        onPage={onPage}
        label="Contract pages"
      />
    </>
  )
}
