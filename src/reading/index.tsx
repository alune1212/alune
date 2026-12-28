import type { MouseEvent } from 'react'
import morningUrl from '../assets/water-am.webp'
import sunsetUrl from '../assets/water-pm.webp'
import nightUrl from '../assets/water-night.webp'
import { articles } from './articles'
import './reading.css'

type ReadingProps = {
  en: boolean
  visit: (id: string, from: string) => void
  morning: number
  sunset: number
  hiddenBehindAbout: boolean
}

type ColophonProps = {
  en: boolean
  open: boolean
}

export function Reading({ en, visit, morning, sunset, hiddenBehindAbout }: ReadingProps) {
  const { steps, thought, map } = en ? articles.en : articles.zh
  // 中英文按段落顺序配对，使用段序作键以保留书签指向的节点。
  const [opening, ...rest] = steps.paragraphs

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const link = event.currentTarget
    visit(link.hash.slice(1), link.closest('#directory') ? 'directory' : steps.id)
  }

  return (
    <main id="flow" inert={hiddenBehindAbout}>
      <div id="passage" aria-hidden="true" />
      <article id={steps.id} className="leaf" aria-labelledby="signature" tabIndex={-1}>
        <div className="story">
          <p id="beginning">{opening}</p>
          <div id="rest">
            {rest.map((text, index) => (
              <p key={index}>{text}</p>
            ))}
            <h2 id="signature">{en ? steps.title : `《${steps.title}》`}</h2>
          </div>
        </div>
      </article>

      <aside id="echo" aria-label={en ? 'Further reading' : '延伸阅读'}>
        <a href={`#${thought.id}`} onClick={follow}>
          <span>
            {en
              ? 'If photography is an act of choice, can imitation be an act of creation?'
              : '如果摄影是一种选择，那么模仿是否也是一种创造？'}
          </span>
          <small>{en ? thought.title : `《${thought.title}》`}</small>
        </a>
      </aside>

      <section id="directory" className="leaf" aria-labelledby="indexTitle" tabIndex={-1}>
        <div className="shelf">
          <h2 id="indexTitle">{en ? 'Thoughts' : '思考'}</h2>
          <ul>
            {[steps, thought, map].map((article) => (
              <li key={article.id}>
                <a href={`#${article.id}`} onClick={follow} className="entry">
                  <span>{article.title}</span>
                  <small>{article.excerpt}</small>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <article id={thought.id} className="leaf" aria-label={thought.title} tabIndex={-1}>
        {thought.paragraphs.map((text, index) => (
          <p key={index}>{text}</p>
        ))}
      </article>

      <article id={map.id} className="leaf" aria-labelledby="mapTitle" tabIndex={-1}>
        <div className="essay">
          <h2 id="mapTitle">{map.title}</h2>
          {map.paragraphs.map((text, index) => (
            <p key={index}>{text}</p>
          ))}
        </div>
      </article>

      <section id="wind" className="leaf" aria-labelledby="windCaption" tabIndex={-1}>
        <figure className="tide">
          <div className="water">
            <img
              src={nightUrl}
              alt={en ? 'A thread of gold across rippling water' : '水面微微起伏，波纹间有一线金光'}
              loading="lazy"
              decoding="async"
              draggable={false}
            />
            <img
              src={morningUrl}
              style={{ opacity: morning }}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
            />
            <img
              src={sunsetUrl}
              style={{ opacity: sunset }}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          </div>
          <figcaption id="windCaption">
            {en ? 'When the wind falls still, the water remembers.' : '风停以后，水面还记得它。'}
          </figcaption>
        </figure>
      </section>
    </main>
  )
}

export function Colophon({ en, open }: ColophonProps) {
  return (
    <section id="colophon" hidden={!open} aria-labelledby="signName">
      <div>
        <h2 id="signName">ALUNE</h2>
        <p>
          {en ? (
            'I like looking at familiar things until they become strange again.'
          ) : (
            <>
              我喜欢观察一些习以为常的事物，
              <br />
              直到它们重新变得陌生。
            </>
          )}
        </p>
        <p>{en ? 'A few of those moments live here.' : '这里收藏了其中的一些瞬间。'}</p>
      </div>
    </section>
  )
}
