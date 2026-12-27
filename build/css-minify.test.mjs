/*!
 * Tests for the CSS minifier: the license banner has to reach the minified file.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { after, describe, it } from 'node:test'

const script = fileURLToPath(new URL('css-minify.mjs', import.meta.url))
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'css-minify-'))
const dist = path.join(cwd, 'dist/css')

const BANNER = '/*!\n * Library v1.0.0\n * Licensed under MIT\n */'

const minify = css => {
  fs.mkdirSync(dist, { recursive: true })
  fs.writeFileSync(path.join(dist, 'library.css'), css)
  execFileSync(process.execPath, [script], { cwd })

  return fs.readFileSync(path.join(dist, 'library.min.css'), 'utf8')
}

describe('css minifier', () => {
  after(() => fs.rmSync(cwd, { recursive: true }))

  it('keeps the banner of a stylesheet that starts with @charset', () => {
    assert.ok(minify(`@charset "UTF-8";\n${BANNER}\n.a::before { content: "→"; }\n`).startsWith(BANNER))
  })

  it('keeps the banner of a stylesheet without @charset', () => {
    assert.ok(minify(`${BANNER}\n.a { color: red; }\n`).startsWith(BANNER))
  })

  it('keeps characters outside ASCII as they are', () => {
    assert.match(minify(`@charset "UTF-8";\n${BANNER}\n.a::before { content: "→"; }\n`), /content:"→"/)
  })
})
