/*!
 * The stylesheets of two components give the same look whichever of them loads first.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

import { userEvent } from 'vitest/browser'
import card from '../../../scss/_card.scss?inline'
import layers from '../../../scss/_layers.scss?inline'
import nav from '../../../scss/_nav.scss?inline'
import placeholder from '../../../scss/_placeholder.scss?inline'
import root from '../../../scss/_root.scss?inline'
import button from '../../../scss/buttons/_button.scss?inline'
import themeColors from '../../../scss/helpers/_theme-colors.scss?inline'

const BUTTONS = ['btn', 'btn-link', 'btn-icon', 'btn-solid', 'btn-outline', 'btn-subtle', 'btn-ghost']

const createSheet = text => {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(text)
  return sheet
}

const base = [layers, root, themeColors, '*, *::before { transition: none !important; }'].map(text => createSheet(text))

let host

const mount = (sheets, html) => {
  document.adoptedStyleSheets = [...base, ...sheets.map(text => createSheet(text))]
  host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
}

const style = selector => getComputedStyle(host.querySelector(selector))

afterEach(() => {
  host?.remove()
  document.adoptedStyleSheets = []
})

describe('component sheet order', () => {
  for (const [order, sheets] of [['card, nav', [card, nav]], ['nav, card', [nav, card]]]) {
    for (const theme of ['', 'theme-danger']) {
      it(`should keep the states of a tab in a card header ${theme ? 'with' : 'without'} a theme with the sheets in the order ${order}`, async () => {
        const tabs = '<a class="nav-link" id="idle">a</a><a class="nav-link" id="hover" href="#">b</a><a class="nav-link" id="focus" href="#">c</a><a class="nav-link active" id="active">d</a><a class="nav-link disabled" id="disabled">e</a>'
        mount(sheets, `<div class="card ${theme}"><div class="card-header"><nav class="nav nav-tabs card-header-tabs">${tabs}</nav></div></div><nav class="nav nav-tabs ${theme}" id="plain">${tabs.replaceAll('id="', 'id="plain-')}</nav>`)

        for (const state of ['active', 'disabled']) {
          expect(style(`#${state}`).color).withContext(state).toBe(style(`#plain-${state}`).color)
          expect(style(`#${state}`).color).withContext(state).not.toBe(style('#idle').color)
        }

        await userEvent.hover(host.querySelector('#plain-hover'))
        const hovered = style('#plain-hover').color
        await userEvent.hover(host.querySelector('#hover'))
        expect(style('#hover').color).toBe(hovered)

        host.querySelector('#plain-focus').focus()
        const focused = style('#plain-focus').color
        host.querySelector('#focus').focus()
        expect(style('#focus').color).toBe(focused)
        expect(focused).not.toBe(style('#idle').color)
      })
    }

    it(`should keep the color of an idle tab in a themed card header with the sheets in the order ${order}`, () => {
      mount(sheets, '<div class="card theme-danger"><div class="card-header"><nav class="nav nav-tabs card-header-tabs"><a class="nav-link" id="idle">a</a></nav><span id="link" style="color: var(--cui-card-cap-link-color)">b</span></div></div>')

      expect(style('#idle').color).toBe(style('#link').color)
    })
  }

  for (const [order, sheets] of [['button, placeholder', [button, placeholder]], ['placeholder, button', [placeholder, button]]]) {
    it(`should draw a button as a placeholder with the sheets in the order ${order}`, () => {
      mount(sheets, BUTTONS.map(name => `<a class="${name} theme-primary placeholder" id="${name}"></a>`).join(''))

      for (const name of BUTTONS) {
        const { backgroundColor, color, cursor, display } = style(`#${name}`)

        expect({ backgroundColor, cursor, display }).withContext(name).toEqual({ backgroundColor: color, cursor: 'wait', display: 'inline-block' })
      }
    })

    it(`should keep the look of a disabled button drawn as a placeholder with the sheets in the order ${order}`, () => {
      mount(sheets, BUTTONS.map(name => `<a class="${name} theme-primary disabled placeholder" id="${name}"></a><a class="${name} theme-primary disabled" id="plain-${name}"></a>`).join(''))

      for (const name of BUTTONS) {
        for (const property of ['backgroundColor', 'opacity']) {
          expect(style(`#${name}`)[property]).withContext(`${name} ${property}`).toBe(style(`#plain-${name}`)[property])
        }
      }
    })
  }
})
