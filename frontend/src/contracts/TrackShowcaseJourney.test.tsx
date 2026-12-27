import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { jsonResponse, stubFetch, type FetchCall } from '../test/http.ts'
import { currentPath, memoryStorage, renderApp } from '../test/renderApp.tsx'
import { PAGE_SIZE } from '../data/page.ts'

/**
 * The showcase tracking journey, end to end through the real screens.
 *
 * The bug this guards: the disclosure form showed the deployment block, the POST
 * carried it, and the detail page then showed 0. The stored start block is only
 * right if the value survives the request, the response, the detail read and a
 * reload, so this test asserts all four, not just the input value.
 *
 * The stub behaves like the API: it stores what was posted and answers later
 * reads from that store, which is what makes the reload assertion meaningful.
 */

const USER = { id: 5, email: 'ada@example.com', createdAt: '2026-10-06T12:00:00Z' }

const SHOWCASE_ADDRESS = '0x5b324f41e5889cf94cba8e909089683a1a97c318'
const DEPLOYMENT_BLOCK = 11831568

type Stored = {
  id: number
  address: string
  chainId: number
  label: string
  enabled: boolean
  startBlock: number
  createdAt: string
  indexingStatus: string
}

function apiFetch() {
  const stored: Stored[] = []
  let nextId = 7

  const stub = stubFetch((url: string, init: RequestInit) => {
    if (url.includes('/users/me')) {
      return jsonResponse({ data: USER })
    }

    if (url.includes('/chains')) {
      return jsonResponse({
        data: [{ chainId: 11155111, name: 'Sepolia', symbol: 'ETH', isTestnet: true }],
      })
    }

    if (url.includes('/auth/logout')) {
      return jsonResponse({ data: { message: 'signed out' } })
    }

    if (init.method === 'POST' && /\/contracts$/.test(url)) {
      const body = JSON.parse(typeof init.body === 'string' ? init.body : '{}') as {
        address: string
        chainId: number
        label: string
        startBlock: number
      }
      const created: Stored = {
        id: nextId,
        address: body.address,
        chainId: body.chainId,
        label: body.label,
        enabled: true,
        startBlock: body.startBlock,
        createdAt: '2026-12-27T00:00:00Z',
        indexingStatus: 'pending',
      }
      nextId += 1
      stored.push(created)
      return jsonResponse({ data: created }, { status: 201 })
    }

    const detail = /\/contracts\/(\d+)$/.exec(url)
    if (detail !== null) {
      const found = stored.find((row) => row.id === Number(detail[1]))
      return found === undefined
        ? jsonResponse({ error: { code: 'RESOURCE_NOT_FOUND', message: 'gone' } }, { status: 404 })
        : jsonResponse({ data: found })
    }

    if (url.includes('/contracts')) {
      return jsonResponse({
        data: stored,
        pagination: { page: 1, pageSize: PAGE_SIZE, totalItems: stored.length, totalPages: 1 },
      })
    }

    return jsonResponse({ data: {} })
  })

  return { stub, stored }
}

function bodies(calls: FetchCall[]): { url: string; body: unknown }[] {
  return calls
    .filter((call) => call.init.body !== undefined && call.init.body !== null)
    .map((call) => ({ url: call.url, body: JSON.parse(typeof call.init.body === 'string' ? call.init.body : '{}') as unknown }))
}

beforeEach(() => {
  vi.unstubAllGlobals()
})

describe('tracking the showcase multisig from the Overview', () => {
  it('keeps the deployment block through the request, the response, the detail page and a reload', async () => {
    const user = userEvent.setup()
    const { stub } = apiFetch()

    const view = renderApp({ path: '/', storage: memoryStorage('stored-token') })

    // The Overview action opens Contracts with the form already open.
    const action = await screen.findByRole('link', { name: 'Track contract' })
    await user.click(action)

    await waitFor(() => {
      expect(currentPath()).toBe('/contracts?action=track')
    })
    expect(await screen.findByRole('heading', { name: 'Track a contract' })).toBeDefined()

    await user.click(await screen.findByRole('button', { name: 'Track showcase multisig' }))

    // The prefill is the checksummed spelling from the brand module; the value
    // the client sends is normalised to lowercase.
    expect(
      (screen.getByLabelText('Contract address') as HTMLInputElement).value.toLowerCase(),
    ).toBe(SHOWCASE_ADDRESS)
    expect((screen.getByLabelText('Label') as HTMLInputElement).value).toBe(
      'SolHuger Showcase Multisig',
    )
    expect((screen.getByLabelText('Start block') as HTMLInputElement).value).toBe(
      String(DEPLOYMENT_BLOCK),
    )

    await user.click(screen.getByRole('button', { name: 'Track contract' }))

    await waitFor(() => {
      expect(currentPath()).toBe('/contracts/7')
    })

    // The request body carries the block as a number, not a string.
    const post = bodies(stub.calls).find((call) => /\/contracts$/.test(call.url))
    expect(post?.body).toEqual({
      address: SHOWCASE_ADDRESS,
      chainId: 11155111,
      label: 'SolHuger Showcase Multisig',
      startBlock: DEPLOYMENT_BLOCK,
    })

    // The response the server sent back keeps it.
    expect(await screen.findByRole('heading', { name: 'SolHuger Showcase Multisig' })).toBeDefined()
    expect(screen.getByText(String(DEPLOYMENT_BLOCK))).toBeDefined()

    // A reload fetches the contract again from the server, not from memory.
    view.unmount()
    renderApp({ path: '/contracts/7', storage: memoryStorage('stored-token') })

    expect(await screen.findByRole('heading', { name: 'SolHuger Showcase Multisig' })).toBeDefined()
    expect(screen.getByText(String(DEPLOYMENT_BLOCK))).toBeDefined()
    expect(screen.queryByText('Start block 0')).toBeNull()
  })
})
