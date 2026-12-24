#!/usr/bin/env node

/*!
 * Script to keep every public option documented.
 * Each component exported from `js/src/index.ts` whose `Default` carries keys
 * must list every one of them in the Options table of its docs page, so an
 * option added to the code without a row fails here instead of shipping
 * undocumented. The Type column must name the value categories the option's
 * config type takes, so the docs promise neither more nor less than the
 * component accepts.
 * Copyright 2026 The CoreUI Authors
 * Copyright 2026 creativeLabs Łukasz Holeczek
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CATEGORIES, loadConfigTypes } from './component-config-types.mjs'
import { effectiveKeys, readMaps } from './component-options.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const docsDir = path.join(root, 'docs/src/content/docs')

const pages = {
  navigation: { page: 'components/sidebar.mdx', heading: 'Navigation options' }
}

const pending = {}

const inherited = {
  chip: {
    keys: ['owned'],
    reason: 'set by the component that owns the chip, ChipSet, ChipInput, MultiSelect and ChipFilter; a page sets the behaviour on those'
  },
  'chip-input': {
    keys: ['unique'],
    reason: 'inherited from ChipSet; a chip input always refuses a value it holds'
  },
  dropdown: {
    keys: ['ariaBackLabel', 'backLabel', 'submenuDelay', 'submenuTrigger'],
    reason: 'inherited from Menu; the dropdown markup has no `.submenu > .menu-item` for them to act on, and a dropdown never stacks submenus, so it renders no back item'
  },
  'time-input': {
    keys: ['ariaDayLabel', 'ariaMonthLabel', 'ariaQuarterLabel', 'ariaWeekLabel', 'ariaYearLabel', 'dayPlaceholder', 'invalidDateMessage', 'monthNames', 'monthPlaceholder', 'quarterPlaceholder', 'referenceYear', 'type', 'weekPlaceholder', 'yearPlaceholder'],
    reason: 'inherited from DateInput for the date sections a time field does not render, and its type, which a time field fixes to time'
  }
}

const pageOf = file => pages[file] ?? {
  page: [`components/${file}.mdx`, `components/${file}s.mdx`, `forms/${file}.mdx`]
    .find(candidate => existsSync(path.join(docsDir, candidate))),
  heading: 'Options'
}

const literal = token => {
  if (/^`'[^`]*'`$/.test(token)) {
    return 'string'
  }

  if (/^(true|false|`true`|`false`)$/.test(token)) {
    return 'boolean'
  }

  if (/^`-?\d+(\.\d+)?`$/.test(token)) {
    return 'number'
  }

  return null
}

const optionRows = (page, heading) => {
  const lines = readFileSync(path.join(docsDir, page), 'utf8').split('\n')
  const start = lines.findIndex(line => new RegExp(`^#{2,4} ${heading}\\s*$`).test(line))

  if (start === -1) {
    return null
  }

  const rows = []
  let header = []
  let typed = false

  for (const [offset, line] of lines.slice(start + 1).entries()) {
    if (/^#{1,4} /.test(line)) {
      break
    }

    if (!line.includes('|')) {
      typed = false
      continue
    }

    const cells = line.replace(/^\s*\|/, '').split(/(?<!\\)\|/).map(cell => cell.trim())

    if (/^:?-+:?$/.test(cells[0])) {
      typed = header[1] === 'Type'
      continue
    }

    header = cells
    const names = [...cells[0].matchAll(/`([\w-]+)`/g)].map(([, name]) => name)

    if (names.length > 0) {
      rows.push({ names, type: typed ? cells[1] : null, line: start + offset + 2 })
    }
  }

  return rows
}

const configTypes = loadConfigTypes(root)
const exportName = new Map(configTypes.components.map(({ module, name }) => [module, name]))

const plugins = [...readFileSync(path.join(root, 'js/src/index.ts'), 'utf8').matchAll(/^export \{ default as \w+ \} from '\.\/([\w-]+)\.js'/gm)]
  .map(match => match[1])

const problems = []
let checked = 0

for (const file of plugins) {
  const { Default } = readMaps(path.join(root, 'js/src', `${file}.ts`))
  const keys = Default ? [...effectiveKeys(Default, 'Default')].toSorted() : []

  if (keys.length === 0) {
    continue
  }

  checked++

  const { page, heading } = pageOf(file)
  const rows = page ? optionRows(page, heading) : null

  if (!rows) {
    problems.push(`js/src/${file}.ts: no "${heading}" table found${page ? ` in ${page}` : ''}; map it in the pages table`)
    continue
  }

  const names = new Set(rows.flatMap(row => row.names))
  const waiting = new Set([...(pending[file]?.keys ?? []), ...(inherited[file]?.keys ?? [])])
  const missing = keys.filter(key => !names.has(key) && !waiting.has(key))
  const stale = [...waiting].filter(key => names.has(key) || !keys.includes(key))

  if (missing.length > 0) {
    problems.push(`${page}: ${heading} has no row for ${missing.join(', ')} (js/src/${file}.ts)`)
  }

  if (stale.length > 0) {
    problems.push(`build/check-docs-options.mjs: ${stale.join(', ')} listed for ${file} are documented or gone; remove them`)
  }

  for (const { names: [key], type: cell, line } of rows) {
    const type = cell !== null && keys.includes(key) ? configTypes.optionType(exportName.get(file), key) : null
    const taken = type ? configTypes.categoriesOf(type) : null

    if (!taken) {
      continue
    }

    if (!cell) {
      problems.push(`${page}:${line}: ${key} has no type; write the categories its config type takes: ${taken.join(', ')}`)
      continue
    }

    const tokens = cell.split(',').map(token => token.trim())
    const unknown = tokens.filter(token => !CATEGORIES.includes(token) && !literal(token))
    const written = new Set(tokens.map(token => literal(token) ?? token))

    if (unknown.length > 0) {
      problems.push(`${page}:${line}: ${key} has the type ${unknown.join(', ')}; write ${CATEGORIES.join(', ')}, true, false or a quoted literal in backticks, separated by commas`)
      continue
    }

    const undocumented = taken.filter(category => !written.has(category))
    const untaken = [...written].filter(category => !taken.includes(category))

    if (undocumented.length > 0 || untaken.length > 0) {
      problems.push(`${page}:${line}: ${key} is documented as ${cell}, but its config type ${configTypes.typeToString(type)} takes ${taken.join(', ')}`)
      continue
    }

    const values = tokens.flatMap(token => token.match(/^`'([^`]*)'`$/)?.slice(1) ?? []).toSorted()
    const allowed = configTypes.literalsOf(type)

    if (values.length > 0 && allowed && values.join(',') !== allowed.join(',')) {
      problems.push(`${page}:${line}: ${key} lists ${values.map(value => `'${value}'`).join(', ')}, but its config type takes ${allowed.map(value => `'${value}'`).join(', ')}`)
    }
  }
}

if (problems.length > 0) {
  console.error(`Found ${problems.length} problem(s) in ${checked} component(s):\n`)
  console.error(problems.map(problem => `  ${problem}`).join('\n'))
  process.exit(1)
}

const listed = map => Object.entries(map).map(([file, { keys, reason }]) => `${file} (${keys.length}: ${reason})`).join('; ')

const waitingNote = Object.keys(pending).length > 0 ? ` Waiting: ${listed(pending)}.` : ''

console.log(`Every option of ${checked} components has a row in its docs.${waitingNote} Left out on purpose: ${listed(inherited)}.`)
