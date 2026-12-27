/*!
 * Text, links and tabs in the header and the footer of a card stay readable under every theme. Only the
 * stylesheet decides the colors, so only a real browser with it can tell.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

import { userEvent } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

const THEMES = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'inverse']
const LINKS = '<a href="#" data-part>a</a><ul class="nav nav-tabs card-header-tabs"><li class="nav-item"><a class="nav-link active" href="#" data-part>b</a></li><li class="nav-item"><a class="nav-link" href="#" data-part>c</a></li></ul>'
const CARDS = ['card', 'card card-subtle', 'card card-translucent']

let host

const mount = (html, scheme) => {
  host = document.createElement('div')
  host.setAttribute('data-coreui-theme', scheme)
  host.style.backgroundColor = 'var(--cui-bg-body)'
  host.innerHTML = `<style>*, *::before { transition: none !important; }</style>${html}`
  document.body.append(host)
  return [...host.querySelectorAll('[data-part]')]
}

const canvas = document.createElement('canvas')
canvas.width = 1
canvas.height = 1
const context = canvas.getContext('2d', { willReadFrequently: true })

const paint = color => {
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
}

const luminance = rgb => {
  const [r, g, b] = rgb.map(channel => {
    const value = channel / 255
    return value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return (0.2126 * r) + (0.7152 * g) + (0.0722 * b)
}

const contrast = element => {
  const chain = []
  for (let node = element; node; node = node.parentElement) {
    chain.unshift(getComputedStyle(node).backgroundColor)
  }

  paint('#fff')
  const behind = chain.map(color => paint(color)).at(-1)
  const [light, dark] = [luminance(paint(getComputedStyle(element).color)), luminance(behind)].toSorted((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

afterEach(() => host?.remove())

describe('card cap contrast', () => {
  for (const scheme of ['light', 'dark']) {
    for (const card of CARDS) {
      it(`should keep the text in the caps of a .${card.split(' ').at(-1)} readable under every theme in ${scheme} mode`, () => {
        for (const theme of ['', ...THEMES.map(name => `theme-${name}`)]) {
          for (const part of mount(`<div class="${card} ${theme}"><div class="card-header" data-part>a</div><div class="card-body">b</div><div class="card-footer" data-part>c</div></div>`, scheme)) {
            expect(contrast(part)).withContext(`${theme} ${part.className}`).toBeGreaterThanOrEqual(4.5)
          }

          host.remove()
        }
      })
    }

    it(`should keep links and tabs in the solid caps of a card readable under every theme in ${scheme} mode`, async () => {
      for (const theme of THEMES) {
        for (const part of mount(`<div class="card theme-${theme}"><div class="card-header">${LINKS}</div><div class="card-footer"><a href="#" data-part>d</a></div></div>`, scheme)) {
          expect(contrast(part)).withContext(`${theme} ${part.textContent}`).toBeGreaterThanOrEqual(4.5)
          await userEvent.hover(part) // eslint-disable-line no-await-in-loop
          expect(contrast(part)).withContext(`${theme} ${part.textContent} hover`).toBeGreaterThanOrEqual(4.5)
        }

        host.remove()
      }
    })
  }

  it('should keep a link readable when the theme is on a single section', () => {
    const [link] = mount('<div class="card"><div class="card-body">a</div><div class="card-footer theme-danger"><a href="#" data-part>b</a></div></div>', 'light')

    expect(contrast(link)).toBeGreaterThanOrEqual(4.5)
  })

  for (const card of CARDS.slice(1)) {
    it(`should keep the theme color of links and tabs in the caps of a .${card.split(' ').at(-1)}`, () => {
      const [link, , tab, footer, plain] = mount(`<div class="${card} theme-danger"><div class="card-header">${LINKS}</div><div class="card-footer"><a href="#" data-part>d</a></div><a href="#" data-part>e</a></div>`, 'light')

      for (const part of [link, tab, footer]) {
        expect(getComputedStyle(part).color).toBe(getComputedStyle(plain).color)
      }
    })
  }

  it('should keep the link and tab colors in a card without a theme', async () => {
    const [link, , tab, plain, idle] = mount(`<div class="card"><div class="card-header">${LINKS}</div></div><a href="#" data-part>a</a><ul class="nav"><li><a class="nav-link" href="#" data-part>b</a></li></ul>`, 'light')

    expect(getComputedStyle(link).color).toBe(getComputedStyle(plain).color)
    expect(getComputedStyle(tab).color).toBe(getComputedStyle(idle).color)

    await userEvent.hover(plain)
    const hovered = getComputedStyle(plain).color
    await userEvent.hover(link)

    expect(getComputedStyle(link).color).toBe(hovered)
    expect(hovered).not.toBe(getComputedStyle(plain).color)
  })

  it('should keep the text color of a link with a heading class in a card without a theme', () => {
    const [cap, link] = mount('<div class="card"><div class="card-header" data-part><a class="h5" href="#" data-part>a</a></div></div>', 'light')

    expect(getComputedStyle(link).color).toBe(getComputedStyle(cap).color)
  })

  it('should keep the colors of a button and a badge that are links', () => {
    const parts = '<a href="#" class="btn-solid theme-danger" data-part>a</a><a href="#" class="badge theme-danger" data-part>b</a>'
    const [button, badge, plainButton, plainBadge] = mount(`<div class="card theme-primary"><div class="card-header">${parts}</div></div>${parts}`, 'light')

    expect(getComputedStyle(button).color).toBe(getComputedStyle(plainButton).color)
    expect(getComputedStyle(badge).color).toBe(getComputedStyle(plainBadge).color)
  })
})
