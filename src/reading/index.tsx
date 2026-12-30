import morningUrl from '../assets/water-am.webp'
import sunsetUrl from '../assets/water-pm.webp'
import nightUrl from '../assets/water-night.webp'
import { articles } from './articles'
import './reading.css'

type ReadingProps = {
  en: boolean
  morning: number
  sunset: number
  hiddenBehindAbout: boolean
}

type ColophonProps = {
  en: boolean
  open: boolean
}

export function Reading({ en, morning, sunset, hiddenBehindAbout }: ReadingProps) {
  const poem = en ? articles.en : articles.zh
  // 中英文按段落顺序配对，使用段序作键以保留书签指向的节点。
  const [opening, ...rest] = poem.paragraphs

  return (
    <main id="flow" inert={hiddenBehindAbout}>
      <div id="passage" aria-hidden="true" />
      <article id={poem.id} className="leaf" tabIndex={-1}>
        <div className="story">
          <p id="beginning">{opening}</p>
          <div id="rest">
            {rest.map((text, index) => (
              <p key={index}>{text}</p>
            ))}
          </div>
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
            {en ? (
              'When the wind falls still, the water remembers.'
            ) : (
              <>
                风停以后，
                <br />
                水面还记得它。
              </>
            )}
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
