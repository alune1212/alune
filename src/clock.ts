import { useEffect, useState } from 'react'
import { localTime, stepTour } from './visit.ts'

export function useClock() {
  const [clock, set] = useState(localTime)
  useEffect(() => {
    if (clock.mode !== 'live') return
    let timer: number
    const sync = () => {
      window.clearTimeout(timer)
      if (document.hidden) return
      const next = localTime()
      set((prev) =>
        prev.mode === 'live' && (prev.minutes !== next.minutes || prev.calendarDay !== next.calendarDay)
          ? next
          : prev,
      )
      timer = window.setTimeout(sync, 60020 - (Date.now() % 60000))
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pageshow', sync)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pageshow', sync)
    }
  }, [clock.mode])

  useEffect(() => {
    if (clock.mode !== 'tour') return
    // Allow a full interval to see each painting even when rendering a scene
    // took longer than a frame. Background tabs wait for the visitor to return.
    let timer: number
    function schedule() {
      window.clearTimeout(timer)
      if (!document.hidden)
        timer = window.setTimeout(() => {
          set((prev) => (prev.mode === 'tour' ? stepTour(prev) : prev))
        }, 3200)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [clock])

  return {
    clock,
    choose: (minutes: number) => set((prev) => ({ ...prev, minutes, mode: 'manual', frame: null })),
    stop: () => set((prev) => (prev.mode === 'tour' ? { ...prev, mode: 'manual' } : prev)),
    follow: () => set(localTime()),
    tour: () => set(stepTour(localTime())),
  }
}
