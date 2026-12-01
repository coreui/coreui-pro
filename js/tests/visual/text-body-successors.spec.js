/*!
 * The docs point the deprecated .text-body and .text-body-emphasis at
 * .fg-body and .fg-emphasis-inverse, so each pair has to render the same
 * color. Only a browser with the stylesheet can tell.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const colors = (theme, deprecated, successor) => {
  container = document.createElement('div')
  container.dataset.coreuiTheme = theme
  container.innerHTML = `<p class="${deprecated}">A</p><p class="${successor}">B</p>`
  document.body.append(container)
  return [...container.querySelectorAll('p')].map(element => getComputedStyle(element).color)
}

afterEach(() => container?.remove())

describe('text-body successors', () => {
  it('should render .fg-emphasis-inverse like .text-body-emphasis in light mode', () => {
    const [deprecated, successor] = colors('light', 'text-body-emphasis', 'fg-emphasis-inverse')
    expect(successor).toBe(deprecated)
    expect(successor).toBe('rgb(0, 0, 0)')
  })

  it('should render .fg-emphasis-inverse like .text-body-emphasis in dark mode', () => {
    const [deprecated, successor] = colors('dark', 'text-body-emphasis', 'fg-emphasis-inverse')
    expect(successor).toBe(deprecated)
    expect(successor).toBe('rgb(255, 255, 255)')
  })

  it('should render .fg-body like .text-body in light and dark mode', () => {
    for (const theme of ['light', 'dark']) {
      const [deprecated, successor] = colors(theme, 'text-body', 'fg-body')
      expect(successor).toBe(deprecated)
      container.remove()
    }
  })
})
