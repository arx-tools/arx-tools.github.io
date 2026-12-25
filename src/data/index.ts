import { z } from 'zod'
import _featureCompleteness from './feature-completeness.json'
import _maps from './maps.json'
import _mods from './mods.json'
import _tools from './tools.json'
import _wikiScripting from './wiki-scripting.json'

// The content of the site is data, not code: adding a map, a mod or a tool is a JSON edit.
// Every file is validated here at build time, so a typo (a missing field, a mistyped
// category, a link which is not a URL) fails the build instead of silently dropping an
// item from a page.

export const modTypeSchema = z.enum(['vanilla fix', 'challenge', 'meme', 'other'])
export type ModType = z.infer<typeof modTypeSchema>

export const modSchema = z.object({
  link: z.url(),
  title: z.string().min(1),
  description: z.string().min(1),
  /**
   * whether the mod is supported in Arx Libertatis versions prior to 1.3, defaults to "full"
   */
  beforeAL13Support: z.enum(['no', 'partial', 'full']).optional(),
  isPOC: z.boolean(),
})
export type ModData = z.infer<typeof modSchema>

export const modsByTypeSchema = z.record(modTypeSchema, z.array(modSchema))
export type ModsByType = z.infer<typeof modsByTypeSchema>

export const mapSchema = z.object({
  /**
   * the GitHub user or organization which owns the map repository
   */
  author: z.string().min(1),

  /**
   * the name of the map repository, the release zip and the preview image are derived from it
   */
  project: z.string().min(1),

  /**
   * the released version without the "v" prefix, for example "2.1.4"
   */
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'the version has to be a released version like "2.1.4"'),

  mapName: z.string().min(1),
  isPOC: z.boolean(),
})
export type MapData = z.infer<typeof mapSchema>

export const toolSchema = z.object({
  name: z.string().min(1),
  url: z.url(),
  description: z.string().min(1),
})
export type ToolData = z.infer<typeof toolSchema>

export const featureCompletenessStatusSchema = z.enum(['Done', 'Auto', 'Partial', 'Missing'])
export type FeatureCompletenessStatus = z.infer<typeof featureCompletenessStatusSchema>

export const featureCompletenessModeSchema = z.enum(['Auto', 'Manual', 'Generator', 'Bake'])
export type FeatureCompletenessMode = z.infer<typeof featureCompletenessModeSchema>

export const featureCompletenessRowSchema = z.object({
  id: z.number().int().positive(),
  area: z.string().min(1),
  feature: z.string().min(1),
  data: z.string().min(1),
  mode: featureCompletenessModeSchema,
  status: featureCompletenessStatusSchema,
  ticket: z.string(),
  note: z.string(),
})
export type FeatureCompletenessRow = z.infer<typeof featureCompletenessRowSchema>

export const featureCompletenessDocumentSchema = z.object({
  source: z.string().min(1),
  updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rows: z
    .array(featureCompletenessRowSchema)
    .min(1)
    .refine((rows) => {
      return new Set(rows.map((row) => row.id)).size === rows.length
    }, 'the feature completeness rows have duplicate ids'),
})
export type FeatureCompletenessDocument = z.infer<typeof featureCompletenessDocumentSchema>

const wikiSourceSchema = z.object({
  wiki: z.url(),
  snapshot: z.string().regex(/^\d{14}$/),
  snapshotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  license: z.string().min(1),
  licenseUrl: z.url(),
})
export type WikiSource = z.infer<typeof wikiSourceSchema>

const wikiPageCommonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  path: z.string().regex(/^\/wiki\//),
  summary: z.string(),
  categories: z.array(z.string()),
  sourceUrl: z.url(),
  archiveUrl: z.url(),
  captureTimestamp: z.string().regex(/^\d{14}$/),
  slug: z.string().min(1).optional(),
})

const wikiEntryPageSchema = wikiPageCommonSchema.extend({
  kind: z.enum(['command', 'event', 'variable']),
  slug: z.string().min(1),
  content: z.string().min(1),
  images: z.array(z.string()),
  context: z.string().optional(),
  usage: z.string().optional(),
})
export type WikiEntryPage = z.infer<typeof wikiEntryPageSchema>

const wikiOverviewPageSchema = wikiPageCommonSchema.extend({
  kind: z.literal('overview'),
  content: z.string().min(1),
  images: z.array(z.string()),
  context: z.string().optional(),
  usage: z.string().optional(),
})
export type WikiOverviewPage = z.infer<typeof wikiOverviewPageSchema>

const wikiCategoryPageSchema = wikiPageCommonSchema.extend({
  kind: z.literal('category'),
  slug: z.string().min(1),
  description: z.string().min(1),
  members: z.array(z.string()),
  subcategories: z.array(z.string()),
})
export type WikiCategoryPage = z.infer<typeof wikiCategoryPageSchema>

const wikiPageSchema = z.union([wikiEntryPageSchema, wikiOverviewPageSchema, wikiCategoryPageSchema])
export type WikiPage = z.infer<typeof wikiPageSchema>
export type WikiArticlePage = WikiEntryPage | WikiOverviewPage

const wikiScriptingDocumentSchema = z
  .object({
    source: wikiSourceSchema,
    pageCount: z.number().int().positive(),
    pages: z.array(wikiPageSchema),
  })
  .refine((document) => {
    return new Set(document.pages.map((page) => page.id)).size === document.pages.length
  }, 'the wiki pages have duplicate ids')
  .refine((document) => {
    return new Set(document.pages.map((page) => page.path)).size === document.pages.length
  }, 'the wiki pages have duplicate paths')
  .refine((document) => {
    return document.pages.length === document.pageCount
  }, 'the wiki page count does not match the page list')
  .refine((document) => {
    const ids = new Set(document.pages.map((page) => page.id))

    return document.pages.every((page) => {
      return page.kind !== 'category' || [...page.members, ...page.subcategories].every((member) => ids.has(member))
    })
  }, 'a wiki category references a page which is not in the archive')
export type WikiScriptingDocument = z.infer<typeof wikiScriptingDocumentSchema>

export const modsByType = modsByTypeSchema.parse(_mods)
export const maps = z.array(mapSchema).parse(_maps)
export const tools = z.array(toolSchema).parse(_tools)
export const featureCompleteness = featureCompletenessDocumentSchema.parse(_featureCompleteness)
export const wikiScripting = wikiScriptingDocumentSchema.parse(_wikiScripting)
