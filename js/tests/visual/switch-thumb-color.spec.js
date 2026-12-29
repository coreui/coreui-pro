/*!
 * The thumb of a checked switch takes the contrast color of its track. Only the
 * stylesheet decides it, so only a real browser with it can tell.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui-legacy.scss'

const THEMES = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'inverse']

let host

const mount = (classes, wrapper = '', scheme = 'light', attributes = 'checked') => {
  host = document.createElement('div')
  host.setAttribute('data-coreui-theme', scheme)
  host.innerHTML = `<style>*, *::before { transition: none !important; }</style><div class="${wrapper}"><input type="checkbox" class="${classes}" aria-label="Field" ${attributes}></div><i></i>`
  document.body.append(host)

  return getComputedStyle(host.querySelector('input'), '::before').backgroundColor
}

const color = name => {
  const probe = host.querySelector('i')
  probe.style.backgroundColor = `var(--cui-${name})`

  return getComputedStyle(probe).backgroundColor
}

afterEach(() => host?.remove())

describe('switch thumb color', () => {
  for (const scheme of ['light', 'dark']) {
    it.each(THEMES)(`should paint the checked thumb with the contrast color of %s in ${scheme} mode`, theme => {
      const thumb = mount(`switch theme-${theme}`, '', scheme)

      expect(thumb).toBe(color(`${theme}-contrast`))
    })
  }

  it('should keep the token of a checked switch without a theme', () => {
    const thumb = mount('switch')

    expect(thumb).toBe(color('primary-contrast'))
  })

  it.each([['is-invalid', 'danger'], ['is-valid', 'success']])('should paint the checked thumb of .%s with the contrast color of the state inside another theme', (state, theme) => {
    const thumb = mount(`switch ${state}`, 'theme-warning')

    expect(thumb).toBe(color(`${theme}-contrast`))
    expect(thumb).not.toBe(color('warning-contrast'))
  })

  it.each([['is-invalid', 'danger'], ['is-valid', 'success']])('should paint the checked thumb of a legacy .%s switch with the contrast color of the state inside another theme', (state, theme) => {
    const thumb = mount(`form-check-input ${state}`, 'theme-warning form-switch')

    expect(thumb).toBe(color(`${theme}-contrast`))
    expect(thumb).not.toBe(color('warning-contrast'))
  })

  it.each([['is-invalid', 'danger'], ['is-valid', 'success']])('should fill a legacy .%s checkbox, radio and switch with the color of the state and draw its mark in the contrast color', (state, theme) => {
    for (const [type, wrapper] of [['checkbox', ''], ['radio', ''], ['checkbox', 'form-switch']]) {
      for (const outer of ['', 'theme-warning']) {
        mount(`form-check-input ${state}`, `${outer} ${wrapper}`, 'light', 'checked')
        const input = host.querySelector('input')
        input.type = type
        input.checked = true

        expect(getComputedStyle(input, '::before').backgroundColor).toBe(color(`${theme}-contrast`))
        expect(getComputedStyle(input).backgroundColor).toBe(color(`${theme}-fg`))
        expect(getComputedStyle(input).borderColor).toBe(getComputedStyle(input).backgroundColor)
        host.remove()
      }
    }
  })

  it.each([['is-invalid', 'danger'], ['is-valid', 'success']])('should draw the border of an unchecked legacy .%s checkbox, radio and switch in the color of the state', (state, theme) => {
    for (const [type, wrapper] of [['checkbox', ''], ['radio', ''], ['checkbox', 'form-switch']]) {
      for (const attributes of ['', 'disabled']) {
        mount(`form-check-input ${state}`, wrapper, 'light', attributes)
        const input = host.querySelector('input')
        input.type = type

        expect(getComputedStyle(input).borderColor).toBe(color(`${theme}-fg`))
        host.remove()
      }
    }
  })

  it('should keep the border of a legacy checkbox without a state neutral', () => {
    mount('form-check-input', '', 'light', '')

    expect(getComputedStyle(host.querySelector('input')).borderColor).toBe(color('border-color'))
  })

  it.each([['radio', ''], ['checkbox', 'form-switch']])('should fill a legacy invalid %s with the color of the state when the theme is on the input', (type, wrapper) => {
    mount('form-check-input theme-success is-invalid', wrapper)
    const input = host.querySelector('input')
    input.type = type
    input.checked = true

    expect(getComputedStyle(input).backgroundColor).toBe(color('danger-fg'))
  })

  it('should keep the thumb of an unchecked switch neutral under a theme', () => {
    const plain = mount('switch', '', 'dark', '')
    host.remove()

    expect(mount('switch theme-warning', '', 'dark', '')).toBe(plain)
  })
})
