import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { jsonResponse, stubFetch } from '../test/http.ts'
import { memoryStorage, renderApp } from '../test/renderApp.tsx'

/**
 * The Overview copy.
 *
 * This screen used to say that contract and indexed event views were not built.
 * They are, and it now also holds the entry point to the one write in the app,
 * so the sentence is checked rather than left to drift: a stale line here tells a
 * user the product is less finished than it is, which is the same class of wrong
 * as claiming more than it does.
 */

const USER = { id: 5, email: 'ada@example.com', createdAt: '2026-10-06T12:00:00Z' }

beforeEach(() => {
  vi.unstubAllGlobals()
  stubFetch((url) => {
    if (url.includes('/chains')) {
      return jsonResponse({ data: [] })
    }

    return jsonResponse({ data: USER })
  })
})

describe('the overview', () => {
  it('no longer claims the contract and event views are unbuilt', async () => {
    renderApp({ path: '/', storage: memoryStorage('stored-token') })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Overview' })).toBeDefined()
    })

    const text = screen.getByRole('main').textContent ?? ''

    expect(text).not.toContain('not built yet')
    expect(text).toContain('Contracts')
  })

  it('sums the readable Sepolia balances into the portfolio stat', async () => {
    const emptyPage = { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 }
    stubFetch((url) => {
      if (url.includes('/chains')) {
        return jsonResponse({ data: [] })
      }
      if (url.includes('/wallets/balances')) {
        return jsonResponse({
          data: [
            {
              walletId: 1,
              address: '0x00000000000000000000000000000000000000a1',
              chainId: 11155111,
              status: 'ok',
              balance: '1500000000000000000',
            },
            {
              walletId: 2,
              address: '0x00000000000000000000000000000000000000b2',
              chainId: 137,
              status: 'unsupported_chain',
              balance: null,
            },
          ],
        })
      }
      if (url.includes('/wallets') || url.includes('/contracts')) {
        return jsonResponse({ data: [], pagination: emptyPage })
      }
      return jsonResponse({ data: USER })
    })

    renderApp({ path: '/', storage: memoryStorage('stored-token') })

    await waitFor(() => {
      expect(screen.getByText('1.5 ETH')).toBeDefined()
    })
  })

  it('says the portfolio is unavailable rather than showing a zero when the sweep fails', async () => {
    stubFetch((url) => {
      if (url.includes('/chains')) {
        return jsonResponse({ data: [] })
      }
      if (url.includes('/wallets/balances')) {
        return jsonResponse(
          { error: { code: 'SERVICE_UNAVAILABLE', message: 'down' } },
          { status: 503 },
        )
      }
      if (url.includes('/wallets') || url.includes('/contracts')) {
        return jsonResponse({
          data: [],
          pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
        })
      }
      return jsonResponse({ data: USER })
    })

    renderApp({ path: '/', storage: memoryStorage('stored-token') })

    await waitFor(() => {
      expect(screen.getByText('Unavailable')).toBeDefined()
    })
  })

  it('still separates the browser wallet from the signed-in account', async () => {
    renderApp({ path: '/', storage: memoryStorage('stored-token') })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Browser wallet' })).toBeDefined()
    })

    const text = screen.getByRole('main').textContent ?? ''

    expect(text).toContain('separate from signing in to this dashboard')
  })
})
