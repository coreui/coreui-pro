/*!
 * Text in the header and the footer of a card stays readable under every theme. Only the
 * stylesheet decides the colors, so only a real browser with it can tell.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

const THEMES = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'inverse']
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
  }
})
