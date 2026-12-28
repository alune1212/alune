import type { Desk, Studio } from './studio.ts'

type Props = {
  en: boolean
  hidden: boolean
  desk: Desk
  studio: Studio
  work: (keyboard: boolean) => void
  save: () => void
  clearNotice: () => void
}

export function Artwork({ en, hidden, desk, studio, work, save, clearNotice }: Props) {
  const { phase, paused, raw, armed } = desk
  const title = en ? 'Mountains from a Line' : '一线成山'
  return (
    <section
      id="studio"
      aria-label={title}
      inert={hidden}
      data-armed={armed}
      data-drawing={phase === 'drawing'}
    >
      <canvas id="sky" className="layer" aria-hidden="true" />
      <div id="atmosphere" className="layer" />
      <div id="veil" className="layer" />
      <canvas id="moon" role="img" aria-label={en ? 'The moon' : '月亮'} />
      <canvas id="back" className="layer" aria-hidden="true" />
      <canvas id="ink" className="layer" aria-hidden="true" />
      <h1 id="title">{title}</h1>
      <div
        id="paper"
        tabIndex={-1}
        role="application"
        aria-label={
          en
            ? 'Draw a line. Release to make a hundred copies, or press Enter for twin peaks.'
            : '按住画一笔，松开后临摹一百次。回车可体验双峰。'
        }
        onPointerDown={(event) => {
          clearNotice()
          studio.startPen(event.nativeEvent)
        }}
        onPointerMove={(event) => studio.movePen(event.nativeEvent)}
        onPointerUp={(event) => studio.endPen(event.nativeEvent)}
        onPointerCancel={(event) => studio.cancelPen(event.pointerId)}
        onLostPointerCapture={(event) => studio.cancelPen(event.pointerId)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && phase === 'empty') {
            event.preventDefault()
            studio.sample('双峰')
          }
        }}
      />
      <button
        id="scrollCue"
        aria-label={en ? 'Go to Mountains from a Line' : '前往《一线成山》'}
        onClick={(event) => work(event.detail === 0)}
      />
      {raw && <div id="rawNote">{en ? 'Original stroke' : '原笔'}</div>}
      <div id="center">
        {phase === 'empty' && (
          <button
            id="start"
            aria-pressed={armed}
            onClick={() => {
              clearNotice()
              studio.arm()
            }}
          >
            {armed
              ? en
                ? 'Draw · Tap to cancel'
                : '画一笔 · 点此取消'
              : en
                ? 'Add the last stroke'
                : '添上最后一笔'}
          </button>
        )}
        {phase === 'making' && (
          <div id="making" className="actions">
            <output id="progress" htmlFor="scrub" aria-live="off">
              000 / 100
            </output>
            <input
              id="scrub"
              type="range"
              min="0"
              max="100"
              defaultValue="0"
              aria-label={en ? 'View a copy' : '查看第几次临摹'}
              onPointerDown={() => studio.pause(true)}
              onChange={(e) => studio.seek(e.currentTarget.valueAsNumber)}
            />
            <button id="pause" onClick={() => studio.pause(!paused)}>
              {paused ? (en ? 'Play' : '继续') : en ? 'Pause' : '暂停'}
            </button>
            <i aria-hidden="true" />
            <button id="finish" onClick={() => studio.finish()}>
              {en ? 'Skip' : '跳至成画'}
            </button>
          </div>
        )}
        {phase === 'done' && !raw && (
          <div id="done" className="actions">
            <button id="again" onClick={() => studio.again()}>
              {en ? 'Draw again' : '再画一次'}
            </button>
            <i aria-hidden="true" />
            <button id="save" onClick={save}>
              {en ? 'Save' : '保存作品'}
            </button>
          </div>
        )}
        {raw && (
          <button id="toArt" onClick={() => studio.raw(false)}>
            {en ? 'See painting' : '看成画'}
          </button>
        )}
      </div>
    </section>
  )
}
