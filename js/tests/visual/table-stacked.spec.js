/*!
 * A stacked table hides its header, so the divider under the header goes with
 * it. Only the stylesheet decides it, so only a real browser with it can tell.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const mount = width => {
  container = document.createElement('div')
  container.className = 'table-responsive'
  container.style.width = width
  container.innerHTML = '<table class="table table-stacked-md"><thead><tr><th>A</th></tr></thead><tbody class="table-group-divider"><tr><td>1</td></tr></tbody><tbody class="table-group-divider"><tr><td>2</td></tr></tbody></table>'
  document.body.append(container)

  return [...container.querySelectorAll('tbody')].map(body => getComputedStyle(body).borderTopWidth)
}

afterEach(() => container?.remove())

describe('stacked table', () => {
  it('should draw no divider under the hidden header and keep the one between groups', () => {
    const [first, second] = mount('320px')

    expect(first).toBe('0px')
    expect(second).not.toBe('0px')
  })

  it('should keep the divider under the header while the rows are not stacked', () => {
    const [first] = mount('1000px')

    expect(first).not.toBe('0px')
  })
})
