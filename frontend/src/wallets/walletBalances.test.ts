import { describe, expect, it } from 'vitest'

import type { WalletBalance } from '../api/index.ts'
import { balanceCellText, formatEth, totalWei } from './walletBalances.ts'

function row(over: Partial<WalletBalance>): WalletBalance {
  return {
    walletId: 1,
    address: '0x00000000000000000000000000000000000000a1',
    chainId: 11155111,
    status: 'ok',
    balance: '0',
    ...over,
  }
}

describe('formatEth', () => {
  it('shows whole and fractional ETH from a wei string', () => {
    expect(formatEth('1500000000000000000')).toBe('1.5 ETH')
    expect(formatEth('1000000000000000000')).toBe('1 ETH')
    expect(formatEth('0')).toBe('0 ETH')
    expect(formatEth('1234567890000000000')).toBe('1.2345 ETH')
  })

  it('keeps an integer larger than a JS number exact', () => {
    expect(formatEth('1234567890123456789000000000000000000')).toBe(
      '1,234,567,890,123,456,789 ETH',
    )
  })

  it('does not round a dust balance up to a figure the chain never held', () => {
    expect(formatEth('1')).toBe('0 ETH')
  })
})

describe('balanceCellText', () => {
  it('says loading and unavailable instead of a zero the API did not send', () => {
    expect(balanceCellText(1, { isPending: true, error: null })).toBe('Loading')
    expect(balanceCellText(1, { isPending: false, error: new Error('down') })).toBe('Unavailable')
  })

  it('formats a Sepolia balance and names a wallet on another chain', () => {
    const state = {
      isPending: false,
      error: null,
      data: [
        row({ walletId: 1, balance: '2000000000000000000' }),
        row({ walletId: 2, chainId: 137, status: 'unsupported_chain', balance: null }),
      ],
    }

    expect(balanceCellText(1, state)).toBe('2 ETH')
    expect(balanceCellText(2, state)).toBe('Not on Sepolia')
    expect(balanceCellText(3, state)).toBe('No balance')
  })
})

describe('totalWei', () => {
  it('adds every readable balance and skips the rest', () => {
    const rows = [
      row({ walletId: 1, balance: '1000000000000000000' }),
      row({ walletId: 2, balance: '2500000000000000000' }),
      row({ walletId: 3, chainId: 137, status: 'unsupported_chain', balance: null }),
    ]

    expect(totalWei(rows)).toBe(3500000000000000000n)
    expect(totalWei([])).toBe(0n)
  })
})
