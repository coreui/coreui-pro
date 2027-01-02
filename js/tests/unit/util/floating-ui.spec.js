import { computePosition } from '@floating-ui/dom'
import {
  BREAKPOINTS,
  parseResponsivePlacement,
  getResponsivePlacement,
  createAnchoredPosition,
  createBreakpointListeners,
  disposeBreakpointListeners,
  getVisibleCenter,
  matchAnchorWidth,
  matchAvailableHeight,
  resolvePopupContainer
} from '../../../src/util/floating-ui.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('FloatingUI Util', () => {
  describe('BREAKPOINTS', () => {
    it('should export breakpoint values', () => {
      expect(BREAKPOINTS).toEqual(jasmine.any(Object))
      expect(BREAKPOINTS.sm).toBe(576)
      expect(BREAKPOINTS.md).toBe(768)
      expect(BREAKPOINTS.lg).toBe(1024)
      expect(BREAKPOINTS.xl).toBe(1280)
      expect(BREAKPOINTS['2xl']).toBe(1536)
    })
  })

  describe('parseResponsivePlacement', () => {
    it('should return null for non-responsive placement strings', () => {
      expect(parseResponsivePlacement('bottom')).toBeNull()
      expect(parseResponsivePlacement('top-start')).toBeNull()
      expect(parseResponsivePlacement('left-end')).toBeNull()
      expect(parseResponsivePlacement('')).toBeNull()
      expect(parseResponsivePlacement(null)).toBeNull()
      expect(parseResponsivePlacement(undefined)).toBeNull()
    })

    it('should parse simple responsive placement', () => {
      const result = parseResponsivePlacement('bottom md:top')
      expect(result).toEqual({
        xs: 'bottom',
        md: 'top'
      })
    })

    it('should parse responsive placement with alignments', () => {
      const result = parseResponsivePlacement('bottom-start md:top-end lg:right')
      expect(result).toEqual({
        xs: 'bottom-start',
        md: 'top-end',
        lg: 'right'
      })
    })

    it('should parse all breakpoints', () => {
      const result = parseResponsivePlacement('bottom sm:top md:left lg:right xl:bottom-start 2xl:top-end')
      expect(result).toEqual({
        xs: 'bottom',
        sm: 'top',
        md: 'left',
        lg: 'right',
        xl: 'bottom-start',
        '2xl': 'top-end'
      })
    })

    it('should use default placement for xs when base is not specified', () => {
      const result = parseResponsivePlacement('md:top lg:bottom', 'right')
      expect(result).toEqual({
        xs: 'right',
        md: 'top',
        lg: 'bottom'
      })
    })

    it('should ignore invalid breakpoints', () => {
      const result = parseResponsivePlacement('bottom invalid:top md:left')
      expect(result).toEqual({
        xs: 'bottom',
        md: 'left'
      })
      expect(result.invalid).toBeUndefined()
    })

    it('should handle placement string with only responsive prefixes', () => {
      const result = parseResponsivePlacement('md:top')
      expect(result).toEqual({
        xs: 'bottom', // default
        md: 'top'
      })
    })
  })

  describe('getResponsivePlacement', () => {
    it('should return default placement when responsivePlacements is null', () => {
      expect(getResponsivePlacement(null)).toBe('bottom')
      expect(getResponsivePlacement(null, 'top')).toBe('top')
    })

    it('should return default placement when responsivePlacements is undefined', () => {
      expect(getResponsivePlacement(undefined)).toBe('bottom')
      expect(getResponsivePlacement(undefined, 'left')).toBe('left')
    })

    it('should return xs placement for small viewports', () => {
      // Mock a small viewport (less than sm breakpoint)
      spyOnProperty(window, 'innerWidth').and.returnValue(400)

      const placements = { xs: 'bottom', md: 'top' }
      expect(getResponsivePlacement(placements)).toBe('bottom')
    })

    it('should return appropriate placement for sm viewport', () => {
      spyOnProperty(window, 'innerWidth').and.returnValue(600)

      const placements = { xs: 'bottom', sm: 'top', md: 'left' }
      expect(getResponsivePlacement(placements)).toBe('top')
    })

    it('should return appropriate placement for md viewport', () => {
      spyOnProperty(window, 'innerWidth').and.returnValue(800)

      const placements = {
        xs: 'bottom',
        sm: 'top',
        md: 'left',
        lg: 'right'
      }
      expect(getResponsivePlacement(placements)).toBe('left')
    })

    it('should return appropriate placement for lg viewport', () => {
      spyOnProperty(window, 'innerWidth').and.returnValue(1100)

      const placements = { xs: 'bottom', md: 'top', lg: 'right' }
      expect(getResponsivePlacement(placements)).toBe('right')
    })

    it('should return appropriate placement for xl viewport', () => {
      spyOnProperty(window, 'innerWidth').and.returnValue(1300)

      const placements = { xs: 'bottom', lg: 'top', xl: 'left' }
      expect(getResponsivePlacement(placements)).toBe('left')
    })

    it('should return appropriate placement for 2xl viewport', () => {
      spyOnProperty(window, 'innerWidth').and.returnValue(1600)

      const placements = { xs: 'bottom', xl: 'top', '2xl': 'right-start' }
      expect(getResponsivePlacement(placements)).toBe('right-start')
    })

    it('should cascade to smaller breakpoints when larger ones are not defined', () => {
      spyOnProperty(window, 'innerWidth').and.returnValue(1600)

      // Only xs and md defined, viewport is 2xl
      const placements = { xs: 'bottom', md: 'top' }
      expect(getResponsivePlacement(placements)).toBe('top')
    })

    it('should use default when xs is not defined', () => {
      spyOnProperty(window, 'innerWidth').and.returnValue(400)

      const placements = { md: 'top' } // No xs
      expect(getResponsivePlacement(placements, 'left')).toBe('left')
    })

    it('should resolve against a given viewport width instead of the window', () => {
      spyOnProperty(window, 'innerWidth').and.returnValue(1600)

      const placements = { xs: 'bottom', md: 'top', xl: 'left' }
      expect(getResponsivePlacement(placements, 'bottom', 0)).toBe('bottom')
      expect(getResponsivePlacement(placements, 'bottom', 800)).toBe('top')
    })
  })

  describe('createBreakpointListeners', () => {
    it('should create listeners for all breakpoints', () => {
      const callback = jasmine.createSpy('callback')
      const listeners = createBreakpointListeners(callback)

      expect(listeners).toEqual(jasmine.any(Array))
      expect(listeners.length).toBe(Object.keys(BREAKPOINTS).length)

      // Each listener should have mql and handler
      for (const listener of listeners) {
        expect(listener.mql).toBeDefined()
        expect(listener.handler).toBe(callback)
      }

      // Clean up
      disposeBreakpointListeners(listeners)
    })

    it('should create MediaQueryList objects with correct queries', () => {
      const callback = jasmine.createSpy('callback')
      const listeners = createBreakpointListeners(callback)

      // Verify media query objects are created
      expect(listeners[0].mql.media).toContain('min-width')

      // Clean up
      disposeBreakpointListeners(listeners)
    })
  })

  describe('disposeBreakpointListeners', () => {
    it('should remove all event listeners', () => {
      const callback = jasmine.createSpy('callback')
      const listeners = createBreakpointListeners(callback)

      // Spy on removeEventListener for each mql
      const spies = listeners.map(listener =>
        spyOn(listener.mql, 'removeEventListener').and.callThrough()
      )

      disposeBreakpointListeners(listeners)

      // Verify removeEventListener was called on each
      for (const spy of spies) {
        expect(spy).toHaveBeenCalledWith('change', callback)
      }
    })

    it('should handle empty array', () => {
      expect(() => disposeBreakpointListeners([])).not.toThrow()
    })
  })

  describe('createAnchoredPosition', () => {
    let host

    const nextFrames = () => new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    })

    const mount = width => {
      host = document.createElement('div')
      host.innerHTML = `<div style="width: ${width}"></div><div style="width: 80px; min-width: var(--cui-anchor-width)">Panel</div>`
      document.body.append(host)
      return [host.firstElementChild, host.lastElementChild]
    }

    afterEach(() => {
      host?.remove()
      host = null
    })

    it('should place the panel under the field and give it the field width as --cui-anchor-width', async () => {
      const [field, panel] = mount('300.5px')
      const anchored = createAnchoredPosition(field, panel)

      await anchored.update()

      expect(panel.style.getPropertyValue('--cui-anchor-width')).toBe(`${field.getBoundingClientRect().width}px`)
      expect(Number.parseFloat(panel.style.top)).toBeGreaterThan(field.getBoundingClientRect().top)
      anchored.destroy()
    })

    it('should cap the panel at the space left on its side, so a long list stays on screen', async () => {
      host = document.createElement('div')
      host.innerHTML = `<div style="position: fixed; top: ${window.innerHeight / 2}px; width: 200px; height: 20px"></div><div><div style="height: ${window.innerHeight * 2}px">Panel</div></div>`
      document.body.append(host)
      const [field, panel] = host.children
      const anchored = createAnchoredPosition(field, panel)

      await anchored.ready
      const rect = panel.getBoundingClientRect()

      expect(rect.top).toBeGreaterThanOrEqual(0)
      expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight)
      expect(panel.style.overflowY).toBe('auto')
      anchored.destroy()
    })

    it('should measure a panel capped on a previous open at its full height, so it opens on the side where it fits whole', async () => {
      host = document.createElement('div')
      host.innerHTML = `<div style="position: fixed; top: ${window.innerHeight - 120}px; width: 200px; height: 20px"></div><div style="max-height: 50px"><div style="height: 300px">Panel</div></div>`
      document.body.append(host)
      const [field, panel] = host.children
      const anchored = createAnchoredPosition(field, panel)

      await anchored.ready
      const rect = panel.getBoundingClientRect()

      expect(rect.bottom).toBeLessThanOrEqual(field.getBoundingClientRect().top + 1)
      expect(rect.height).toBeGreaterThanOrEqual(300)
      anchored.destroy()
    })

    it('should leave the panel without a top until its first position, also when it was placed before', async () => {
      const [field, panel] = mount('300px')
      panel.style.top = '900px'
      const anchored = createAnchoredPosition(field, panel)

      expect(panel.style.top).toBe('')

      await anchored.ready
      expect(panel.style.top).not.toBe('')
      anchored.destroy()
    })

    it('should follow the field width while it resizes', async () => {
      const [field, panel] = mount('300px')
      const anchored = createAnchoredPosition(field, panel)

      await anchored.update()
      field.style.width = '200px'
      await nextFrames()

      expect(panel.style.getPropertyValue('--cui-anchor-width')).toBe('200px')
      anchored.destroy()
    })

    it('should remove --cui-anchor-width once the field loses its width', async () => {
      const [field, panel] = mount('300px')
      const anchored = createAnchoredPosition(field, panel)

      await anchored.ready
      expect(panel.style.getPropertyValue('--cui-anchor-width')).toBe('300px')

      field.style.width = '0px'
      await nextFrames()

      expect(panel.style.getPropertyValue('--cui-anchor-width')).toBe('')
      anchored.destroy()
    })

    it('should place the widened panel by its final size', async () => {
      host = document.createElement('div')
      host.innerHTML = [
        `<div style="position: fixed; left: 0; top: ${window.innerHeight - 70}px; width: 400px; height: 20px"></div>`,
        '<div style="width: min-content; min-width: var(--cui-anchor-width); font: 16px/20px sans-serif">lorem ipsum dolor sitamet consectetur adipiscing</div>'
      ].join('')
      document.body.append(host)
      const [field, panel] = host.children
      const anchored = createAnchoredPosition(field, panel)

      await anchored.ready

      expect(panel.getBoundingClientRect().top).toBeGreaterThanOrEqual(field.getBoundingClientRect().bottom)
      anchored.destroy()
    })

    it('should not position the panel after destroy', async () => {
      const [field, panel] = mount('300px')
      const anchored = createAnchoredPosition(field, panel)

      anchored.destroy()
      await anchored.update()
      await nextFrames()

      expect(panel.style.top).toBe('')
      expect(panel.style.left).toBe('')
    })
  })

  describe('matchAnchorWidth', () => {
    let host

    const measure = async width => {
      host = document.createElement('div')
      host.innerHTML = `<div style="width: ${width}"></div><div style="position: absolute; width: 80px">Panel</div>`
      document.body.append(host)
      const [reference, floating] = host.children
      await computePosition(reference, floating, { middleware: [matchAnchorWidth()] })
      return [reference, floating]
    }

    afterEach(() => {
      host?.remove()
      host = null
    })

    it('should give the floating element the reference width as --cui-anchor-width', async () => {
      const [reference, floating] = await measure('300.5px')

      expect(floating.style.getPropertyValue('--cui-anchor-width')).toBe(`${reference.getBoundingClientRect().width}px`)
    })

    it('should leave --cui-anchor-width unset for a reference without width', async () => {
      const [, floating] = await measure('0px')

      expect(floating.style.getPropertyValue('--cui-anchor-width')).toBe('')
    })
  })

  describe('matchAvailableHeight', () => {
    let host

    const place = async (top, placement) => {
      host = document.createElement('div')
      host.innerHTML = `<div style="position: fixed; top: ${top}px; left: 0; width: 100px; height: 20px"></div><div style="position: absolute; width: 80px"><div style="height: 5000px">Panel</div></div>`
      document.body.append(host)
      const [reference, floating] = host.children
      await computePosition(reference, floating, { middleware: [matchAvailableHeight()], placement, strategy: 'fixed' })
      return floating
    }

    afterEach(() => {
      host?.remove()
      host = null
    })

    it('should cap max-height at the space below the reference and scroll inside', async () => {
      const floating = await place(100, 'bottom')

      expect(floating.style.maxHeight).toBe(`${window.innerHeight - 120}px`)
      expect(floating.style.overflowY).toBe('auto')
    })

    it('should cap max-height at the space above the reference', async () => {
      const floating = await place(100, 'top')

      expect(floating.style.maxHeight).toBe('100px')
    })

    it('should not write a negative max-height when no space is left', async () => {
      const floating = await place(-50, 'top')

      expect(floating.style.maxHeight).toBe('0px')
    })
  })

  describe('getVisibleCenter', () => {
    let host

    const render = html => {
      host = document.createElement('div')
      host.innerHTML = html
      document.body.append(host)
      return host.querySelector('#target')
    }

    afterEach(() => {
      host?.remove()
      host = null
    })

    it('should return the centre of an element that is wholly visible', () => {
      const target = render('<div id="target" style="position: fixed; top: 10px; left: 20px; width: 100px; height: 40px"></div>')

      expect(getVisibleCenter(target)).toEqual({ x: 70, y: 30 })
    })

    it('should return the centre of the part a scrolling ancestor leaves visible', () => {
      const target = render([
        '<div id="scroller" style="position: fixed; top: 0; left: 0; width: 200px; height: 100px; overflow: auto; border: 5px solid">',
        '  <div style="height: 80px"></div>',
        '  <div id="target" style="height: 200px"></div>',
        '</div>'
      ].join(''))
      const scroller = host.querySelector('#scroller')
      const { left, top } = scroller.getBoundingClientRect()
      const visibleTop = target.getBoundingClientRect().top

      expect(getVisibleCenter(target)).toEqual({
        x: left + scroller.clientLeft + (scroller.clientWidth / 2),
        y: (visibleTop + top + scroller.clientTop + scroller.clientHeight) / 2
      })
    })

    it('should clip the element at the edge of the viewport', () => {
      const target = render('<div id="target" style="position: fixed; top: -100px; left: 0; width: 100px; height: 140px"></div>')

      expect(getVisibleCenter(target)).toEqual({ x: 50, y: 20 })
    })

    it('should not clip the element at the box of a body that only hides its overflow', () => {
      const { body, documentElement } = document
      const bodyStyle = body.style.cssText
      const rootStyle = documentElement.style.cssText
      documentElement.style.height = '100%'
      body.style.height = '100%'
      body.style.overflowX = 'hidden'
      const target = render(`<div style="height: ${window.innerHeight * 3}px"></div><div id="target" style="position: fixed; top: 10px; left: 20px; width: 100px; height: 40px"></div>`)
      window.scrollTo(0, window.innerHeight * 2)

      try {
        expect(window.scrollY).toBeGreaterThan(window.innerHeight)
        expect(getVisibleCenter(target)).toEqual({ x: 70, y: 30 })
      } finally {
        window.scrollTo(0, 0)
        body.style.cssText = bodyStyle
        documentElement.style.cssText = rootStyle
      }
    })

    it('should return null when a scrolling ancestor hides the whole element', () => {
      const target = render([
        '<div style="position: fixed; top: 0; left: 0; width: 200px; height: 100px; overflow: hidden">',
        '  <div style="height: 300px"></div>',
        '  <div id="target" style="height: 20px"></div>',
        '</div>'
      ].join(''))

      expect(getVisibleCenter(target)).toBeNull()
    })
  })

  describe('resolvePopupContainer', () => {
    let fixtureEl

    beforeAll(() => {
      fixtureEl = getFixture()
    })

    afterEach(() => {
      clearFixture()
    })

    it('should keep the panel in place when nothing clips it and no container is given', () => {
      fixtureEl.innerHTML = '<div id="anchor"></div>'

      expect(resolvePopupContainer(fixtureEl.querySelector('#anchor'))).toBeNull()
    })

    it('should return the explicit container outside a dialog', () => {
      fixtureEl.innerHTML = '<div id="target"></div><div id="anchor"></div>'

      const target = fixtureEl.querySelector('#target')

      expect(resolvePopupContainer(fixtureEl.querySelector('#anchor'), target)).toEqual(target)
    })

    it('should return a modal dialog instead of an explicit container outside it', () => {
      fixtureEl.innerHTML = '<dialog id="host"><div id="anchor"></div></dialog>'

      const dialog = fixtureEl.querySelector('#host')
      dialog.showModal()

      expect(resolvePopupContainer(fixtureEl.querySelector('#anchor'), document.body)).toEqual(dialog)

      dialog.close()
    })

    it('should keep an explicit container outside a dialog that is not modal', () => {
      fixtureEl.innerHTML = '<dialog id="host"><div id="anchor"></div></dialog>'

      const dialog = fixtureEl.querySelector('#host')
      dialog.show()

      expect(resolvePopupContainer(fixtureEl.querySelector('#anchor'), document.body)).toEqual(document.body)

      dialog.close()
    })

    it('should keep an explicit container that is inside the open dialog', () => {
      fixtureEl.innerHTML = '<dialog id="host"><div id="target"></div><div id="anchor"></div></dialog>'

      const dialog = fixtureEl.querySelector('#host')
      const target = fixtureEl.querySelector('#target')
      dialog.showModal()

      expect(resolvePopupContainer(fixtureEl.querySelector('#anchor'), target)).toEqual(target)

      dialog.close()
    })

    for (const style of ['overflow: hidden', 'transform: translate(1px)', 'filter: blur(1px)', 'perspective: 100px', 'contain: paint', 'will-change: transform']) {
      it(`should move the panel out of an ancestor with ${style}`, () => {
        fixtureEl.innerHTML = `<div style="${style}"><div id="anchor"></div></div>`

        expect(resolvePopupContainer(fixtureEl.querySelector('#anchor'))).toEqual(document.body)
      })
    }

    it('should move the panel out of a clipping ancestor only as far as the open dialog', () => {
      fixtureEl.innerHTML = '<dialog id="host"><div style="overflow: hidden"><div id="anchor"></div></div></dialog>'

      const dialog = fixtureEl.querySelector('#host')
      dialog.show()

      expect(resolvePopupContainer(fixtureEl.querySelector('#anchor'))).toEqual(dialog)

      dialog.close()
    })
  })
})
