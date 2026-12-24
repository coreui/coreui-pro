#!/usr/bin/env node

/*!
 * Script to keep each component's config type at least as wide as its
 * `DefaultType`. `DefaultType` is what the runtime accepts, so an option whose
 * type leaves out one of its categories rejects at compile time a value the
 * component takes, and an option missing from the type rejects it entirely.
 * Reads the type a consumer sees, the second constructor parameter, so a
 * composite's forwarded options and the inherited constructors count.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadConfigTypes } from './component-config-types.mjs'
import { effectiveEntries, readMaps } from './component-options.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const { accepts, components: exported, optionType, typeToString } = loadConfigTypes(root)
const components = exported.filter(({ file }) => readMaps(file).DefaultType)

const FIXED_OPTIONS = { ChipInput: ['unique'] }
const problems = []

for (const { name, file } of components) {
  const relative = path.relative(root, file)
  const declared = effectiveEntries(readMaps(file).DefaultType, 'DefaultType', 'types')

  for (const [key, rule] of declared) {
    if (FIXED_OPTIONS[name]?.includes(key)) {
      continue
    }

    const type = optionType(name, key)

    if (!type) {
      problems.push(`${relative}: ${name} does not take the option ${key}`)
      continue
    }

    const missing = rule.replaceAll(/[()]/g, '').split('|').map(category => category.toLowerCase())
      .filter(category => !accepts(type, category))

    if (missing.length > 0) {
      problems.push(`${relative}: ${name} ${key} is ${typeToString(type)} but DefaultType allows ${rule} — no ${missing.join(', ')}`)
    }
  }
}

if (problems.length > 0) {
  console.error(`Found ${problems.length} option(s) typed narrower than their DefaultType:\n`)
  console.error(problems.map(problem => `  ${problem}`).join('\n'))
  process.exit(1)
}

console.log(`The config types of all ${components.length} components take what their DefaultType allows.`)
