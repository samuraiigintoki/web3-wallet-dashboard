import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// The default 1s waitFor budget is below what a jsdom render plus a stubbed
// session restore measures when the suite's workers share the machine. The
// assertions stay the same; only the time they are allowed to settle grows.
configure({ asyncUtilTimeout: 10000 })

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})
