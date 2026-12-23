import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const siteRoot = resolve(scriptDirectory, '..')
const args = process.argv.slice(2)
const sourceIndex = args.indexOf('--source')
const sourcePath =
  sourceIndex >= 0
    ? resolve(process.cwd(), args[sourceIndex + 1] ?? '')
    : resolve(siteRoot, '..', '.infos', 'context/editor/feature-completeness.md')
const outputPath = resolve(siteRoot, 'src/data/feature-completeness.json')
const translationsPath = resolve(scriptDirectory, 'feature-completeness.en.json')

const source = await readFile(sourcePath, 'utf8')
const translations = JSON.parse(await readFile(translationsPath, 'utf8'))
const rows = []
const ids = new Set()

let section = undefined

for (const [lineIndex, line] of source.split('\n').entries()) {
  const heading = /^## (\d+)\. (.*)$/.exec(line)

  if (heading !== null) {
    section = heading[1]
    continue
  }

  const cells = /^\|\s*(\d+)\s*\| (.*?) \| (.*?) \| (.*?) \| (.*?) \|$/.exec(line)

  if (cells === null) {
    continue
  }

  if (section === undefined) {
    throw new Error(`row ${cells[1]} is outside a section (line ${lineIndex + 1})`)
  }

  const id = Number(cells[1])

  if (ids.has(id)) {
    throw new Error(`duplicate row id ${id}`)
  }

  ids.add(id)

  const statusMatch = /^(Kész|Auto|Részben|Nincs)(?:\s*\(([^)]*)\))?$/.exec(cells[5].trim())

  if (statusMatch === null) {
    throw new Error(`row ${id} has an unknown status: ${cells[5]}`)
  }

  const area = translations.areas[section]
  const mode = translations.modes[cells[4].trim()]
  const status = translations.statuses[statusMatch[1]]
  const feature = translations.features[String(id)]

  if (area === undefined) {
    throw new Error(`section ${section} has no English area name`)
  }

  if (mode === undefined) {
    throw new Error(`row ${id} has no English mode: ${cells[4]}`)
  }

  if (status === undefined) {
    throw new Error(`row ${id} has no English status: ${statusMatch[1]}`)
  }

  if (feature === undefined) {
    throw new Error(`row ${id} has no English feature text`)
  }

  const statusExtra = statusMatch[2]?.trim()
  let ticket = ''
  let note = ''

  if (statusExtra !== undefined && statusExtra !== '') {
    const [first, ...rest] = statusExtra.split(',').map((part) => part.trim())

    if (/^\d+(?:\/\d+)*$/.test(first)) {
      ticket = first
      note = rest.join(', ')
    } else {
      note = statusExtra
    }
  }

  if (note !== '') {
    note = translations.notes[note] ?? note
  }

  rows.push({
    id,
    area,
    feature,
    data: translations.data[cells[3].trim()] ?? cells[3].trim(),
    mode,
    status,
    ticket,
    note,
  })
}

const translationIds = Object.keys(translations.features).map(Number)
const missingIds = [...ids].filter((id) => !translationIds.includes(id))
const extraIds = translationIds.filter((id) => !ids.has(id))

if (missingIds.length > 0) {
  throw new Error(`missing English feature text for rows: ${missingIds.join(', ')}`)
}

if (extraIds.length > 0) {
  console.warn(`ignoring English feature text for missing rows: ${extraIds.join(', ')}`)
}

const totalRow =
  /\|\s*\*\*összesen\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|/.exec(
    source,
  )
const counts = new Map()

for (const row of rows) {
  counts.set(row.status, (counts.get(row.status) ?? 0) + 1)
}

if (totalRow === null) {
  throw new Error('the summary total row is missing from the source document')
}

const expected = Number(totalRow[1])
const expectedCounts = {
  Done: Number(totalRow[2]),
  Auto: Number(totalRow[3]),
  Partial: Number(totalRow[4]),
  Missing: Number(totalRow[5]),
}

if (rows.length !== expected) {
  throw new Error(`the source has ${rows.length} rows but its summary says ${expected}`)
}

for (const [status, count] of Object.entries(expectedCounts)) {
  if ((counts.get(status) ?? 0) !== count) {
    throw new Error(`the source has ${counts.get(status) ?? 0} ${status} rows but its summary says ${count}`)
  }
}

const updated = /Frissítve:\s*(\d{4}-\d{2}-\d{2})/.exec(source)?.[1]

if (updated === undefined) {
  throw new Error('the source document has no Frissítve date')
}

const document = {
  source: 'context/editor/feature-completeness.md',
  updated,
  rows,
}

await mkdir(dirname(outputPath), { recursive: true })
await writeFile(outputPath, `${JSON.stringify(document, null, 2)}\n`)

console.log(
  `feature completeness: ${rows.length} rows (${[...counts.entries()].map(([status, count]) => `${status} ${count}`).join(', ')})`,
)
console.log(`wrote ${relative(siteRoot, outputPath)}`)
