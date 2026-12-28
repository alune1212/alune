import { useEffect, useMemo, useRef, useState } from 'react'
import { samples, ridge, type Stroke } from '../art/index.ts'
import type { Props } from './index'

const examples = [
  ['双峰', 'Twin peaks'],
  ['乱涂', 'Scribble'],
  ['打圈', 'Loops'],
  ['尖刺', 'Spikes'],
  ['竖线', 'Vertical'],
  ['短划', 'Dash'],
] as const
const speeds = [
  [0.55, '慢', 'Slow'],
  [1, '标准', 'Normal'],
  [2, '快', 'Fast'],
] as const

function line(ctx: CanvasRenderingContext2D, points: Stroke['points']) {
  const { width, height } = ctx.canvas
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(width * x, height * y)
  ctx.stroke()
}

function Example({ id, day }: { id: string; day: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const points = samples(id)
    let left = 1,
      top = 1,
      right = 0,
      bottom = 0
    for (const [x, y] of points) {
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
    const scale = Math.min(0.79 / (right - left || 0.001), 0.29 / (bottom - top || 0.001))
    ctx.clearRect(0, 0, 300, 100)
    ctx.strokeStyle = day ? '#874e12' : '#efc586'
    ctx.lineWidth = 2.8
    line(
      ctx,
      points.map(([x, y]) => [
        0.5 + (x - (left + right) / 2) * scale,
        0.5 + (y - (top + bottom) / 2) * scale * 2.45,
      ]),
    )
  }, [id, day])
  return <canvas width={300} height={100} ref={ref} aria-hidden="true" />
}

export function Samples({ en, day, useSample: tryLine }: Props) {
  return (
    <div id="samplePanel">
      <p>
        {en
          ? 'Try a stroke, then open the lower right menu to see the original. Samples leave your own saved line untouched.'
          : '选一笔试试。成画后，在右下角选择「看原笔」。试用示例不会覆盖你上次亲手画的那一笔。'}
      </p>
      <div id="samples">
        {examples.map(([id, english]) => (
          <button key={id} data-id={id} onClick={() => tryLine(id)}>
            <Example id={id} day={day} />
            {en ? english : id}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Tune({ en, day, stroke, detail, speed, tune }: Props) {
  const [amount, setAmount] = useState(detail)
  const percent = Math.round(amount * 100)
  const [rate, setRate] = useState(speed)
  const ref = useRef<HTMLCanvasElement>(null)
  const points = useMemo(() => stroke?.points ?? samples('乱涂'), [stroke])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const ctx = ref.current?.getContext('2d')
      if (!ctx) return
      const { width, height } = ctx.canvas
      ctx.clearRect(0, 0, width, height)
      ctx.strokeStyle = day ? '#506881bd' : '#b6c2d2bd'
      ctx.lineWidth = 1.75
      line(ctx, points)
      const crest = ridge(points, amount).line
      ctx.beginPath()
      for (let i = 0; i < crest.length; i++) ctx.lineTo((i * width) / (crest.length - 1), crest[i] * height)
      ctx.strokeStyle = day ? '#a65416' : '#ffcc84'
      ctx.lineWidth = 3
      ctx.stroke()
    })
    return () => cancelAnimationFrame(frame)
  }, [day, points, amount])

  return (
    <div id="tunePanel">
      <p id="tuneLead">
        {en
          ? (stroke ? 'Your stroke' : 'A sample scribble') + ' is shown in gray. Gold traces the ridge.'
          : (stroke ? '当前笔迹' : '以乱涂为例') + '，灰线是原笔，金线是提炼出的山脊。'}
      </p>
      <canvas id="probe" width={720} height={186} ref={ref} aria-hidden="true" />
      <div className="panel-row">
        <label htmlFor="detail">{en ? 'Stroke detail' : '笔迹保留'}</label>
        <output id="amount" htmlFor="detail" aria-live="off">
          {percent}%
        </output>
      </div>
      <input
        id="detail"
        type="range"
        min={0}
        max={100}
        step={1}
        value={percent}
        aria-valuetext={percent + '%'}
        onChange={(e) => setAmount(e.currentTarget.valueAsNumber / 100)}
      />
      <div className="panel-row panel-scale">
        <span>{en ? 'Softer' : '更柔和'}</span>
        <span>{en ? 'More detail' : '更多转折'}</span>
      </div>
      <div className="panel-row" id="speeds" role="group" aria-labelledby="speedLabel">
        <span id="speedLabel">{en ? 'Speed' : '临摹速度'}</span>
        {speeds.map(([value, zh, english]) => (
          <button key={value} data-rate={value} aria-pressed={rate === value} onClick={() => setRate(value)}>
            {en ? english : zh}
          </button>
        ))}
      </div>
      <button id="apply" className="panel-apply" onClick={() => tune(amount, rate)}>
        {en ? 'Apply' : '完成'}
      </button>
    </div>
  )
}

function Print({
  en,
  clock,
  exportArt,
  download,
  vertical,
}: Pick<Props, 'en' | 'clock' | 'exportArt' | 'download'> & { vertical: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const target = ref.current
      if (!target) return
      // A missing preview must not prevent the visitor from requesting the full print.
      try {
        const preview = exportArt(vertical, false)
        target.width = preview.width
        target.height = preview.height
        target.getContext('2d')?.drawImage(preview, 0, 0)
        target.hidden = false
      } catch {
        target.hidden = true
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [exportArt, vertical, clock])

  return (
    <button id={vertical ? 'portrait' : 'wide'} onClick={() => download(vertical)}>
      <canvas id={vertical ? 'pv' : 'ph'} ref={ref} aria-hidden="true" />
      <span>{vertical ? (en ? 'Phone' : '手机壁纸') : en ? 'Landscape' : '横版画作'}</span>
      <small>{vertical ? '1440 × 3120' : '3200 × 1800'}</small>
    </button>
  )
}

export function Save({ en, clock, exportArt, download }: Props) {
  return (
    <div id="savePanel">
      <p>
        {en
          ? 'Save a print without lettering. The moon returns in the phone wallpaper.'
          : '保存一张无字的画。月亮会回到手机壁纸上。'}
      </p>
      <Print en={en} clock={clock} exportArt={exportArt} download={download} vertical />
      <Print en={en} clock={clock} exportArt={exportArt} download={download} vertical={false} />
    </div>
  )
}
