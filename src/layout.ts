// Heights are fractions of the live viewport. No scroll capture or snapping.
export const deskPosition = 1.12
export const clamp = (v: number) => Math.min(1, Math.max(0, v))
function ease(t: number) {
  const k = clamp(t)
  return k * k * (3 - 2 * k)
}

export function passage(y: number) {
  const approach = clamp(y / 0.94)
  const leaving = Math.min(1.06, Math.max(0, y - 1.3))
  return {
    approach,
    leaving,
    lift: (1 - approach) * 0.75 - leaving,
    moon: 1 - ease((approach - 0.28) / 0.7),
    atmosphere: 1 - ease(approach / 0.85),
    title: ease((approach - 0.59) / 0.35) * (1 - ease(leaving / 0.148)),
    actions: ease((approach - 0.69) / 0.25) * (1 - ease(leaving / 0.135)),
    cue: 1 - ease(approach / 0.32),
    demo: ease((leaving - 0.01) / 0.226),
    ink: ease((approach - 0.37) / 0.57),
    paper: ease(leaving / 0.88),
    shade: 0.9 * ease(leaving / 0.22) * (1 - ease((leaving - 0.69) / 0.28)),
    overhang: ease((leaving - 0.68) / 0.3),
    prose: ease((leaving - 0.67) / 0.295),
    atDesk: approach > 0.85 && leaving < 0.07,
  }
}

export function element<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.getElementById(id)
  if (!node) throw Error('Missing gallery element ' + id)
  return node as T
}

function show(node: HTMLElement, alpha: number) {
  node.style.opacity = String(alpha)
  node.inert = alpha < 0.18
  node.style.visibility = alpha < 0.005 ? 'hidden' : 'visible'
}

// 优先定位到屏幕中央的段落，留白处按整章的相对进度恢复。
function readingLayout() {
  const y = scrollY
  const nodes = [
    ...document.querySelectorAll<HTMLElement>('.leaf p'),
    ...document.querySelectorAll<HTMLElement>('.leaf'),
  ]
  const anchors = nodes.map((node) => {
    const { top, height } = node.getBoundingClientRect()
    return { node, start: y + top, height }
  })
  return { anchors, lang: document.documentElement.lang }
}

export function bookmark(layout = readingLayout(), y = scrollY, height = innerHeight) {
  const center = y + height / 2
  const anchor = layout.anchors.find((a) => a.start <= center && a.start + a.height > center)
  const progress = anchor ? (center - anchor.start) / anchor.height : y / height
  return () => {
    const bounds = anchor?.node.getBoundingClientRect()
    const top = bounds
      ? scrollY + bounds.top + progress * bounds.height - innerHeight / 2
      : progress * innerHeight
    window.scrollTo({ top, behavior: 'instant' })
  }
}

export class Layout {
  readonly sky = element<HTMLCanvasElement>('sky')
  readonly moon = element<HTMLCanvasElement>('moon')
  readonly back = element<HTMLCanvasElement>('back')
  readonly ink = element<HTMLCanvasElement>('ink')
  readonly studio = element('studio')
  readonly paper = element('paper')
  readonly veil = element('veil')
  readonly atmosphere = element('atmosphere')
  readonly center = element('center')
  readonly title = element('title')
  readonly overhang = element('overhang')
  readonly cue = element('scrollCue')
  readonly rest = element('rest')
  readonly reduced = matchMedia('(prefers-reduced-motion: reduce)')
  width = 0
  height = 0
  position = passage(0)
  private reading?: ReturnType<typeof readingLayout>
  private lastY = 0

  measure() {
    const old = this.height
    const next = this.studio.clientHeight
    const width = this.studio.clientWidth
    if (!next || !width) return false
    const changed = next !== old || width !== this.width
    const restore = changed && this.reading ? bookmark(this.reading, this.lastY, old) : null
    this.height = next
    this.width = width
    document.documentElement.style.setProperty('--vh', next + 'px')
    this.reading = undefined
    restore?.()
    return true
  }

  go(id: string, instant = false) {
    const destination = id === 'home' || id === 'work' ? null : document.getElementById(id)
    let top = id === 'work' ? deskPosition * this.height : 0
    if (destination) {
      top = destination.getBoundingClientRect().top + scrollY
      destination.focus({ preventScroll: true })
    }
    window.scrollTo({ top, behavior: instant || this.reduced.matches ? 'instant' : 'smooth' })
  }

  update(empty: boolean, drawing: boolean) {
    // 旋转时浏览器会先重排并截短滚动距离。保留旧版式，正常滚动只更新位置。
    if (this.width === innerWidth && this.height === innerHeight) {
      this.lastY = scrollY
      if (this.reading?.lang !== document.documentElement.lang) this.reading = readingLayout()
    }
    const p = (this.position = passage(scrollY / this.height))
    const lift = 'translate3d(0,' + p.lift * 100 + '%,0)'
    this.back.style.transform = lift
    this.ink.style.transform = drawing ? 'none' : lift
    this.ink.style.opacity = String(drawing ? 1 : empty ? p.demo : p.ink)
    this.sky.style.transform = 'translateY(' + -0.32 * p.approach * this.height + 'px)'
    this.atmosphere.style.opacity = String(p.atmosphere)
    this.moon.style.opacity = String(p.moon)
    this.moon.style.transform = 'translate(-50%,-50%) translateY(' + -0.64 * p.approach * this.height + 'px)'
    this.veil.style.opacity = String(p.paper)
    this.overhang.style.opacity = String(p.overhang)
    this.studio.style.setProperty('--shade', String(p.shade))
    this.studio.classList.toggle('under-sky', p.leaving < 0.16)
    this.title.style.opacity = String(p.title)
    const raise = 'translateY(' + -p.leaving * this.height + 'px)'
    this.title.style.transform = 'translateY(-50%) ' + raise
    this.center.style.transform = 'translate(-50%,50%) ' + raise
    show(this.center, p.actions)
    show(this.cue, p.cue)
    this.rest.style.opacity = String(this.reduced.matches ? 1 : p.prose)
    document.body.classList.toggle('reading', p.prose > 0.5)
    const ready = empty && p.atDesk
    this.studio.classList.toggle('ready', ready || drawing)
    this.paper.tabIndex = ready ? 0 : -1
    return p
  }
}
