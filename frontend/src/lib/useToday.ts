import { useEffect, useState } from 'react'
import { todayIso } from './dates'

function untilNextMidnight(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()
}

/**
 * Today's date (`yyyy-MM-dd`, local zone) that keeps itself current. A page left open overnight, a laptop that
 * slept through midnight or a phone tab restored from memory would otherwise keep showing, and saving to, the
 * day it was opened on. Re-reads the date at the next local midnight and whenever the tab becomes visible or
 * focused again (timers do not reliably run while the machine sleeps).
 */
export function useToday(): string {
  const [today, setToday] = useState(todayIso)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined

    function refresh() {
      clearTimeout(timer)
      setToday(todayIso())
      timer = setTimeout(refresh, untilNextMidnight(new Date()))
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }

    timer = setTimeout(refresh, untilNextMidnight(new Date()))
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return today
}
