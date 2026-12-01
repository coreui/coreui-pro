/*!
 * A closed sidebar sits off-screen, so its links must not take focus or reach the accessibility
 * tree, and it stays visible until its slide-out ends. Only the stylesheet decides this.
 */

import { page } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container
let viewport

const mount = className => {
  container = document.createElement('div')
  container.innerHTML = `<div class="${className}"><ul class="sidebar-nav"><li class="nav-item"><a class="nav-link" href="#">Link</a></li></ul></div>`
  document.body.append(container)
  return container.querySelector('.sidebar')
}

const canFocus = element => {
  element.querySelector('a').focus()
  return document.activeElement === element.querySelector('a')
}

const wait = ms => new Promise(resolve => {
  setTimeout(resolve, ms)
})

const nextFrames = () => new Promise(resolve => {
  requestAnimationFrame(() => requestAnimationFrame(resolve))
})

describe('closed sidebar', () => {
  beforeEach(() => {
    viewport = { width: window.innerWidth, height: window.innerHeight }
  })

  afterEach(async () => {
    container?.remove()
    container = null
    await page.viewport(viewport.width, viewport.height)
  })

  for (const [width, className, hidden] of [
    [800, 'sidebar', true],
    [800, 'sidebar show', false],
    [800, 'sidebar sidebar-end', true],
    [1200, 'sidebar', false],
    [1200, 'sidebar hide', true],
    [1200, 'sidebar sidebar-end hide', true],
    [1200, 'sidebar sidebar-narrow', false],
    [1200, 'sidebar sidebar-overlaid', true],
    [1200, 'sidebar sidebar-overlaid show', false]
  ]) {
    it(`should ${hidden ? 'hide' : 'show'} .${className.replaceAll(' ', '.')} at ${width}px`, async () => {
      await page.viewport(width, 600)
      const element = mount(className)

      expect(getComputedStyle(element).visibility).toBe(hidden ? 'hidden' : 'visible')
      expect(canFocus(element)).toBe(!hidden)
      expect(page.getByRole('link', { name: 'Link' }).query()).toBe(hidden ? null : element.querySelector('a'))
    })
  }

  it('should give visibility the same transition as the slide', async () => {
    await page.viewport(800, 600)
    const style = getComputedStyle(mount('sidebar'))
    const properties = style.transitionProperty.split(', ')
    const durations = style.transitionDuration.split(', ')
    const delays = style.transitionDelay.split(', ')
    const timing = property => [durations[properties.indexOf(property)], delays[properties.indexOf(property)]]

    expect(timing('visibility')).toEqual(timing('margin-left'))
    expect(timing('visibility')).toEqual(timing('margin-right'))
  })

  for (const [width, from, to] of [
    [800, 'sidebar show', 'sidebar'],
    [1200, 'sidebar', 'sidebar hide'],
    [1200, 'sidebar sidebar-overlaid show', 'sidebar sidebar-overlaid']
  ]) {
    it(`should keep .${from.replaceAll(' ', '.')} visible while it slides out at ${width}px and hide it after`, async () => {
      await page.viewport(width, 600)
      const element = mount(from)
      await nextFrames()

      element.className = to
      await nextFrames()

      expect(getComputedStyle(element).visibility).toBe('visible')

      await wait(300)

      expect(getComputedStyle(element).visibility).toBe('hidden')
    })

    it(`should show .${to.replaceAll(' ', '.')} from the next frame when it slides in at ${width}px`, async () => {
      await page.viewport(width, 600)
      const element = mount(to)
      await nextFrames()

      element.className = from
      await nextFrames()

      expect(getComputedStyle(element).visibility).toBe('visible')
    })
  }
})
