/** Makes text comparable: no case, no accents, and every spelling of the Uzbek apostrophe treated alike. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['’‘ʻʼ`´]/g, '')
    .toLowerCase()
}

const articleLink = /\]\(\/article\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\)/g

/** Ids of the articles that this Markdown links to, each once. */
export function linkedArticleIds(markdown: string): string[] {
  return [...new Set(Array.from(markdown.matchAll(articleLink), (m) => m[1]!))]
}

/** Brackets in a title would end the link text early. */
export const articleLinkMarkdown = (title: string, id: string) =>
  `[${title.replace(/[[\]\\]/g, '\\$&')}](/article/${id})`

/** Markdown without the marks, for search and for excerpts. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/!?\[((?:\\.|[^\]\\])*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`~\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
