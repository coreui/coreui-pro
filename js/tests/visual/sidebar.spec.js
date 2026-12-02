import { page, userEvent } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container
let viewport

const navHtml = `<div class="sidebar-header"><div class="sidebar-brand"><span class="d-sidebar-narrow-none">Full</span><span class="d-sidebar-narrow">N</span></div></div>
<ul class="sidebar-nav">
  <li class="nav-item"><a class="nav-link" id="plain" href="#">Plain</a></li>
  <li class="nav-item"><a class="nav-link disabled" id="disabled" href="#"><span class="nav-icon" id="disabled-icon"></span> Disabled</a></li>
  <li class="nav-item"><a class="nav-link active" id="active" href="#"><span class="nav-icon"><span class="nav-icon-bullet" id="active-bullet"></span></span> Active</a></li>
  <li class="nav-item nav-group show"><a class="nav-link nav-group-toggle" id="toggle" href="#">Group</a>
    <ul class="nav-group-items">
      <li class="nav-item"><a class="nav-link" id="child" href="#"><span class="nav-icon"><span class="nav-icon-bullet"></span></span> Child</a></li>
    </ul>
  </li>
</ul>
<div class="sidebar-footer"><button class="sidebar-toggler" type="button" aria-label="Toggle"></button></div>`

const mount = (className, { dir = 'ltr', navClass = '' } = {}) => {
  container = document.createElement('div')
  container.dir = dir
  container.style.cssText = 'display: flex; height: 400px'
  container.innerHTML = `<dialog class="${className}">${navHtml}</dialog><div class="content" style="flex: 1">Content</div>`
  if (navClass) {
    container.querySelector('.sidebar-nav').classList.add(navClass)
  }

  document.body.append(container)
  return container.querySelector('dialog')
}

const wait = ms => new Promise(resolve => {
  setTimeout(resolve, ms)
})

const color = (element, pseudo) => getComputedStyle(element, pseudo).color
const arrowTurned = element => getComputedStyle(element.querySelector('.sidebar-toggler'), '::before').transform.startsWith('matrix(-1')

const luminance = value => {
  const context = document.createElement('canvas').getContext('2d')
  context.fillStyle = value
  context.fillRect(0, 0, 1, 1)
  const [red, green, blue] = [...context.getImageData(0, 0, 1, 1).data].map(channel => {
    const linear = channel / 255
    return linear <= 0.039_28 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4
  })
  return (0.2126 * red) + (0.7152 * green) + (0.0722 * blue)
}

const contrast = (first, second) => {
  const [light, dark] = [luminance(first), luminance(second)].toSorted((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

describe('sidebar styles', () => {
  beforeEach(() => {
    viewport = { width: window.innerWidth, height: window.innerHeight }
  })

  afterEach(async () => {
    container?.querySelector('dialog')?.close()
    container?.remove()
    container = null
    await page.viewport(viewport.width, viewport.height)
  })

  it('should paint the open group toggle and the bullets with the theme contrast color', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar theme-primary')
    const link = color(element.querySelector('#plain'))

    expect(color(element.querySelector('#toggle'))).toBe(link)
    expect(getComputedStyle(element.querySelector('.nav-icon-bullet')).borderTopColor).toBe(link)
  })

  it('should mix the disabled link color from the theme contrast and background', async () => {
    await page.viewport(1200, 600)
    const themed = mount('sidebar theme-primary')
    const themedDisabled = color(themed.querySelector('#disabled'))

    const background = getComputedStyle(themed).backgroundColor

    expect(contrast(themedDisabled, background)).toBeGreaterThan(2.5)
    expect(contrast(themedDisabled, background)).toBeLessThan(contrast(color(themed.querySelector('#plain')), background))
    container.remove()

    const plain = mount('sidebar')
    const probe = document.createElement('span')
    probe.style.color = 'var(--cui-sidebar-nav-link-disabled-color)'
    plain.querySelector('.sidebar-nav').append(probe)

    expect(color(plain.querySelector('#disabled'))).toBe(color(probe))
  })

  it('should draw the tree line from the theme contrast and background, and from its token without a theme', async () => {
    await page.viewport(1200, 600)
    const themed = mount('sidebar theme-primary', { navClass: 'sidebar-nav-tree' })
    const line = getComputedStyle(themed.querySelector('.nav-group-items'), '::before').borderInlineStartColor

    expect(contrast(line, getComputedStyle(themed).backgroundColor)).toBeGreaterThan(2.5)
    container.remove()

    const plain = mount('sidebar', { navClass: 'sidebar-nav-tree' })
    const probe = document.createElement('span')
    probe.style.color = 'var(--cui-sidebar-nav-tree-group-border-color)'
    plain.querySelector('.sidebar-nav').append(probe)

    expect(getComputedStyle(plain.querySelector('.nav-group-items'), '::before').borderInlineStartColor).toBe(color(probe))
  })

  it('should dim the disabled icon and outline the active bullet in a themed sidebar', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar theme-primary')
    const background = getComputedStyle(element).backgroundColor

    expect(contrast(color(element.querySelector('#disabled-icon')), background)).toBeGreaterThan(2.5)
    expect(getComputedStyle(element.querySelector('#active-bullet')).borderTopColor).toBe(color(element.querySelector('#plain')))
  })

  for (const [dir, className, turned] of [
    ['ltr', 'sidebar', false],
    ['ltr', 'sidebar sidebar-narrow', true],
    ['ltr', 'sidebar sidebar-end', true],
    ['ltr', 'sidebar sidebar-end sidebar-narrow', false],
    ['rtl', 'sidebar', true],
    ['rtl', 'sidebar sidebar-narrow', false],
    ['rtl', 'sidebar sidebar-end', false],
    ['rtl', 'sidebar sidebar-end sidebar-narrow', true],
    ['ltr', 'sidebar sidebar-narrow-unfoldable', true],
    ['ltr', 'sidebar sidebar-end sidebar-narrow-unfoldable', false],
    ['rtl', 'sidebar sidebar-narrow-unfoldable', false],
    ['rtl', 'sidebar sidebar-end sidebar-narrow-unfoldable', true]
  ]) {
    it(`should point the toggler arrow ${turned ? 'right' : 'left'} on .${className.replaceAll(' ', '.')} in ${dir}`, async () => {
      await page.viewport(1200, 600)

      expect(arrowTurned(mount(className, { dir }))).toBe(turned)
    })
  }

  for (const className of ['sidebar sidebar-narrow', 'sidebar sidebar-narrow-unfoldable']) {
    it(`should show only the full brand in an open .${className.replaceAll(' ', '.')} on a phone`, async () => {
      await page.viewport(800, 600)
      const element = mount(className)
      element.showModal()

      expect(getComputedStyle(element.querySelector('.d-sidebar-narrow')).display).toBe('none')
      expect(getComputedStyle(element.querySelector('.d-sidebar-narrow-none')).display).not.toBe('none')
    })
  }

  it('should take the navigation padding from the sidebar padding tokens and keep it in a narrow sidebar', async () => {
    await page.viewport(1200, 800)
    const element = mount('sidebar')
    const nav = element.querySelector('.sidebar-nav')

    expect(getComputedStyle(nav).paddingInlineStart).toBe('8px')
    expect(getComputedStyle(nav).paddingTop).toBe('8px')

    element.style.setProperty('--cui-sidebar-padding-x', '2.5rem')
    element.style.setProperty('--cui-sidebar-padding-y', '2rem')

    expect(getComputedStyle(nav).paddingInlineStart).toBe('20px')
    expect(getComputedStyle(nav).paddingTop).toBe('16px')
    expect(getComputedStyle(element.querySelector('.sidebar-header')).paddingInlineStart).toBe('40px')
    expect(getComputedStyle(element.querySelector('.sidebar-footer')).paddingInlineStart).toBe('40px')
    container.remove()

    for (const className of ['sidebar sidebar-narrow', 'sidebar sidebar-narrow-unfoldable']) {
      const folded = mount(className)

      expect(getComputedStyle(folded.querySelector('.sidebar-nav')).paddingInlineStart).toBe('8px')
      expect(folded.querySelector('.nav-icon').getBoundingClientRect().width).toBe(32)
      container.remove()
    }

    document.documentElement.style.setProperty('--cui-spacer', '.75rem')

    try {
      for (const className of ['sidebar sidebar-narrow', 'sidebar sidebar-narrow-unfoldable']) {
        const scaled = mount(className)

        expect(getComputedStyle(scaled.querySelector('.sidebar-nav')).paddingInlineStart).toBe('6px')
        container.remove()
      }
    } finally {
      document.documentElement.style.removeProperty('--cui-spacer')
    }

    container = document.createElement('div')
    container.innerHTML = '<ul class="sidebar-nav"><li class="nav-item"><a class="nav-link" href="#">Link</a></li></ul>'
    document.body.append(container)

    expect(getComputedStyle(container.querySelector('.sidebar-nav')).paddingInlineStart).toBe('8px')
  })

  it('should keep the sidebar padding of a narrow sidebar opened on a phone', async () => {
    await page.viewport(800, 600)
    const narrow = mount('sidebar sidebar-narrow')
    narrow.showModal()
    const padding = getComputedStyle(narrow.querySelector('.sidebar-header')).paddingInlineStart
    narrow.close()
    container.remove()

    const plain = mount('sidebar')
    plain.showModal()

    expect(padding).toBe(getComputedStyle(plain.querySelector('.sidebar-header')).paddingInlineStart)
  })

  it('should keep a wide sidebar inside the viewport of a phone', async () => {
    await page.viewport(360, 600)
    const element = mount('sidebar sidebar-xl')
    element.showModal()

    expect(element.getBoundingClientRect().right).toBeLessThanOrEqual(360)
  })

  it('should give the content back the whole row when a narrow sidebar hides', async () => {
    await page.viewport(1200, 600)
    mount('sidebar sidebar-narrow hide')

    expect(container.querySelector('.content').getBoundingClientRect().left).toBe(container.getBoundingClientRect().left)
  })

  it('should move a hidden narrow end sidebar out by its own width', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar sidebar-narrow sidebar-end hide')

    expect(getComputedStyle(element).marginInlineEnd).toBe('-64px')
  })

  for (const [className, start, end] of [
    ['sidebar', '16rem', ''],
    ['sidebar sidebar-end', '', '16rem'],
    ['sidebar sidebar-lg', '20rem', ''],
    ['sidebar sidebar-narrow', '4rem', ''],
    ['sidebar sidebar-narrow-unfoldable sidebar-end', '', '4rem'],
    ['sidebar sidebar-narrow hide', '', ''],
    ['sidebar sidebar-narrow sidebar-overlaid', '', '']
  ]) {
    it(`should reserve ${start || end || 'no'} space for the content next to .${className.replaceAll(' ', '.')}`, async () => {
      await page.viewport(1200, 600)
      mount(className)
      const content = getComputedStyle(container.querySelector('.content'))

      expect(content.getPropertyValue('--cui-sidebar-occupy-start').trim()).toBe(start)
      expect(content.getPropertyValue('--cui-sidebar-occupy-end').trim()).toBe(end)
    })
  }

  it('should unfold an unfoldable sidebar while keyboard focus is inside, so Tab reaches the group items', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar sidebar-narrow-unfoldable')

    expect(element.getBoundingClientRect().width).toBe(64)

    element.querySelector('#disabled').focus()
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    await wait(300)

    expect(document.activeElement).toBe(element.querySelector('#plain'))
    expect(element.getBoundingClientRect().width).toBe(256)

    element.querySelector('#toggle').focus()
    await userEvent.keyboard('{Tab}')

    expect(document.activeElement).toBe(element.querySelector('#child'))
  })

  it('should fold an unfoldable sidebar again when the pointer leaves after a click', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar sidebar-narrow-unfoldable')

    await userEvent.click(element.querySelector('#plain'))
    await userEvent.hover(container.querySelector('.content'))
    await wait(300)

    expect(element.getBoundingClientRect().width).toBe(64)
  })

  it('should fold an unfoldable sidebar again when the pointer leaves after a click on its empty area', async () => {
    await page.viewport(1200, 600)
    const element = mount('sidebar sidebar-narrow-unfoldable')

    await userEvent.click(element, { position: { x: 20, y: 380 } })
    await userEvent.hover(container.querySelector('.content'))
    await wait(300)

    expect(element.getBoundingClientRect().width).toBe(64)
  })
})
