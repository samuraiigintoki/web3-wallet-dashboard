import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { ApiError, describeApiError, isApiError, type TrackedContract } from '../api/index.ts'
import type { DataSession } from '../auth/session.ts'
import { contractFieldErrorsFrom, type ContractFormField } from '../forms/serverErrors.ts'
import { BRAND, DEPLOYMENT_TX_URL } from '../brand.ts'
import { MULTISIG_ADDRESS, SEPOLIA_CHAIN_ID } from '../provider/multisig.ts'
import { chainCatalogQuery } from '../wallets/chainQueries.ts'
import {
  chainOptionLabel,
  normalizeAddress,
  normalizeLabel,
} from '../wallets/validate.ts'
import { isUnconfirmedWrite } from '../wallets/writeOutcome.ts'
import {
  CONTRACT_FIELD_ORDER,
  validateAddress,
  validateChainId,
  validateLabel,
  validateStartBlock,
} from './validate.ts'

/** The showcase deployment this app can read, configured in brand.ts. */
const SHOWCASE_LABEL = BRAND.contractLabel

const DUPLICATE_MESSAGE = 'This account already tracks that address on Sepolia.'

const UNKNOWN_OUTCOME_MESSAGE =
  'The save did not finish, so it may or may not have been saved. Check the list before trying again.'

const UNCONFIRMED_RESPONSE_MESSAGE =
  'The save could not be confirmed, so the contract may already be tracked. Check the list before saving again.'

type FormState =
  | { status: 'idle' }
  | { status: 'submitting' }
  | { status: 'saved'; contract: TrackedContract }
  | { status: 'failed'; error: ApiError; fieldErrors: Partial<Record<ContractFormField, string>> }

function toFailure(error: unknown): Extract<FormState, { status: 'failed' }> {
  const apiError = isApiError(error)
    ? error
    : new ApiError({
        code: 'UNEXPECTED_RESPONSE',
        status: 0,
        message: 'the save failed for a reason this client does not understand',
      })

  return {
    status: 'failed',
    error: apiError,
    fieldErrors: contractFieldErrorsFrom(apiError),
  }
}

function formMessage(failure: Extract<FormState, { status: 'failed' }>): string {
  if (Object.keys(failure.fieldErrors).length > 0) {
    return 'Check the highlighted fields.'
  }

  if (failure.error.code === 'RESOURCE_CONFLICT') {
    return DUPLICATE_MESSAGE
  }

  if (isUnconfirmedWrite(failure.error)) {
    return failure.error.code === 'UNEXPECTED_RESPONSE'
      ? UNCONFIRMED_RESPONSE_MESSAGE
      : UNKNOWN_OUTCOME_MESSAGE
  }

  return describeApiError(failure.error)
}

type ContractCreateFormProps = {
  /** Non-null: this form only renders for a validated identity. */
  dataSession: DataSession
  onSaved: (identity: { userId: number; generation: number }, contract: TrackedContract) => void
  onCheckList: () => void
  /** Open the form on first render, for the Overview action link. */
  initialOpen?: boolean
}

/**
 * Tracks one deployment, so the Contracts screen is no longer read-only.
 *
 * The form only creates a saved record for this account. It sends no
 * transaction and does not claim the contract is deployed or that this account
 * owns it: the server answers with the tracking it stored, and the list and
 * detail screen show that answer.
 */
export function ContractCreateForm({
  dataSession,
  onSaved,
  onCheckList,
  initialOpen = false,
}: ContractCreateFormProps) {
  const addressId = useId()
  const chainIdId = useId()
  const labelId = useId()
  const startBlockId = useId()

  const [open, setOpen] = useState(initialOpen)
  const catalog = useQuery({ ...chainCatalogQuery(), enabled: open })
  const chains = (catalog.data ?? []).filter((chain) => chain.chainId === SEPOLIA_CHAIN_ID)

  const [address, setAddress] = useState('')
  const [chainId, setChainId] = useState<number | null>(SEPOLIA_CHAIN_ID)
  const [label, setLabel] = useState('')
  const [startBlock, setStartBlock] = useState('')
  const [clientErrors, setClientErrors] = useState<
    Partial<Record<ContractFormField, string>>
  >({})
  const [state, setState] = useState<FormState>({ status: 'idle' })

  const addressRef = useRef<HTMLInputElement>(null)
  const chainRef = useRef<HTMLSelectElement>(null)
  const labelRef = useRef<HTMLInputElement>(null)
  const startBlockRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const submittingRef = useRef(false)

  const identity = `${String(dataSession.userId)}:${String(dataSession.generation)}`

  useEffect(() => {
    setAddress('')
    setChainId(SEPOLIA_CHAIN_ID)
    setLabel('')
    setStartBlock('')
    setClientErrors({})
    setState({ status: 'idle' })
  }, [identity])

  const submitting = state.status === 'submitting'
  const serverErrors: Partial<Record<ContractFormField, string>> =
    state.status === 'failed' ? state.fieldErrors : {}
  const errors: Partial<Record<ContractFormField, string>> =
    Object.keys(serverErrors).length > 0 ? serverErrors : clientErrors
  const catalogUnusable = catalog.error !== null || chains.length === 0

  function focusField(field: ContractFormField): void {
    const node =
      field === 'address'
        ? addressRef.current
        : field === 'chainId'
          ? chainRef.current
          : field === 'label'
            ? labelRef.current
            : startBlockRef.current

    node?.focus()
  }

  const trackShowcase = (): void => {
    setOpen(true)
    setAddress(MULTISIG_ADDRESS)
    setChainId(SEPOLIA_CHAIN_ID)
    setLabel(SHOWCASE_LABEL)
    setStartBlock(String(BRAND.deploymentBlock))
    setClientErrors({})
    setState({ status: 'idle' })
    submitRef.current?.focus()
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()

    if (submitting || submittingRef.current) {
      return
    }

    if (state.status === 'failed') {
      setState({ status: 'idle' })
    }

    const nextErrors: Partial<Record<ContractFormField, string>> = {}
    const addressError = validateAddress(address)
    const chainError = validateChainId(chainId, chains)
    const labelError = validateLabel(label)
    const startBlockError = validateStartBlock(startBlock)

    if (addressError !== null) {
      nextErrors.address = addressError
    }
    if (chainError !== null) {
      nextErrors.chainId = chainError
    }
    if (labelError !== null) {
      nextErrors.label = labelError
    }
    if (startBlockError !== null) {
      nextErrors.startBlock = startBlockError
    }

    setClientErrors(nextErrors)

    const firstInvalid = CONTRACT_FIELD_ORDER.find(
      (field) => nextErrors[field] !== undefined,
    )

    if (firstInvalid !== undefined) {
      focusField(firstInvalid)
      return
    }

    const pageIdentity = { userId: dataSession.userId, generation: dataSession.generation }
    submittingRef.current = true
    setState({ status: 'submitting' })

    const run = async (): Promise<void> => {
      try {
        const contract = await dataSession.client.createContract({
          address: normalizeAddress(address),
          chainId: chainId ?? SEPOLIA_CHAIN_ID,
          label: normalizeLabel(label),
          startBlock: Number.parseInt(startBlock.trim(), 10),
        })

        setState({ status: 'saved', contract })
        onSaved(pageIdentity, contract)
      } catch (error) {
        setState(toFailure(error))
      } finally {
        submittingRef.current = false
      }
    }

    void run()
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}>
        Track a contract
      </button>
    )
  }

  return (
    <section className="status" aria-labelledby="contract-create-heading">
      <h2 id="contract-create-heading">Track a contract</h2>

      <p className="hint">
        Saves a dashboard record for this account and lets the indexer scan it.
        It sends no transaction and does not prove who deployed or owns it.
      </p>

      <button type="button" onClick={trackShowcase} disabled={submitting}>
        Track showcase multisig
      </button>
      <p className="hint">
        Fills in the {BRAND.contractLabel} on {BRAND.networkName}, including its
        deployment block {BRAND.deploymentBlock}. Review the fields, then confirm
        to save the record.{' '}
        <a href={DEPLOYMENT_TX_URL} target="_blank" rel="noreferrer noopener">
          View the deployment transaction
        </a>
        .
      </p>

      {catalog.isPending && <p role="status">Loading chains.</p>}

      {catalog.error !== null && (
        <div className="status" role="alert">
          <p>{describeApiError(catalog.error)}</p>
          <div className="status__actions">
            <button
              type="button"
              onClick={() => void catalog.refetch()}
              disabled={catalog.isFetching}
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {catalog.error === null && !catalog.isPending && chains.length === 0 && (
        <p role="status">
          This deployment's chain catalog does not list Sepolia, so no contract
          can be tracked yet.
        </p>
      )}

      <form className="form" onSubmit={handleSubmit} noValidate aria-busy={submitting}>
        <div className="field">
          <label htmlFor={addressId}>Contract address</label>
          <input
            id={addressId}
            name="address"
            type="text"
            autoComplete="off"
            spellCheck={false}
            ref={addressRef}
            value={address}
            onChange={(event) => {
              setAddress(event.target.value)
            }}
            aria-invalid={errors.address !== undefined}
          />
          {errors.address !== undefined && (
            <span className="field__error" role="alert">
              {errors.address}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor={chainIdId}>Network</label>
          <select
            id={chainIdId}
            name="chainId"
            ref={chainRef}
            value={chainId === null ? '' : String(chainId)}
            onChange={(event) => {
              const raw = event.target.value
              setChainId(raw === '' ? null : Number.parseInt(raw, 10))
            }}
            disabled={catalog.isPending || chains.length === 0}
            aria-invalid={errors.chainId !== undefined}
          >
            <option value="">
              {catalog.isPending ? 'Loading chains.' : 'Select a chain'}
            </option>
            {chains.map((chain) => (
              <option key={chain.chainId} value={String(chain.chainId)}>
                {chainOptionLabel(chain)}
              </option>
            ))}
          </select>
          {errors.chainId !== undefined && (
            <span className="field__error" role="alert">
              {errors.chainId}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor={labelId}>Label</label>
          <input
            id={labelId}
            name="label"
            type="text"
            autoComplete="off"
            ref={labelRef}
            value={label}
            onChange={(event) => {
              setLabel(event.target.value)
            }}
            aria-invalid={errors.label !== undefined}
          />
          {errors.label !== undefined && (
            <span className="field__error" role="alert">
              {errors.label}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor={startBlockId}>Start block</label>
          <input
            id={startBlockId}
            name="startBlock"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            ref={startBlockRef}
            value={startBlock}
            onChange={(event) => {
              setStartBlock(event.target.value)
            }}
            aria-invalid={errors.startBlock !== undefined}
          />
          {errors.startBlock !== undefined && (
            <span className="field__error" role="alert">
              {errors.startBlock}
            </span>
          )}
        </div>

        <button
          type="submit"
          ref={submitRef}
          disabled={submitting || catalogUnusable}
        >
          Track contract
        </button>

        {state.status === 'saved' && (
          <p className="notice" role="status">
            {`Tracking ${state.contract.label}.`}
          </p>
        )}

        {state.status === 'failed' && (
          <div className="notice" role="alert">
            <p>{formMessage(state)}</p>
            {isUnconfirmedWrite(state.error) && (
              <div className="status__actions">
                <button type="button" onClick={onCheckList}>
                  Check the list
                </button>
              </div>
            )}
          </div>
        )}
      </form>
    </section>
  )
}
