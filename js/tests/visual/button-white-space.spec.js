/*!
 * Whether a button label wraps comes from a token the stylesheet declares on
 * the button. Only a browser with the stylesheet can tell.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const mount = (html, style = '') => {
  container = document.createElement('div')
  container.style.cssText = `width: 120px; ${style}`
  container.innerHTML = html
  document.body.append(container)
  return container.querySelector('button')
}

const whiteSpace = element => getComputedStyle(element).whiteSpace

afterEach(() => container?.remove())

describe('button label wrapping', () => {
  it('should keep the label on one line by default', () => {
    expect(whiteSpace(mount('<button class="btn btn-primary">A rather long button label</button>'))).toBe('nowrap')
  })

  it('should let the label wrap when the token is set on the button', () => {
    expect(whiteSpace(mount('<button class="btn btn-primary" style="--cui-btn-white-space: normal">A rather long button label</button>'))).toBe('normal')
  })

  it('should not take the token from an ancestor', () => {
    expect(whiteSpace(mount('<button class="btn btn-primary">A rather long button label</button>', '--cui-btn-white-space: normal'))).toBe('nowrap')
  })

  it('should keep a dropdown toggle on one line even with the token set', () => {
    expect(whiteSpace(mount('<button class="btn btn-primary dropdown-toggle" style="--cui-btn-white-space: normal">A rather long button label</button>'))).toBe('nowrap')
  })
})
