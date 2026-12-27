import type { WalletBalance } from '../api/index.ts'

const WEI_PER_ETH = 10n ** 18n

/** Four decimals is enough to tell two balances apart without a wall of digits. */
const SHOWN_DECIMALS = 4

/**
 * A wei amount as ETH, keeping the value exact until the last step.
 *
 * The arithmetic is on the integer wei string, so a balance far beyond what a
 * JavaScript number can hold still renders the right integer part. Anything
 * below the shown precision reads as zero rather than rounding up to a figure
 * the chain never held.
 */
export function formatEth(wei: string): string {
  const value = BigInt(wei)
  const whole = value / WEI_PER_ETH
  const fraction = value % WEI_PER_ETH

  const digits = fraction
    .toString()
    .padStart(18, '0')
    .slice(0, SHOWN_DECIMALS)
    .replace(/0+$/, '')

  const wholeText = whole.toLocaleString('en-US')
  return digits === '' ? `${wholeText} ETH` : `${wholeText}.${digits} ETH`
}

/**
 * One row's balance cell.
 *
 * The states are spelled out rather than defaulted: a sweep that has not
 * answered yet is not a zero balance, and a wallet this deployment does not
 * read is not a failure.
 */
export function balanceCellText(
  walletId: number,
  state: { isPending: boolean; error: unknown; data?: readonly WalletBalance[] },
): string {
  if (state.isPending) {
    return 'Loading'
  }
  if (state.error !== null && state.error !== undefined) {
    return 'Unavailable'
  }

  const row = state.data?.find((entry) => entry.walletId === walletId)
  if (row === undefined) {
    return 'No balance'
  }
  if (row.status !== 'ok' || row.balance === null) {
    return 'Not on Sepolia'
  }
  return formatEth(row.balance)
}

/**
 * The portfolio total in wei: the sum of every readable Sepolia balance.
 *
 * A wallet on another chain contributes nothing rather than failing the total,
 * and the sum stays a bigint so the addition is exact.
 */
export function totalWei(rows: readonly WalletBalance[]): bigint {
  return rows
    .filter((row) => row.status === 'ok' && row.balance !== null)
    .reduce((total, row) => total + BigInt(row.balance ?? '0'), 0n)
}
