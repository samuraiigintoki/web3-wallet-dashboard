import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { errorResponse, jsonResponse, stubFetch, type FetchCall } from '../test/http.ts'
import { currentPath, memoryStorage, renderApp } from '../test/renderApp.tsx'
import { PAGE_SIZE } from '../data/page.ts'

const USER = { id: 5, email: 'ada@example.com', createdAt: '2026-10-06T12:00:00Z' }

const SEPOLIA = {
  chainId: 11155111,
  name: 'Sepolia',
  symbol: 'ETH',
  isTestnet: true,
}

const CONTRACT = {
  id: 7,
  address: '0x5b324f41e5889cf94cba8e909089683a1a97c318',
  chainId: 11155111,
  label: 'Project multisig',
  enabled: true,
  startBlock: 5_800_000,
  createdAt: '2026-10-01T10:00:00Z',
  indexingStatus: 'pending',
}

function bodyOf(call: FetchCall | undefined): unknown {
  const raw = call?.init.body
  return typeof raw === 'string' ? (JSON.parse(raw) as unknown) : undefined
}

function contractsCall(calls: FetchCall[]): FetchCall[] {
  return calls.filter((call) => call.url.includes('/api/v1/contracts'))
}

function apiFetch(
  options: {
    contract?: () => Response | Promise<Response>
    create?: (body: unknown) => Response
    update?: (body: unknown) => Response
    remove?: () => Response
    list?: () => Response
  } = {},
) {
  return stubFetch((url: string, init: RequestInit) => {
    if (url.includes('/users/me')) {
      return jsonResponse({ data: USER })
    }

    if (url.includes('/chains')) {
      return jsonResponse({ data: [SEPOLIA] })
    }

    if (url.includes('/auth/logout')) {
      return jsonResponse({ data: { message: 'signed out' } })
    }

    if (url.includes('/api/v1/contracts')) {
      const body =
        typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined

      if (init.method === 'POST') {
        return options.create?.(body) ?? jsonResponse({ data: CONTRACT }, { status: 201 })
      }

      if (init.method === 'PATCH') {
        return options.update?.(body) ?? jsonResponse({ data: CONTRACT })
      }

      if (init.method === 'DELETE') {
        return options.remove?.() ?? new Response(null, { status: 204 })
      }

      if (/\/contracts\/\d+$/.test(url)) {
        return options.contract?.() ?? jsonResponse({ data: CONTRACT })
      }

      return (
        options.list?.() ??
        jsonResponse({
          data: [],
          pagination: { page: 1, pageSize: PAGE_SIZE, totalItems: 0, totalPages: 0 },
        })
      )
    }

    return jsonResponse({ data: {} })
  })
}

beforeEach(() => {
  vi.unstubAllGlobals()
})

describe('track contract form', () => {
  it('prefills the showcase deployment and its deployment block, then creates it on confirm', async () => {
    const user = userEvent.setup()
    const fetchStub = apiFetch()
    renderApp({ path: '/contracts', storage: memoryStorage('stored-token') })

    await user.click(await screen.findByRole('button', { name: 'Track a contract' }))
    await user.click(await screen.findByRole('button', { name: 'Track showcase multisig' }))

    expect(
      (screen.getByLabelText('Contract address') as HTMLInputElement).value.toLowerCase(),
    ).toBe(CONTRACT.address)
    expect((screen.getByLabelText('Start block') as HTMLInputElement).value).toBe('11831568')
    expect((screen.getByLabelText('Label') as HTMLInputElement).value).toBe(
      'SolHuger Showcase Multisig',
    )

    await user.click(screen.getByRole('button', { name: 'Track contract' }))

    await waitFor(() => {
      expect(currentPath()).toBe('/contracts/7')
    })

    const post = contractsCall(fetchStub.calls).find((call) => call.init.method === 'POST')
    expect(post).toBeDefined()
    expect(bodyOf(post)).toEqual({
      address: CONTRACT.address,
      chainId: 11155111,
      label: 'SolHuger Showcase Multisig',
      startBlock: 11831568,
    })
  })

  it('refuses to submit while the start block is empty and sends no POST', async () => {
    const user = userEvent.setup()
    const fetchStub = apiFetch()
    renderApp({ path: '/contracts', storage: memoryStorage('stored-token') })

    await user.click(await screen.findByRole('button', { name: 'Track a contract' }))
    await user.clear(screen.getByLabelText('Start block'))
    await user.click(screen.getByRole('button', { name: 'Track contract' }))

    expect(await screen.findByText('Enter the deployment block.')).toBeDefined()
    expect(
      contractsCall(fetchStub.calls).some((call) => call.init.method === 'POST'),
    ).toBe(false)
  })

  it('shows the duplicate sentence for a 409 and sends no second request', async () => {
    const user = userEvent.setup()
    apiFetch({
      create: () =>
        errorResponse(409, 'RESOURCE_CONFLICT', { message: 'contract already tracked' }),
    })
    renderApp({ path: '/contracts', storage: memoryStorage('stored-token') })

    await user.click(await screen.findByRole('button', { name: 'Track a contract' }))
    await user.click(await screen.findByRole('button', { name: 'Track showcase multisig' }))
    await user.type(screen.getByLabelText('Start block'), '0')
    await user.click(screen.getByRole('button', { name: 'Track contract' }))

    expect(
      await screen.findByText('This account already tracks that address on Sepolia.'),
    ).toBeDefined()
    expect(currentPath()).toBe('/contracts')
  })
})

describe('contract detail page', () => {
  it('shows the saved record and its indexing availability', async () => {
    apiFetch()
    renderApp({ path: '/contracts/7', storage: memoryStorage('stored-token') })

    expect(await screen.findByRole('heading', { name: 'Project multisig' })).toBeDefined()
    expect(screen.getByText(CONTRACT.address)).toBeDefined()
    expect(screen.getByText('Pending.')).toBeDefined()
    expect(screen.getByText(/Indexing is available for this record/)).toBeDefined()
    expect(screen.getByText('5800000')).toBeDefined()
  })

  it('renames the tracking with only the label in the PATCH body', async () => {
    const user = userEvent.setup()
    const fetchStub = apiFetch({
      update: () => jsonResponse({ data: { ...CONTRACT, label: 'Treasury multisig' } }),
    })
    renderApp({ path: '/contracts/7', storage: memoryStorage('stored-token') })

    const label = await screen.findByLabelText('Label')
    await user.clear(label)
    await user.type(label, 'Treasury multisig')
    await user.click(screen.getByRole('button', { name: 'Save label' }))

    await waitFor(() => {
      const patch = contractsCall(fetchStub.calls).find(
        (call) => call.init.method === 'PATCH',
      )
      expect(patch).toBeDefined()
      expect(bodyOf(patch)).toEqual({ label: 'Treasury multisig' })
    })
  })

  it('toggles tracking with only enabled in the PATCH body', async () => {
    const user = userEvent.setup()
    const fetchStub = apiFetch({
      update: () => jsonResponse({ data: { ...CONTRACT, enabled: false } }),
    })
    renderApp({ path: '/contracts/7', storage: memoryStorage('stored-token') })

    await user.click(await screen.findByRole('button', { name: 'Disable tracking' }))

    await waitFor(() => {
      const patch = contractsCall(fetchStub.calls).find(
        (call) => call.init.method === 'PATCH',
      )
      expect(patch).toBeDefined()
      expect(bodyOf(patch)).toEqual({ enabled: false })
    })
  })

  it('removes the tracking only after the confirmation and returns to the list', async () => {
    const user = userEvent.setup()
    const fetchStub = apiFetch()
    renderApp({ path: '/contracts/7', storage: memoryStorage('stored-token') })

    await user.click(await screen.findByRole('button', { name: 'Remove tracking' }))
    expect(
      contractsCall(fetchStub.calls).some((call) => call.init.method === 'DELETE'),
    ).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Confirm remove tracking' }))

    await waitFor(() => {
      expect(currentPath()).toBe('/contracts')
    })
    expect(
      contractsCall(fetchStub.calls).some((call) => call.init.method === 'DELETE'),
    ).toBe(true)
  })

  it('reports a 404 contract without claiming anything about it', async () => {
    apiFetch({
      contract: () =>
        errorResponse(404, 'RESOURCE_NOT_FOUND', { message: 'contract not found' }),
    })
    renderApp({ path: '/contracts/7', storage: memoryStorage('stored-token') })

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('no longer exists')
  })
})
