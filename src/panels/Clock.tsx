import { useEffect, useRef, useState } from 'react'
import { formatted } from '../visit.ts'
import type { Props } from './index'

const moments = [
  [150, '夜半', 'Late night'],
  [330, '黎明', 'Dawn'],
  [432, '清晨', 'Morning'],
  [820, '午后', 'Afternoon'],
  [1068, '黄昏', 'Sunset'],
  [1166, '蓝调', 'Blue hour'],
  [1334, '深夜', 'Night'],
] as const

export function Clock({ en, clock, open, selectTime, follow, tour }: Props) {
  // Keep the readout responsive without rebuilding the landscape for every pointer event.
  const [draft, setDraft] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const minute = draft ?? clock.minutes
  const following = clock.mode === 'live' && draft === null
  const label = formatted(minute)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function commit(value: number) {
    window.clearTimeout(timer.current)
    timer.current = undefined
    setDraft(null)
    selectTime(value)
  }

  function preview(value: number) {
    window.clearTimeout(timer.current)
    setDraft(value)
    timer.current = window.setTimeout(() => commit(value), 80)
  }

  function flush() {
    if (timer.current !== undefined) commit(minute)
  }

  return (
    <div id="clockPanel">
      <p>
        {en
          ? 'Light follows your local clock. Pick a time to hold the light still, or watch a whole day pass.'
          : '天色随设备时间变化。也可以选一个时刻停留，或从昨夜的月光看到今夜。'}
      </p>
      <div className="panel-row">
        <label htmlFor="clock">{en ? 'Scene time' : '画面时刻'}</label>
        <output id="readClock" htmlFor="clock" aria-live="off">
          {label}
        </output>
      </div>
      <input
        id="clock"
        type="range"
        min={0}
        max={1439}
        step={1}
        value={minute}
        aria-valuetext={label}
        onChange={(e) => preview(e.currentTarget.valueAsNumber)}
        onPointerUp={flush}
        onKeyUp={flush}
        onBlur={flush}
      />
      <div className="panel-moments">
        {moments.map(([time, zh, english]) => (
          <button
            key={time}
            data-time={time}
            aria-pressed={!following && time === minute}
            onClick={() => {
              commit(time)
              open(null)
            }}
          >
            <span>{en ? english : zh}</span>
            <small>{formatted(time)}</small>
          </button>
        ))}
      </div>
      <div className="panel-actions">
        <button id="tour" onClick={tour}>
          {en ? 'Watch a day' : '看一昼夜'}
        </button>
        <button id="now" aria-pressed={following} onClick={follow}>
          {en ? 'Follow local time' : '跟随本地时间'}
        </button>
      </div>
    </div>
  )
}
