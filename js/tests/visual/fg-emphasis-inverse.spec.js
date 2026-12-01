/*!
 * .fg-emphasis-inverse is what the docs point at in place of the deprecated
 * .text-body-emphasis, so the two have to render the same color. Only a
 * browser with the stylesheet can tell.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const colors = theme => {
  container = document.createElement('div')
  if (theme) {
    container.dataset.coreuiTheme = theme
  }

  container.innerHTML = '<p class="text-body-emphasis">A</p><p class="fg-emphasis-inverse">B</p>'
  document.body.append(container)
  return [...container.querySelectorAll('p')].map(element => getComputedStyle(element).color)
}

afterEach(() => container?.remove())

describe('fg-emphasis-inverse', () => {
  it('should match .text-body-emphasis in light mode', () => {
    const [deprecated, successor] = colors('light')
    expect(successor).toBe(deprecated)
    expect(successor).toBe('rgb(0, 0, 0)')
  })

  it('should match .text-body-emphasis in dark mode', () => {
    const [deprecated, successor] = colors('dark')
    expect(successor).toBe(deprecated)
    expect(successor).toBe('rgb(255, 255, 255)')
  })
})
