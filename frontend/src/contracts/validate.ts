import type { Chain } from '../api/index.ts'
import { validateAddress, validateLabel, validateChainId } from '../wallets/validate.ts'

/**
 * The create rules the API enforces for a tracked contract, mirrored here so a
 * field the server would refuse is caught before it is sent. The address,
 * label and chain rules are the ones the wallet form already mirrors; the
 * start block rule is the contract route's own.
 */

export function validateStartBlock(value: string): string | null {
  const trimmed = value.trim()

  if (trimmed === '') {
    return 'Enter the deployment block.'
  }

  if (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(Number(trimmed))) {
    return 'Enter the block as a whole number from 0.'
  }

  return null
}

export const CONTRACT_FIELD_ORDER = ['address', 'chainId', 'label', 'startBlock'] as const

export { validateAddress, validateChainId, validateLabel }
export type { Chain }
