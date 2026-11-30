import { act, renderHook } from '@testing-library/react'
import { useToday } from './useToday'

describe('useToday', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 30, 23, 59, 30))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returnsTheLocalDate', () => {
    const { result } = renderHook(() => useToday())

    expect(result.current).toBe('2026-11-30')
  })

  it('switchesToTheNextDayWhenTheLocalMidnightPasses', () => {
    const { result } = renderHook(() => useToday())

    act(() => {
      vi.advanceTimersByTime(29 * 1000)
    })
    expect(result.current).toBe('2026-11-30')

    act(() => {
      vi.advanceTimersByTime(2 * 1000)
    })
    expect(result.current).toBe('2026-12-01')
  })

  it('keepsTrackOfTheFollowingMidnightsToo', () => {
    const { result } = renderHook(() => useToday())

    act(() => {
      vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 60 * 1000)
    })

    expect(result.current).toBe('2026-12-02')
  })

  it('catchesUpOnVisibilityChangeButOnlyWhenTheTabIsVisible', () => {
    const { result } = renderHook(() => useToday())
    const visibility = vi.spyOn(document, 'visibilityState', 'get')

    vi.setSystemTime(new Date(2026, 11, 1, 7, 0, 0))
    visibility.mockReturnValue('hidden')
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(result.current).toBe('2026-11-30')

    visibility.mockReturnValue('visible')
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(result.current).toBe('2026-12-01')
  })

  it('catchesUpOnWindowFocus', () => {
    const { result } = renderHook(() => useToday())

    vi.setSystemTime(new Date(2026, 11, 1, 7, 0, 0))
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })

    expect(result.current).toBe('2026-12-01')
  })

  it('stopsListeningAndTimingOnceUnmounted', () => {
    const { unmount } = renderHook(() => useToday())

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})
