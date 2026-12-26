/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * The document, the local mark and the Vercel configuration are files rather
 * than code, so nothing else fails if they drift. These checks keep the title,
 * the description, the favicon and the rewrite that makes a deep link work in
 * step with the app they describe.
 */

const read = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8')

describe('index.html', () => {
  it('titles the document and describes it for a search result', () => {
    const html = read('../index.html')

    // The title in index.html and the PRODUCT_NAME constant agree character for
    // character (guards/tokens.test.ts holds the pair).
    expect(html).toContain('<title>Vaultline — Multisig Operations Console</title>')
    expect(html).toMatch(/<meta\s+name="description"\s+content="[^"]{20,}"\s*\/>/)
    expect(html).toContain('property="og:image" content="/og-image.svg"')
  })

  it('preloads the sans face inside the head so the first paint skips the swap', () => {
    const html = read('../index.html')
    const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'))

    expect(head).toContain('rel="preload"')
    expect(head).toContain('/src/fonts/geist-latin-wght-normal.woff2')
    expect(html.trimEnd().endsWith('</html>')).toBe(true)
  })

  it('references a favicon this repository ships rather than a remote host', () => {
    const html = read('../index.html')

    expect(html).toContain('href="/favicon.svg"')
    expect(html).not.toMatch(/rel="icon"[^>]*href="https?:/)
    // Vite rewrites a literal `new URL(..., import.meta.url)` to an asset URL,
    // so the path is resolved from the package root the test runs in instead.
    expect(existsSync(resolve(process.cwd(), 'public/favicon.svg'))).toBe(true)
  })
})

describe('vercel.json', () => {
  const config = JSON.parse(read('../../vercel.json')) as {
    installCommand?: string
    buildCommand?: string
    outputDirectory?: string
    rewrites?: { source: string; destination: string }[]
    headers?: { source: string; headers: { key: string; value: string }[] }[]
  }

  it('installs locked dependencies, builds the frontend and publishes its build output', () => {
    expect(config.installCommand).toBe('cd frontend && npm ci')
    expect(config.buildCommand).toBe('cd frontend && npm run build')
    expect(config.outputDirectory).toBe('frontend/dist')
  })

  it('pins the project root to the Node version the frontend requires', () => {
    const root = JSON.parse(read('../../package.json')) as {
      engines?: { node?: string }
    }

    expect(root.engines?.node).toBe('24.x')
  })

  it('rewrites every path so a refresh or a deep link lands on the app', () => {
    expect(config.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }])
  })

  it('sends the same security headers as the existing deployment configuration', () => {
    const headers = (config.headers ?? [])
      .flatMap((entry) => entry.headers)
      .reduce<Record<string, string>>((acc, h) => Object.assign(acc, { [h.key]: h.value }), {})

    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBe('no-referrer')
    expect(headers['X-Frame-Options']).toBe('DENY')
    expect(headers['Permissions-Policy']).toBe('geolocation=(), microphone=(), camera=()')
  })
})
