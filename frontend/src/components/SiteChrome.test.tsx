import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MULTISIG_ADDRESS } from '../provider/multisig.ts'
import { jsonResponse, stubFetch } from '../test/http.ts'
import { memoryStorage, renderApp } from '../test/renderApp.tsx'
import { MULTISIG_EXPLORER_URL, REPOSITORY_URL } from './SiteChrome.tsx'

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

function linkHref(name: string): string | null {
  return screen.getByRole('link', { name }).getAttribute('href')
}

describe('the network notice', () => {
  it('names Sepolia and warns about real funds on the sign-in page', () => {
    renderApp({ path: '/login' })

    expect(screen.getByText('Ethereum Sepolia')).toBeDefined()
    expect(screen.getByText('Testnet only - do not use real funds.')).toBeDefined()
  })

  it('is shown to a signed-in account as well, not only to visitors', async () => {
    renderApp({ path: '/', storage: memoryStorage('stored-token') })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Overview' })).toBeDefined()
    })

    expect(screen.getByRole('note').textContent).toContain('Ethereum Sepolia')
    expect(screen.getByRole('note').textContent).toContain('Testnet only')
  })
})

describe('the footer links', () => {
  it('points at the public repository and the verified multisig deployment', () => {
    renderApp({ path: '/login' })

    expect(linkHref('Source on GitHub')).toBe(REPOSITORY_URL)
    expect(REPOSITORY_URL).toBe('https://github.com/samuraiigintoki/web3-wallet-dashboard')
    expect(linkHref('Multisig contract on Sepolia Etherscan')).toBe(MULTISIG_EXPLORER_URL)
    expect(MULTISIG_EXPLORER_URL).toBe(
      `https://sepolia.etherscan.io/address/${MULTISIG_ADDRESS}`,
    )
  })

  it('prints the deployment address beside the link so it can be read without trusting it', () => {
    renderApp({ path: '/login' })

    expect(screen.getByText(MULTISIG_ADDRESS)).toBeDefined()
  })
})
