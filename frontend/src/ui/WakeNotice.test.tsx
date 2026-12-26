import { render, screen } from '@testing-library/react'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  WakeNotice,
  WAKE_NOTICE_DELAY_MS,
  WAKE_NOTICE_SENTENCE,
} from './WakeNotice.tsx'

const WAKE_SENTENCE = /had stopped while nobody was using it/

describe('wake notice', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is silent while a wait is still an ordinary one', () => {
    const { container } = render(<WakeNotice />)

    expect(screen.queryByText(WAKE_SENTENCE)).toBeNull()
    // The region itself is present from the first frame, so the sentence is a
    // change inside it rather than a new region appearing.
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('')
  })

  it('explains the wait once it is long enough to be a wake', () => {
    vi.useFakeTimers()
    render(<WakeNotice />)

    act(() => {
      vi.advanceTimersByTime(WAKE_NOTICE_DELAY_MS)
    })

    expect(screen.getByText(WAKE_NOTICE_SENTENCE)).toBeDefined()
  })

  it('does not fire after the screen has gone', () => {
    vi.useFakeTimers()
    const { unmount } = render(<WakeNotice />)

    unmount()

    expect(() => {
      act(() => {
        vi.advanceTimersByTime(WAKE_NOTICE_DELAY_MS)
      })
    }).not.toThrow()
    expect(vi.getTimerCount()).toBe(0)
  })
})
