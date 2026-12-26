import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  emptyResponse,
  errorResponse,
  jsonResponse,
  stubFetch,
  type FetchStub,
} from '../test/http.ts'
import { createApiClient } from './client.ts'
import { ApiError, isApiError } from './errors.ts'
import { API_BASE } from './request.ts'

const TOKEN = '«FREEPI_SECRET:SECRET_310»'

const CONTRACT = {
  id: 7,
  address: '0x00000000000000000000000000000000000000b2',
  chainId: 11155111,
  label: 'Team multisig',
  enabled: true,
  startBlock: 1234567,
  createdAt: '2026-10-18T09:00:00Z',
  indexingStatus: 'pending',
}

function createClient(
  getToken: () => string | null = () => TOKEN,
  onUnauthorized = vi.fn(),
) {
  return {
    client: createApiClient({ getToken, onUnauthorized }),
    onUnauthorized,
  }
}

function expectUnexpectedResponse(run: () => Promise<unknown>): Promise<void> {
  return expect(run()).rejects.toSatisfy((error: unknown) => {
    expect(isApiError(error)).toBe(true)
    expect((error as ApiError).code).toBe('UNEXPECTED_RESPONSE')
    return true
  })
}

describe('contract create call', () => {
  let http: FetchStub

  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  const create = (overrides: Record<string, unknown> = {}) =>
    createClient().client.createContract({
      address: CONTRACT.address,
      chainId: CONTRACT.chainId,
      label: CONTRACT.label,
      startBlock: CONTRACT.startBlock,
      ...overrides,
    })

  it('sends exactly the four create fields and the bearer', async () => {
    http = stubFetch(() => jsonResponse({ data: CONTRACT }, { status: 201 }))

    await create()

    expect(http.lastCall().url).toBe(`${API_BASE}/contracts`)
    expect(http.lastCall().init.method).toBe('POST')
    expect(http.headers()['authorization']).toBe(`Bearer ${TOKEN}`)
    expect(http.body()).toEqual({
      address: CONTRACT.address,
      chainId: CONTRACT.chainId,
      label: CONTRACT.label,
      startBlock: CONTRACT.startBlock,
    })
  })

  it('returns the created tracking on 201', async () => {
    stubFetch(() => jsonResponse({ data: CONTRACT }, { status: 201 }))

    await expect(create()).resolves.toEqual(CONTRACT)
  })

  it('rejects a created row without indexingStatus', async () => {
    const { indexingStatus: _omitted, ...withoutStatus } = CONTRACT
    stubFetch(() => jsonResponse({ data: withoutStatus }, { status: 201 }))

    await expectUnexpectedResponse(create)
  })

  it('passes a 409 conflict through as an ApiError with its status', async () => {
    stubFetch(() =>
      errorResponse(409, 'RESOURCE_CONFLICT', { message: 'contract already tracked' }),
    )

    await expect(create()).rejects.toSatisfy((error: unknown) => {
      expect(isApiError(error)).toBe(true)
      expect((error as ApiError).status).toBe(409)
      return true
    })
  })
})

describe('contract update call', () => {
  let http: FetchStub

  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('patches only the label when only the label is given', async () => {
    http = stubFetch(() =>
      jsonResponse({ data: { ...CONTRACT, label: 'Treasury' } }),
    )

    await createClient().client.updateContract(7, { label: 'Treasury' })

    expect(http.lastCall().url).toBe(`${API_BASE}/contracts/7`)
    expect(http.lastCall().init.method).toBe('PATCH')
    expect(http.headers()['authorization']).toBe(`Bearer ${TOKEN}`)
    expect(http.body()).toEqual({ label: 'Treasury' })
  })

  it('patches only enabled when only enabled is given', async () => {
    http = stubFetch(() => jsonResponse({ data: { ...CONTRACT, enabled: false } }))

    await createClient().client.updateContract(7, { enabled: false })

    expect(http.body()).toEqual({ enabled: false })
  })

  it('sends both mutable fields when both are given', async () => {
    http = stubFetch(() => jsonResponse({ data: CONTRACT }))

    await createClient().client.updateContract(7, { label: 'Ops', enabled: true })

    expect(http.body()).toEqual({ label: 'Ops', enabled: true })
  })

  it('rejects a response that describes a different contract', async () => {
    stubFetch(() => jsonResponse({ data: { ...CONTRACT, id: 8 } }))

    await expectUnexpectedResponse(() =>
      createClient().client.updateContract(7, { label: 'Ops' }),
    )
  })

  it('passes a 404 through with its status', async () => {
    stubFetch(() =>
      errorResponse(404, 'RESOURCE_NOT_FOUND', { message: 'contract not found' }),
    )

    await expect(
      createClient().client.updateContract(7, { label: 'Ops' }),
    ).rejects.toSatisfy((error: unknown) => {
      expect(isApiError(error)).toBe(true)
      expect((error as ApiError).status).toBe(404)
      return true
    })
  })
})

describe('contract delete call', () => {
  let http: FetchStub

  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends DELETE to the addressed contract with no body', async () => {
    http = stubFetch(() => emptyResponse(204))

    await createClient().client.deleteContract(7)

    expect(http.lastCall().url).toBe(`${API_BASE}/contracts/7`)
    expect(http.lastCall().init.method).toBe('DELETE')
    expect(http.lastCall().init.body).toBeUndefined()
    expect(http.headers()['authorization']).toBe(`Bearer ${TOKEN}`)
  })

  it('resolves on 204 with no body', async () => {
    stubFetch(() => emptyResponse(204))

    await expect(createClient().client.deleteContract(7)).resolves.toBeUndefined()
  })

  it.each([
    ['an empty 200', 200],
    ['an empty 202', 202],
  ])('refuses %s as a confirmation', async (_name, status) => {
    stubFetch(() => emptyResponse(status))

    await expectUnexpectedResponse(() => createClient().client.deleteContract(7))
  })

  it('passes a repeated-delete 404 through with its status', async () => {
    stubFetch(() =>
      errorResponse(404, 'RESOURCE_NOT_FOUND', { message: 'contract not found' }),
    )

    await expect(createClient().client.deleteContract(7)).rejects.toSatisfy(
      (error: unknown) => {
        expect(isApiError(error)).toBe(true)
        expect((error as ApiError).status).toBe(404)
        return true
      },
    )
  })

  it('refuses a non-positive id before sending anything', async () => {
    http = stubFetch(() => emptyResponse(204))

    await expectUnexpectedResponse(() => createClient().client.deleteContract(0))
    expect(http.calls).toHaveLength(0)
  })
})
