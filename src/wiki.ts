import { wikiScripting, type WikiArticlePage, type WikiPage } from './data'

// The generated scripting wiki data and the small helpers the wiki pages share.
export const wikiSource = wikiScripting.source
export const wikiPages = wikiScripting.pages
export const wikiPageById = new Map<string, WikiPage>(wikiPages.map((page) => [page.id, page]))

export const scriptingSections = [
  { key: 'overview', label: 'Overview', path: '/wiki/scripting/' },
  { key: 'commands', label: 'Commands', path: '/wiki/scripting/commands/' },
  { key: 'events', label: 'Events', path: '/wiki/scripting/events/' },
  { key: 'variables', label: 'Variables', path: '/wiki/scripting/variables/' },
] as const

export function getWikiPage(id: string): WikiPage {
  const page = wikiPageById.get(id)

  if (page === undefined) {
    throw new Error(`unknown wiki page: ${id}`)
  }

  return page
}

export function getWikiArticle(id: string): WikiArticlePage {
  const page = getWikiPage(id)

  if (page.kind === 'category') {
    throw new Error(`wiki page is a category, not an article: ${id}`)
  }

  return page
}

/**
 * The display name of a category without the namespace prefix.
 *
 * @param id The category id, for example Category:Script_commands.
 * @returns The display name, for example Script commands.
 */
export function categoryLabel(id: string): string {
  const page = wikiPageById.get(id)

  return page !== undefined
    ? page.title.replace(/^Category:\s*/, '')
    : id.replace(/^Category:/, '').replaceAll('_', ' ')
}

/**
 * Shortens a text for a meta description.
 *
 * @param text The summary text.
 * @param maxLength The maximum length.
 * @returns The text, shortened with an ellipsis when needed.
 */
export function metaDescription(text: string, maxLength = 160): string {
  const value = text.replaceAll(/\s+/g, ' ').trim()

  if (value.length <= maxLength) {
    return value
  }

  return `${value.slice(0, maxLength - 1).trimEnd()}…`
}
