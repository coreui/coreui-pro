/*!
 * A focused control draws its own ring in the colour of its validation state.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

import { cdp } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui-legacy.scss'

let container

const controls = {
  'a text field': state => `<input class="form-control ${state}" aria-label="Field" data-focus data-ring>`,
  'a `.form-select`': state => `<select class="form-select ${state}" aria-label="Field" data-focus data-ring><option>1</option></select>`,
  'a select': state => `<select class="form-control ${state}" aria-label="Field" data-focus data-ring><option>1</option></select>`,
  'a caret button': state => `<button type="button" class="form-control form-control-caret ${state}" data-focus data-ring>1</button>`,
  'a date field': state => `<div class="form-control form-date-time ${state}" data-ring><span class="form-date-time-section" tabindex="0" data-focus>1</span></div>`,
  'a checkbox': state => `<input type="checkbox" class="check ${state}" aria-label="Field" data-focus data-ring>`,
  'a radio': state => `<input type="radio" class="radio ${state}" aria-label="Field" data-focus data-ring>`,
  'a switch': state => `<input type="checkbox" class="switch ${state}" aria-label="Field" data-focus data-ring>`,
  'a control group': state => `<div class="form-control-group ${state}" data-ring><input class="form-control" aria-label="Field" data-focus></div>`,
  'a control group around the field with the state': state => `<div class="form-control-group" data-ring><input class="form-control ${state}" aria-label="Field" data-focus></div>`,
  'a legacy checkbox': state => `<input type="checkbox" class="form-check-input ${state}" aria-label="Field" data-focus data-ring>`,
  'a legacy radio': state => `<input type="radio" class="form-check-input ${state}" aria-label="Field" data-focus data-ring>`,
  'a legacy switch': state => `<div class="form-check form-switch"><input type="checkbox" class="form-check-input ${state}" aria-label="Field" data-focus data-ring></div>`,
  'the active OTP slot': state => `<div class="otp ${state}"><input class="otp-input" aria-label="Field" data-focus><span class="otp-slot otp-slot-active" data-ring>1</span></div>`
}

const mount = (html, wrapper = '') => {
  container = document.createElement('div')
  container.className = wrapper
  container.innerHTML = `<style>*, *::before { transition: none !important; }</style>${html}<i data-danger style="outline: 1px solid var(--cui-danger-focus-ring)"></i><i data-success style="outline: 1px solid var(--cui-success-focus-ring)"></i>`
  document.body.append(container)
  container.querySelector('[data-focus]').focus({ focusVisible: true })

  return getComputedStyle(container.querySelector('[data-ring]'))
}

const color = name => getComputedStyle(container.querySelector(`[data-${name}]`)).outlineColor

afterEach(() => {
  container?.remove()
})

describe('focus ring in a validation state', () => {
  for (const [name, html] of Object.entries(controls)) {
    it(`should draw ${name} in the colour of the state, in the size of the ring without one`, () => {
      const { outlineOffset, outlineStyle, outlineWidth } = { ...mount(html('')) }
      container.remove()

      for (const [state, theme] of [['is-invalid', 'danger'], ['is-valid', 'success']]) {
        for (const wrapper of ['', 'theme-warning']) {
          const ring = mount(html(state), wrapper)

          expect(ring.outlineStyle).toBe('solid')
          expect(ring.outlineColor).toBe(color(theme))
          expect([ring.outlineOffset, ring.outlineStyle, ring.outlineWidth]).toEqual([outlineOffset, outlineStyle, outlineWidth])
          container.remove()
        }
      }
    })
  }

  it('should keep the ring of the active OTP slot in forced colors', async () => {
    await cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] })

    try {
      const read = state => {
        const { outlineColor, outlineOffset, outlineWidth } = mount(controls['the active OTP slot'](state))
        const ring = [outlineColor, outlineOffset, outlineWidth]
        container.remove()
        return ring
      }

      const plain = read('')

      expect(plain[2]).toBe('2px')
      expect(read('is-invalid')).toEqual(plain)
      expect(read('is-valid')).toEqual(plain)
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] })
    }
  })

  it('should draw no ring on a field inside a control group', () => {
    mount('<div class="form-control-group"><input class="form-control is-invalid" aria-label="Field" data-focus data-ring></div>')

    expect(getComputedStyle(container.querySelector('input')).outlineStyle).toBe('none')
  })

  it('should draw no ring without focus', () => {
    mount('<input class="form-control is-invalid" aria-label="Field" data-ring><button type="button" data-focus>1</button>')

    expect(getComputedStyle(container.querySelector('input')).outlineStyle).toBe('none')
  })
})
