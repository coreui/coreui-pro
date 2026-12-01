/*!
 * The height at which a navbar nav starts to scroll comes from a token the
 * stylesheet declares on .navbar-nav-scroll. Only a browser with the
 * stylesheet can tell.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const mount = style => {
  container = document.createElement('nav')
  container.className = 'navbar'
  container.innerHTML = `<div class="container-fluid"><ul class="navbar-nav navbar-nav-scroll" style="${style}"><li class="nav-item"><a class="nav-link" href="#">Link</a></li></ul></div>`
  document.body.append(container)
  return container.querySelector('.navbar-nav-scroll')
}

const maxHeight = element => Number.parseFloat(getComputedStyle(element).maxHeight)

afterEach(() => container?.remove())

describe('navbar nav scroll', () => {
  it('should cap the height at 75vh by default', () => {
    expect(maxHeight(mount(''))).toBeCloseTo(window.innerHeight * 0.75, 0)
  })

  it('should take the height from --cui-navbar-nav-scroll-height', () => {
    expect(maxHeight(mount('--cui-navbar-nav-scroll-height: 120px'))).toBe(120)
  })

  it('should still take the height from --cui-scroll-height', () => {
    expect(maxHeight(mount('--cui-scroll-height: 100px'))).toBe(100)
  })

  it('should prefer --cui-navbar-nav-scroll-height when both are set', () => {
    expect(maxHeight(mount('--cui-scroll-height: 100px; --cui-navbar-nav-scroll-height: 120px'))).toBe(120)
  })
})
