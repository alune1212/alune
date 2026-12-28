import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { study, color, lettering } from './art/daylight.ts'
import { useClock } from './clock.ts'
import { formatted, tourMinutes } from './visit.ts'
import { bookmark } from './layout.ts'
import { Studio } from './studio.ts'
import { Artwork } from './Artwork.tsx'
import { Colophon, Reading } from './reading/index.tsx'
import { Panels, type Panel, type Props as PanelProps } from './panels/index.tsx'

function chapter(id: string, replace = false) {
  // 从首页滚到画桌仍保留无片段入口，避免普通重访跳过月亮。
  if (id === 'work' && !location.hash) return
  const url = new URL(location.href)
  url.hash = id === 'home' ? '' : id
  if (url.hash === location.hash) return
  if (replace) history.replaceState(null, '', url)
  else history.pushState(null, '', url)
}

export function App() {
  const [studio] = useState(() => new Studio())
  const desk = useSyncExternalStore(studio.subscribe, studio.snapshot)
  const [en, setEn] = useState(false)
  const [about, setAbout] = useState(false)
  const [menu, setMenu] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [notice, setNotice] = useState('')
  const noticeTimer = useRef(0)
  const language = useRef(en)
  const time = useClock()
  const { clock } = time
  const air = study(clock.minutes)
  const type = lettering(air.paper)
  const day = type.day
  const label = formatted(clock.minutes)
  const local = clock.mode === 'live'
  const touring = clock.mode === 'tour'
  const say = (zh: string, english: string) => (en ? english : zh)

  function notify(zh: string, english = zh) {
    window.clearTimeout(noticeTimer.current)
    setNotice(language.current ? english : zh)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2800)
  }

  useLayoutEffect(() => {
    const unmount = studio.mount(clock, notify)
    return () => {
      unmount()
      window.clearTimeout(noticeTimer.current)
    }
  }, [studio])

  useLayoutEffect(() => {
    language.current = en
    document.documentElement.lang = en ? 'en' : 'zh-CN'
    document.title = en ? 'ALUNE · Mountains from a Line and Two Steps' : 'ALUNE · 一线成山与两步'
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        'content',
        say(
          'ALUNE 私人美术馆。画下一条线，看它在一百次临摹中长成山。读《两步》《第一百零一次》与《地图之外》。',
          'ALUNE. Follow a line through a hundred copies. Read Two Steps, The Hundred and First Copy, and Beyond the Map.',
        ),
      )
  }, [en])

  useLayoutEffect(() => {
    const b = document.body
    b.classList.toggle('day', day)
    b.classList.toggle('tour', touring)
    b.style.colorScheme = day ? 'light' : 'dark'
    const paper = 'rgb(' + air.paper.join(' ') + ')'
    const header = lettering(color(air.zenith, air.horizon, 0.1))
    b.style.setProperty('--ink', type.ink)
    b.style.setProperty('--soft', type.soft)
    b.style.setProperty('--light', type.light)
    b.style.setProperty('--sky-ink', header.ink)
    b.style.setProperty('--sky-light', header.light)
    b.style.setProperty('--paper', paper)
    b.style.setProperty('--zenith', 'rgb(' + air.zenith.join(' ') + ')')
    b.style.setProperty('--horizon', 'rgb(' + air.horizon.join(' ') + ')')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paper)
    studio.relight(clock)
  }, [clock, studio])

  useEffect(() => {
    if (!menu) return
    const narrow = matchMedia('(max-width: 700px)')
    const closeOnWideScreen = () => {
      if (!narrow.matches) setMenu(false)
    }
    closeOnWideScreen()
    narrow.addEventListener('change', closeOnWideScreen)
    return () => narrow.removeEventListener('change', closeOnWideScreen)
  }, [menu])

  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape' || panel) return
      if (menu) {
        setMenu(false)
        document.getElementById('menu')?.focus()
      } else if (about) setAbout(false)
      else if (desk.raw) studio.raw(false)
      else {
        studio.disarm()
        if (touring) time.stop()
      }
      setNotice('')
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  })

  // 清除针对本机记录，调节和下载针对当前画作。目标改变后旧面板不能继续操作。
  useLayoutEffect(() => {
    setPanel((current) => (current === 'forget' ? null : current))
  }, [desk.saved])
  useLayoutEffect(() => {
    setPanel((current) => (current === 'tune' || current === 'save' ? null : current))
  }, [desk.stroke])

  const closeUi = () => {
    setMenu(false)
    setPanel(null)
    setNotice('')
  }
  function open(next: Panel | null) {
    if (next) {
      studio.disarm()
      time.stop()
      setMenu(false)
      setNotice('')
    }
    setPanel(next)
  }
  function visit(id: string, keyboard = false) {
    closeUi()
    setAbout(false)
    chapter(id)
    // 等原生弹窗归还焦点后再进入画桌，键盘操作直接定位到可用控件。
    requestAnimationFrame(() => {
      const focusDesk = id === 'work' && keyboard
      studio.visit(id, focusDesk)
      if (focusDesk) {
        const control = document.querySelector<HTMLElement>('#studio.ready #paper, #center button')
        control?.focus({ preventScroll: true })
      }
    })
  }
  function atDesk(fn: () => void) {
    closeUi()
    setAbout(false)
    time.stop()
    chapter('work')
    requestAnimationFrame(fn)
  }
  function action(id: Parameters<PanelProps['action']>[0]) {
    switch (id) {
      case 'raw':
        return atDesk(() => studio.raw(!desk.raw))
      case 'replay':
        return atDesk(() => studio.replay())
      case 'recover':
        return atDesk(() => studio.recover())
      case 'wind':
        return visit('wind')
      case 'forget':
        closeUi()
        studio.forget(desk.saved)
        return
    }
  }
  async function download(vertical: boolean) {
    closeUi()
    try {
      await studio.download(vertical)
      notify('画作已生成', 'Your image is ready')
    } catch {
      notify('未能生成画作，请重试', 'Could not export the painting. Try again.')
    }
  }

  const timeLabel =
    (local
      ? say('本地时间', 'Local time')
      : touring
        ? say('看一昼夜', 'Day preview')
        : say('停留时刻', 'Selected time')) +
    ' · ' +
    label

  return (
    <>
      <Artwork
        en={en}
        hidden={about || menu}
        studio={studio}
        desk={desk}
        work={(keyboard) => visit('work', keyboard)}
        save={() => open('save')}
        clearNotice={() => setNotice('')}
      />
      <header>
        <button
          id="brand"
          title={say('回到月下，保留画作', 'Back to the moon')}
          onClick={() => visit('home')}
        >
          ALUNE
        </button>
        <button
          id="menu"
          aria-expanded={menu}
          aria-controls="navigation"
          aria-label={menu ? say('关闭导航', 'Close menu') : say('打开导航', 'Open menu')}
          onClick={() => {
            studio.disarm()
            setMenu(!menu)
          }}
        >
          <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true">
            <path d={menu ? 'M5 2l14 14M19 2 5 16' : 'M2 5h20M2 13h20'} />
          </svg>
        </button>
        <nav id="navigation" aria-label={say('浏览', 'Navigation')} data-open={menu}>
          <button id="works" onClick={(event) => visit('work', event.detail === 0)}>
            {say('作品', 'Works')}
          </button>
          <button id="essays" onClick={() => visit('directory')}>
            {say('思考', 'Thoughts')}
          </button>
          <button
            id="about"
            aria-controls="colophon"
            aria-expanded={about}
            onClick={() => {
              closeUi()
              studio.disarm()
              setAbout(!about)
            }}
          >
            {say('关于', 'About')}
          </button>
          <button
            id="lang"
            aria-label={say('English', '简体中文')}
            onClick={() => {
              const restore = bookmark()
              closeUi()
              setEn(!en)
              requestAnimationFrame(restore)
            }}
          >
            {say('EN', '中')}
          </button>
        </nav>
      </header>
      {menu && (
        <button
          id="menuShade"
          tabIndex={-1}
          aria-label={say('关闭', 'Close')}
          onClick={() => setMenu(false)}
        />
      )}
      <footer>
        <button
          id="time"
          title={timeLabel}
          data-mode={clock.mode}
          aria-label={timeLabel + say('，调整天色', ', change light')}
          onClick={() => open('clock')}
        >
          <i
            style={
              touring
                ? {
                    background:
                      'conic-gradient(currentColor ' +
                      ((clock.frame ?? 0) + 1) / tourMinutes.length +
                      'turn, transparent 0)',
                  }
                : undefined
            }
          />
          <span>{label}</span>
        </button>
        <button
          id="tools"
          aria-label={say('画作与设置', 'Art and settings')}
          title={say('画作与设置', 'Art and settings')}
          onClick={() => open('tools')}
        >
          <svg viewBox="0 0 44 34" aria-hidden="true">
            <path d="M3 13v8" />
            <path d="M12.5 8v18" />
            <path d="M22 3v28" />
            <path d="M31.5 9v16" />
            <path d="M41 13v8" />
          </svg>
        </button>
      </footer>
      <div id="overhang" aria-hidden="true" />
      <Reading
        en={en}
        visit={(id, from) => {
          // 自然滚到目录的访客也应能从文章后退到目录。
          chapter(from, true)
          visit(id)
        }}
        morning={air.morning}
        sunset={air.sunset}
        hiddenBehindAbout={about || menu}
      />
      <Colophon en={en} open={about} />
      <div id="notice" role="status" hidden={!notice}>
        {notice}
      </div>
      <Panels
        panel={panel}
        open={open}
        en={en}
        day={day}
        hasSaved={!!desk.saved}
        canRecover={!desk.mine && !!(desk.sessionStroke || desk.saved)}
        raw={desk.raw}
        stroke={desk.stroke}
        detail={desk.detail}
        speed={desk.speed}
        clock={clock}
        selectTime={time.choose}
        follow={() => {
          closeUi()
          time.follow()
        }}
        tour={() => {
          closeUi()
          requestAnimationFrame(() => {
            if (!about) studio.prepareTour()
            time.tour()
          })
        }}
        useSample={(id) => atDesk(() => studio.sample(id))}
        tune={(detail, speed) => {
          if (desk.stroke && detail !== desk.detail) atDesk(() => studio.tune(detail, speed, desk.stroke))
          else {
            closeUi()
            studio.tune(detail, speed, desk.stroke)
          }
        }}
        action={action}
        exportArt={studio.exportArt}
        download={download}
        notify={notify}
      />
    </>
  )
}
