/*!
 * A close button and a chip's remove button take the color they inherit and rest at a lower
 * opacity, so on a colored surface the glyph has to keep 3:1 against what is behind it. Only the
 * stylesheet decides the colors and the opacity, so only a real browser with it can tell.
 */

import { cdp, userEvent } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

const THEMES = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'inverse']

const CLOSE = '<button type="button" class="btn-close" id="part" aria-label="Close"></button>'
const REMOVE = '<button type="button" class="chip-remove" id="part" aria-label="Remove"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>'

const SURFACES = [
  ['a sidebar', theme => `<dialog class="sidebar theme-${theme}" open style="position: static"><div class="sidebar-header">${CLOSE}</div></dialog>`],
  ['a solid alert', theme => `<div class="alert alert-solid alert-dismissible theme-${theme}">Text${CLOSE}</div>`],
  ['an alert', theme => `<div class="alert alert-dismissible theme-${theme}">Text${CLOSE}</div>`],
  ['a toast header', theme => `<div class="toast show theme-${theme}"><div class="toast-header">Title${CLOSE}</div></div>`],
  ['a toast with background utilities', theme => `<div class="toast show bg-${theme} fg-contrast-${theme} border-0"><div class="d-flex"><div class="toast-body">Text</div>${CLOSE}</div></div>`],
  ['an active chip', theme => `<span class="chip active theme-${theme}">Chip${REMOVE}</span>`]
]

let host

const mount = (html, scheme) => {
  host = document.createElement('div')
  host.setAttribute('data-coreui-theme', scheme)
  host.innerHTML = html
  document.body.append(host)
  return host.querySelector('#part')
}

const canvas = document.createElement('canvas')
canvas.width = 1
canvas.height = 1
const context = canvas.getContext('2d', { willReadFrequently: true })

const paint = (color, alpha = 1) => {
  context.globalAlpha = alpha
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  context.globalAlpha = 1
  return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
}

const surface = element => {
  const chain = []
  for (let node = element.parentElement; node; node = node.parentElement) {
    chain.unshift(getComputedStyle(node).backgroundColor)
  }

  context.clearRect(0, 0, 1, 1)
  let rgb = paint('#fff')
  for (const color of chain) {
    rgb = paint(color)
  }

  return rgb
}

const luminance = rgb => {
  const [r, g, b] = rgb.map(channel => {
    const value = channel / 255
    return value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return (0.2126 * r) + (0.7152 * g) + (0.0722 * b)
}

const contrast = element => {
  const style = getComputedStyle(element)
  const glyph = element.classList.contains('btn-close') ? style.backgroundColor : style.color
  const behind = surface(element)
  const front = paint(glyph, Number(style.opacity))
  const [light, dark] = [luminance(front), luminance(behind)].toSorted((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

describe('close button contrast', () => {
  beforeAll(() => {
    const style = document.createElement('style')
    style.textContent = '*, *::before, *::after { transition: none !important; }'
    document.head.append(style)
  })

  afterEach(async () => {
    host?.remove()
    host = null
    await cdp().send('Emulation.setEmulatedMedia', { features: [] })
  })

  for (const scheme of ['light', 'dark']) {
    for (const [name, template] of SURFACES) {
      it(`should keep 3:1 for the glyph on ${name} in every theme color in ${scheme} mode`, () => {
        for (const theme of THEMES) {
          const part = mount(template(theme), scheme)

          expect(contrast(part)).withContext(theme).toBeGreaterThanOrEqual(3)
          host.remove()
        }
      })
    }

    it(`should keep 3:1 for the glyph in a toast header without a theme in ${scheme} mode`, () => {
      const part = mount(`<div class="toast show"><div class="toast-header">Title${CLOSE}</div></div>`, scheme)

      expect(contrast(part)).toBeGreaterThanOrEqual(3)
    })
  }

  for (const [name, html] of [['a close button', CLOSE], ['a chip remove button', `<span class="chip">Chip${REMOVE}</span>`]]) {
    it(`should draw ${name} fully opaque under the pointer`, async () => {
      const part = mount(html, 'light')
      await userEvent.hover(part)

      expect(getComputedStyle(part).opacity).toBe('1')
      await userEvent.unhover(part)
    })

    it(`should draw ${name} fully opaque with keyboard focus`, async () => {
      const part = mount(html, 'light')
      await userEvent.tab()

      expect(part.matches(':focus-visible')).toBeTrue()
      expect(getComputedStyle(part).opacity).toBe('1')
    })
  }

  it('should keep the hover change of a close button in forced colors', async () => {
    await cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] })
    const part = mount(CLOSE, 'light')
    const resting = Number(getComputedStyle(part).opacity)
    await userEvent.hover(part)

    expect(Number(getComputedStyle(part).opacity)).toBeGreaterThan(resting)
    await userEvent.unhover(part)
  })
})
