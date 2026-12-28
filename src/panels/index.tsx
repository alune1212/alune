import { useLayoutEffect, useRef, useState } from 'react'
import type { Stroke } from '../art/index.ts'
import type { Clock as SceneClock } from '../visit.ts'
import { Clock } from './Clock'
import { Samples, Save, Tune } from './Drawing'
import './panels.css'

const titles = {
  tools: ['画作与设置', 'Art and settings'],
  sample: ['笔迹示例', 'Sample strokes'],
  tune: ['笔迹与临摹', 'Stroke and speed'],
  explain: ['这一笔，如何成山', 'How a line becomes a mountain'],
  clock: ['天色', 'Time of day'],
  save: ['保存作品', 'Save artwork'],
  forget: ['清除本机笔迹？', 'Clear saved stroke?'],
}

export type Panel = keyof typeof titles

export interface Props {
  panel: Panel | null
  open: (next: Panel | null) => void
  en: boolean
  day: boolean
  hasSaved: boolean
  canRecover: boolean
  raw: boolean
  stroke: Stroke | null
  detail: number
  speed: number
  clock: SceneClock
  selectTime: (minute: number) => void
  follow: () => void
  tour: () => void
  useSample: (id: string) => void
  tune: (detail: number, speed: number) => void
  action: (id: 'raw' | 'replay' | 'recover' | 'forget' | 'wind') => void
  exportArt: (vertical: boolean, large: boolean) => HTMLCanvasElement
  download: (vertical: boolean) => void
  notify: (message: string) => void
}

function Tools({ en, stroke, hasSaved, canRecover, raw, open, action, notify }: Props) {
  async function fullScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      open(null)
    } catch {
      open(null)
      notify(en ? 'Try fullscreen from your browser menu.' : '可在浏览器菜单中切换全屏')
    }
  }

  return (
    <div id="toolsPanel">
      {stroke && (
        <>
          <button id="showRaw" onClick={() => action('raw')}>
            {raw ? (en ? 'See the painting' : '看成画') : en ? 'View original stroke' : '看原笔'}
          </button>
          <button id="replay" onClick={() => action('replay')}>
            {en ? 'Replay the hundred copies' : '重演临摹'}
          </button>
        </>
      )}
      {canRecover && (
        <button id="recover" onClick={() => action('recover')}>
          {en ? 'Return to my last stroke' : '看上次的一笔'}
        </button>
      )}
      <button id="sample" onClick={() => open('sample')}>
        {en ? 'Sample strokes' : '笔迹示例'}
      </button>
      <button id="tune" onClick={() => open('tune')}>
        {en ? 'Stroke and speed' : '笔迹与临摹'}
      </button>
      <button id="explain" onClick={() => open('explain')}>
        {en ? 'How the mountains form' : '成山原理'}
      </button>
      <button id="clockEntry" onClick={() => open('clock')}>
        {en ? 'Time of day' : '天色'}
      </button>
      <button id="windEntry" onClick={() => action('wind')}>
        {en ? 'Photograph · After the Wind' : '图文 · 风停以后'}
      </button>
      {hasSaved && (
        <button id="forget" onClick={() => open('forget')}>
          {en ? 'Clear my saved stroke' : '清除本机笔迹'}
        </button>
      )}
      {typeof document !== 'undefined' && document.fullscreenEnabled && (
        <button id="full" onClick={fullScreen}>
          {en ? 'Toggle fullscreen' : '切换全屏'}
        </button>
      )}
    </div>
  )
}

function Explain({ en, useSample: tryLine }: Props) {
  return (
    <div id="explainPanel">
      {en ? (
        <>
          <p>
            <strong>Can you still recognize your line in a mountain range?</strong>
          </p>
          <p>
            The sky follows local time. Your stroke sets the nearest crest. This browser remembers your last
            hand-drawn line and its detail setting. You can clear both in the lower right menu.
          </p>
          <p>
            Where your line doubles back, the ridge follows its upper edge. A dash or a vertical mark makes a
            peak nearby. Small jitters and steep slopes soften, leaving room for valleys.
          </p>
          <p>
            Each of a hundred copies inherits the curves of the one before it, drifting closer or farther
            away. Gold traces the original ridge. Choose “Replay the hundred copies” and move the slider to
            see each step.
          </p>
        </>
      ) : (
        <>
          <p>
            <strong>乱画一笔，最后还能认出自己的线吗？</strong>
          </p>
          <p>
            天色随本地时间变化。你画的那一笔决定近处的山脊。这个浏览器只记住最近一次手绘和笔迹保留程度，随时可以在右下角清除。
          </p>
          <p>
            遇到折返或重叠，先提取一条偏向上沿的轮廓。短划和竖线会在落笔附近形成山峰。再抚平过密的抖动、限制陡坡，给山谷留一点空隙。
          </p>
          <p>
            一百次临摹中，每条线都继承上一条的起伏，带着微小的偏移向远近铺开。金线标记最初提炼出的山脊。在右下角选择「重演临摹」，拖动进度条可以逐次查看。
          </p>
        </>
      )}
      <button className="panel-apply" id="toSample" onClick={() => tryLine('乱涂')}>
        {en ? 'Try a scribble' : '用一条乱线试试'} <span aria-hidden="true">→</span>
      </button>
    </div>
  )
}

function Forget({ en, open, action, hasSaved }: Props) {
  return (
    <div id="forgetPanel">
      <p id="forgetNote">
        {en
          ? 'This removes your last hand-drawn stroke from this browser. Your downloaded prints will stay on your device.'
          : '清除后，这个浏览器就不再记得你上次画的那一笔。已下载的画作会保留。'}
      </p>
      <div className="panel-actions">
        <button id="keep" onClick={() => open(null)}>
          {en ? 'Keep it' : '保留'}
        </button>
        <button id="forgetNow" disabled={!hasSaved} onClick={() => action('forget')}>
          {en ? 'Clear stroke' : '清除笔迹'}
        </button>
      </div>
    </div>
  )
}

const contents = {
  tools: Tools,
  sample: Samples,
  tune: Tune,
  explain: Explain,
  clock: Clock,
  save: Save,
  forget: Forget,
}

function Sheet(props: Props & { panel: Panel }) {
  const { panel, en, open } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const backdropPress = useRef(false)
  const [origin] = useState(panel)
  const back = origin === 'tools' && panel !== 'tools'
  const Content = contents[panel]

  // Keep a single native modal across subpages so closing returns focus to its trigger.
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])

  useLayoutEffect(() => {
    dialog.current!.scrollTop = 0
    title.current?.focus({ preventScroll: true })
  }, [panel])

  return (
    <dialog
      id="sheet"
      ref={dialog}
      aria-labelledby="panelTitle"
      aria-describedby={panel === 'forget' ? 'forgetNote' : undefined}
      onCancel={(event) => {
        event.preventDefault()
        open(null)
      }}
      onPointerDown={(event) => {
        backdropPress.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (backdropPress.current && event.target === event.currentTarget) open(null)
        backdropPress.current = false
      }}
    >
      <div className="panel-surface">
        <div className="panel-heading">
          {back && (
            <button aria-label={en ? 'Back to settings' : '返回画作与设置'} onClick={() => open('tools')}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m15 4-8 8 8 8" />
              </svg>
            </button>
          )}
          <h2 id="panelTitle" tabIndex={-1} ref={title}>
            {titles[panel][en ? 1 : 0]}
          </h2>
          <button className="close" aria-label={en ? 'Close' : '关闭'} onClick={() => open(null)}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m4 4 16 16M4 20 20 4" />
            </svg>
          </button>
        </div>
        <Content {...props} />
      </div>
    </dialog>
  )
}

export function Panels(props: Props) {
  return props.panel ? <Sheet {...props} panel={props.panel} /> : null
}
