/*!
 * A closed sidebar sits off-screen, so its links must not take focus or reach the accessibility
 * tree; an opening one is visible at once, so the dialog focusing steps find its controls. Only
 * the stylesheet decides this, and the layout of the <dialog> it overrides.
 */

import { page } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Sidebar from '../../src/sidebar.js'

let container
let viewport

const mount = (className, html = '') => {
  container = document.createElement('div')
  container.style.cssText = 'display: flex; height: 400px'
  container.innerHTML = `<dialog class="${className}"><button type="button" class="btn-close" aria-label="Close"></button><ul class="sidebar-nav"><li class="nav-item"><a class="nav-link" href="#">Link</a></li></ul></dialog><div class="content">${html}</div>`
  document.body.append(container)
  return container.querySelector('dialog')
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

describe('sidebar dialog', () => {
  beforeEach(() => {
    viewport = { width: window.innerWidth, height: window.innerHeight }
  })

  afterEach(async () => {
    container?.querySelector('dialog')?.close()
    container?.remove()
    container = null
    await page.viewport(viewport.width, viewport.height)
  })

  for (const [width, className, open, hidden] of [
    [800, 'sidebar', false, true],
    [800, 'sidebar', true, false],
    [800, 'sidebar sidebar-end', false, true],
    [1200, 'sidebar', false, false],
    [1200, 'sidebar hide', false, true],
    [1200, 'sidebar sidebar-end hide', false, true],
    [1200, 'sidebar sidebar-narrow', false, false],
    [1200, 'sidebar sidebar-overlaid', false, true],
    [1200, 'sidebar sidebar-overlaid', true, false]
  ]) {
    it(`should ${hidden ? 'hide' : 'show'} ${open ? 'an open' : 'a closed'} .${className.replaceAll(' ', '.')} at ${width}px`, async () => {
      await page.viewport(width, 600)
      const element = mount(className)

      if (open) {
        element.showModal()
      }

      expect(getComputedStyle(element).visibility).toBe(hidden ? 'hidden' : 'visible')
      expect(canFocus(element)).toBe(!hidden)
      expect(page.getByRole('link', { name: 'Link' }).query()).toBe(hidden ? null : element.querySelector('a'))
    })
  }

  it('should be visible when showModal() runs, so the focusing steps land inside', async () => {
    await page.viewport(800, 600)
    const element = mount('sidebar')
    await nextFrames()

    element.showModal()

    expect(getComputedStyle(element).visibility).toBe('visible')
    expect(element.contains(document.activeElement)).toBeTrue()
  })

  it('should keep a closing sidebar visible while it slides out and hide it once closed', async () => {
    await page.viewport(800, 600)
    const element = mount('sidebar')
    element.showModal()
    await nextFrames()

    element.classList.add('hiding')
    await nextFrames()

    expect(getComputedStyle(element).visibility).toBe('visible')
    expect(element.getBoundingClientRect().right).toBeGreaterThan(0)

    await wait(300)

    expect(element.getBoundingClientRect().right).toBeLessThanOrEqual(0)

    element.close()
    element.classList.remove('hiding')

    expect(getComputedStyle(element).visibility).toBe('hidden')
  })

  it('should give visibility the same transition as the slide when the docked sidebar hides', async () => {
    await page.viewport(1200, 600)
    const style = getComputedStyle(mount('sidebar hide'))
    const properties = style.transitionProperty.split(', ')
    const durations = style.transitionDuration.split(', ')
    const delays = style.transitionDelay.split(', ')
    const timing = property => [durations[properties.indexOf(property)], delays[properties.indexOf(property)]]

    expect(timing('visibility')).toEqual(timing('margin-left'))
  })

  it('should keep a docked sidebar visible while it slides out at 1200px and show it from the next frame', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar')
    await nextFrames()

    element.classList.add('hide')
    await nextFrames()

    expect(getComputedStyle(element).visibility).toBe('visible')

    await wait(300)

    expect(getComputedStyle(element).visibility).toBe('hidden')

    element.classList.remove('hide')
    await nextFrames()

    expect(getComputedStyle(element).visibility).toBe('visible')
  })

  it('should lay the docked sidebar out as a full-height column and give the content its width', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar')
    const rect = element.getBoundingClientRect()
    const content = container.querySelector('.content')

    expect(rect.left).toBe(container.getBoundingClientRect().left)
    expect(rect.height).toBe(400)
    expect(rect.width).toBe(256)
    expect(getComputedStyle(content).getPropertyValue('--cui-sidebar-occupy-start').trim()).toBe('16rem')
  })

  it('should open the mobile sidebar as a full-height panel at the start edge', async () => {
    await page.viewport(800, 600)
    const element = mount('sidebar')
    element.showModal()
    await wait(300)

    const rect = element.getBoundingClientRect()

    expect(rect.left).toBe(0)
    expect(rect.top).toBe(0)
    expect(rect.height).toBe(600)
  })

  it('should open an end sidebar at the end edge', async () => {
    await page.viewport(800, 600)
    const element = mount('sidebar sidebar-end')
    element.showModal()
    await wait(300)

    expect(element.getBoundingClientRect().right).toBe(800)
  })

  it('should keep an overlaid sidebar on screen until its slide-out ends', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar sidebar-overlaid')
    const sidebar = new Sidebar(element)
    await sidebar.show()

    sidebar.hide()
    await wait(100)

    expect(getComputedStyle(element).visibility).toBe('visible')
    expect(element.getBoundingClientRect().right).toBeGreaterThan(0)

    await wait(300)

    expect(element.open).toBeFalse()
    sidebar.dispose()
  })

  it('should keep the scroll position of the navigation across close and reopen', async () => {
    await page.viewport(800, 600)
    const element = mount('sidebar')
    const nav = element.querySelector('.sidebar-nav')
    nav.style.cssText = 'max-height: 200px; overflow-y: auto'
    nav.innerHTML = '<li class="nav-item"><a class="nav-link" href="#">Link</a></li>'.repeat(40)
    element.showModal()
    nav.scrollTop = 300

    element.close()
    await nextFrames()
    element.showModal()

    expect(nav.scrollTop).toBe(300)
  })

  it('should slide an open overlaid sidebar out when the viewport narrows, and close a widened one at once', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar sidebar-overlaid')
    const sidebar = new Sidebar(element)
    await sidebar.show()

    await page.viewport(800, 600)
    window.dispatchEvent(new Event('resize'))

    expect(element.classList.contains('hiding')).toBeTrue()
    expect(element.open).toBeTrue()

    await wait(300)
    sidebar.dispose()
    container.remove()

    const docked = mount('sidebar')
    const mobile = new Sidebar(docked)
    await mobile.show()

    await page.viewport(1200, 600)
    window.dispatchEvent(new Event('resize'))

    expect(docked.open).toBeFalse()
    mobile.dispose()
  })
})

