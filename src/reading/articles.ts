import poemZh from './articles/poem.zh.md?raw'
import poemEn from './articles/poem.en.md?raw'

// The poem has no title. Blank lines separate paragraphs and a trailing backslash keeps a line break.
// Keep the text as strings so React escapes it and CSS can reflow it on phones.
function readPoem(source: string) {
  const paragraphs = source
    .trim()
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.replace(/\\\n/g, '\n'))
  if (!paragraphs.length || paragraphs[0].startsWith('#')) throw new Error('Invalid poem')
  return { id: 'poem', paragraphs }
}

export const articles = {
  zh: readPoem(poemZh),
  en: readPoem(poemEn),
}
