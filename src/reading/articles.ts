import stepsZh from './articles/two-steps.zh.md?raw'
import stepsEn from './articles/two-steps.en.md?raw'
import thoughtZh from './articles/thought.zh.md?raw'
import thoughtEn from './articles/thought.en.md?raw'
import mapZh from './articles/map.zh.md?raw'
import mapEn from './articles/map.en.md?raw'

// Only a heading, optional quoted index excerpt, paragraphs and hard line breaks.
// Keep the text as strings so React escapes it and CSS can reflow it on phones.
function readArticle(id: string, source: string) {
  const [heading, ...blocks] = source
    .trim()
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
  const quoted = blocks[0]?.startsWith('> ')
  const paragraphs = blocks.slice(quoted ? 1 : 0).map((block) => block.replace(/\\\n/g, '\n'))
  if (!heading.startsWith('# ') || !paragraphs.length) {
    throw new Error('Invalid article ' + id)
  }
  return {
    id,
    title: heading.slice(2),
    excerpt: quoted ? blocks[0].slice(2) : paragraphs[0],
    paragraphs,
  }
}

export const articles = {
  zh: {
    steps: readArticle('two-steps', stepsZh),
    thought: readArticle('thought', thoughtZh),
    map: readArticle('map', mapZh),
  },
  en: {
    steps: readArticle('two-steps', stepsEn),
    thought: readArticle('thought', thoughtEn),
    map: readArticle('map', mapEn),
  },
}
