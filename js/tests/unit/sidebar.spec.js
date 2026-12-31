import { userEvent } from 'vitest/browser'
import Sidebar from '../../src/sidebar.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

const MOBILE = '--cui-is-mobile: true; width: 10px; height: 10px'

const recordEvents = element => {
  const events = []

  for (const name of ['show', 'shown', 'hide', 'hidden']) {
    element.addEventListener(`${name}.coreui.sidebar`, () => events.push(name))
  }

  return events
}

const eventWithin = (element, name, timeout = 500) => new Promise(resolve => {
  const timer = setTimeout(() => resolve(false), timeout)
  element.addEventListener(name, () => {
    clearTimeout(timer)
    resolve(true)
  }, { once: true })
})

const isScrollLocked = () => document.documentElement.classList.contains('dialog-open') &&
  document.documentElement.style.overflowY === 'hidden'

describe('Sidebar', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    for (const element of fixtureEl.querySelectorAll('.sidebar')) {
      Sidebar.getInstance(element)?.dispose()
    }

    clearFixture()
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Sidebar.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return plugin defaults', () => {
      expect(Sidebar.Default).toEqual({})
    })
  })

  describe('DefaultType', () => {
    it('should return plugin default types', () => {
      expect(Sidebar.DefaultType).toEqual({})
    })
  })

  describe('NAME', () => {
    it('should return plugin name', () => {
      expect(Sidebar.NAME).toBe('sidebar')
    })
  })

  describe('Constructor', () => {
    it('should create sidebar instance with CSS selector', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebar = new Sidebar('.sidebar')

      expect(sidebar._element).toEqual(fixtureEl.querySelector('.sidebar'))
    })

    it('should create sidebar instance with DOM element', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      expect(sidebar._element).toEqual(sidebarEl)
      expect(Sidebar.getInstance(sidebarEl)).toEqual(sidebar)
    })

    it('should not open the dialog on start, also on mobile', () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')

      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)

      expect(sidebarEl.open).toBeFalse()
    })
  })

  describe('overlay (mobile)', () => {
    it('should open the dialog modally on show with show and shown events', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      await sidebar.show()

      expect(sidebarEl.open).toBeTrue()
      expect(sidebarEl.matches(':modal')).toBeTrue()
      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(events).toEqual(['show', 'shown'])
    })

    it('should lock page scroll while open and release it on hide', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebar = new Sidebar('.sidebar')

      await sidebar.show()

      expect(isScrollLocked()).toBeTrue()

      await sidebar.hide()

      expect(isScrollLocked()).toBeFalse()
    })

    it('should close the dialog on hide with hide and hidden events', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()
      const events = recordEvents(sidebarEl)
      await sidebar.hide()

      expect(sidebarEl.open).toBeFalse()
      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(events).toEqual(['hide', 'hidden'])
    })

    it('should not add the hide class when hidden while already closed', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      await sidebar.hide()

      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(events).toEqual([])
    })

    it('should alternate open and closed on toggle', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.toggle()

      expect(sidebarEl.open).toBeTrue()

      await sidebar.toggle()

      expect(sidebarEl.open).toBeFalse()
      expect(sidebarEl.classList.contains('hide')).toBeFalse()
    })

    it('should not open when the show event is prevented', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      sidebarEl.addEventListener('show.coreui.sidebar', event => event.preventDefault())
      await sidebar.show()

      expect(sidebarEl.open).toBeFalse()
    })

    it('should open a .sidebar-overlaid sidebar modally on desktop', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar sidebar-overlaid"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()

      expect(sidebarEl.matches(':modal')).toBeTrue()
      expect(sidebarEl.classList.contains('hide')).toBeFalse()

      await sidebar.toggle()

      expect(sidebarEl.open).toBeFalse()
      expect(sidebarEl.classList.contains('hide')).toBeFalse()
    })

    it('should close on Escape', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"><button type="button">Close</button></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const hidden = eventWithin(sidebarEl, 'hidden.coreui.sidebar')

      await sidebar.show()
      await userEvent.keyboard('{Escape}')
      expect(await hidden).toBeTrue()

      expect(sidebarEl.open).toBeFalse()
    })

    it('should close on a click on the backdrop', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()
      const events = recordEvents(sidebarEl)
      const hidden = eventWithin(sidebarEl, 'hidden.coreui.sidebar')
      const { bottom, right } = sidebarEl.getBoundingClientRect()

      sidebarEl.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: right + 5, clientY: bottom + 5 }))
      expect(await hidden).toBeTrue()

      expect(sidebarEl.open).toBeFalse()
      expect(events).toEqual(['hide', 'hidden'])
    })

    it('should stay open on a click inside the panel', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()
      const { left, top } = sidebarEl.getBoundingClientRect()

      sidebarEl.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: left + 1, clientY: top + 1 }))

      expect(sidebarEl.open).toBeTrue()
    })

    it('should close on a [data-coreui-close="sidebar"] click', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"><button type="button" data-coreui-close="sidebar">Close</button></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const hidden = eventWithin(sidebarEl, 'hidden.coreui.sidebar')

      await sidebar.show()
      sidebarEl.querySelector('button').click()
      expect(await hidden).toBeTrue()

      expect(sidebarEl.open).toBeFalse()
    })

    it('should close on a nav link click', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"><a class="nav-link" href="#">Link</a></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const hidden = eventWithin(sidebarEl, 'hidden.coreui.sidebar')

      await sidebar.show()
      sidebarEl.querySelector('.nav-link').click()
      expect(await hidden).toBeTrue()

      expect(sidebarEl.open).toBeFalse()
    })

    it('should stay open on a nav group toggle click', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"><a class="nav-link nav-group-toggle" href="#">Group</a></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      await sidebar.show()
      sidebarEl.querySelector('.nav-link').click()

      expect(sidebarEl.open).toBeTrue()
      expect(events).toEqual(['show', 'shown'])
    })

    it('should return the focus to the trigger passed as relatedTarget', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="trigger">Open</button>',
        `<dialog class="sidebar" style="${MOBILE}"><button type="button">Close</button></dialog>`
      ].join('')
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const trigger = fixtureEl.querySelector('#trigger')
      const sidebar = new Sidebar(sidebarEl)

      document.activeElement?.blur()
      await sidebar.show(trigger)

      expect(sidebarEl.contains(document.activeElement)).toBeTrue()

      await sidebar.hide()

      expect(document.activeElement).toBe(trigger)
    })
  })

  describe('desktop', () => {
    it('should add the hide class on hide with hide and hidden events', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)
      const spyShowModal = spyOn(sidebarEl, 'showModal')

      await sidebar.hide()

      expect(sidebarEl.classList.contains('hide')).toBeTrue()
      expect(sidebarEl.open).toBeFalse()
      expect(spyShowModal).not.toHaveBeenCalled()
      expect(events).toEqual(['hide', 'hidden'])
    })

    it('should remove the hide class on show with show and shown events, without opening the dialog', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar hide"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)
      const spyShowModal = spyOn(sidebarEl, 'showModal')

      await sidebar.show()

      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(sidebarEl.open).toBeFalse()
      expect(spyShowModal).not.toHaveBeenCalled()
      expect(events).toEqual(['show', 'shown'])
    })

    it('should fire no events when shown while already visible', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      await sidebar.show()

      expect(events).toEqual([])
    })

    it('should alternate the hide class on toggle', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.toggle()

      expect(sidebarEl.classList.contains('hide')).toBeTrue()

      await sidebar.toggle()

      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(sidebarEl.open).toBeFalse()
    })

    it('should keep the hide class when the show event is prevented', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar hide"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      sidebarEl.addEventListener('show.coreui.sidebar', event => event.preventDefault())
      await sidebar.show()

      expect(sidebarEl.classList.contains('hide')).toBeTrue()
      expect(events).toEqual(['show'])
    })

    it('should not add the hide class when the hide event is prevented', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      sidebarEl.addEventListener('hide.coreui.sidebar', event => event.preventDefault())
      await sidebar.hide()

      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(events).toEqual(['hide'])
    })

    it('should add the hide class on a [data-coreui-close="sidebar"] click', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"><button type="button" data-coreui-close="sidebar">Close</button></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)
      const hidden = eventWithin(sidebarEl, 'hidden.coreui.sidebar')

      sidebarEl.querySelector('button').click()
      expect(await hidden).toBeTrue()

      expect(sidebarEl.classList.contains('hide')).toBeTrue()
    })

    it('should leave the panel alone on a nav link click', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"><a class="nav-link" href="#">Link</a></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      sidebarEl.querySelector('.nav-link').click()

      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(events).toEqual([])
    })
  })

  describe('threshold crossing', () => {
    it('should close an open panel without animation, keep the hide class and the focus, and release scroll when the viewport stops being mobile', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="trigger">Open</button>',
        `<dialog class="sidebar" style="${MOBILE}; display: block"><a class="nav-link" href="#">Link</a></dialog>`
      ].join('')
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const trigger = fixtureEl.querySelector('#trigger')
      const link = sidebarEl.querySelector('.nav-link')
      const sidebar = new Sidebar(sidebarEl)

      trigger.focus()
      await sidebar.show(trigger)
      link.focus()
      const events = recordEvents(sidebarEl)

      sidebarEl.style.removeProperty('--cui-is-mobile')
      window.dispatchEvent(new Event('resize'))

      expect(sidebarEl.open).toBeFalse()
      expect(events).toEqual(['hide', 'hidden'])
      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(isScrollLocked()).toBeFalse()

      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(document.activeElement).toBe(link)
    })

    it('should not open the panel when the viewport becomes mobile', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      sidebarEl.style.setProperty('--cui-is-mobile', 'true')
      window.dispatchEvent(new Event('resize'))

      expect(sidebarEl.open).toBeFalse()
      expect(events).toEqual([])
    })

    it('should leave a closed panel alone when the viewport stops being mobile', () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)

      sidebarEl.style.removeProperty('--cui-is-mobile')
      window.dispatchEvent(new Event('resize'))

      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(events).toEqual([])
    })

    it('should close the dialog and restore page scroll when hidden after the viewport stopped being mobile', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()

      expect(isScrollLocked()).toBeTrue()

      sidebarEl.style.removeProperty('--cui-is-mobile')
      await sidebar.hide()

      expect(sidebarEl.open).toBeFalse()
      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(isScrollLocked()).toBeFalse()
    })
  })

  describe('semantics', () => {
    const NAMED = 'aria-label="Main" aria-labelledby="brand" aria-describedby="description"'

    const expectNames = (element, present) => {
      for (const [name, value] of [['aria-label', 'Main'], ['aria-labelledby', 'brand'], ['aria-describedby', 'description']]) {
        expect(element.getAttribute(name)).toBe(present ? value : null)
      }
    }

    it('should be presentational without a name on desktop', () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" ${NAMED}></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')

      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)

      expect(sidebarEl.getAttribute('role')).toBe('presentation')
      expectNames(sidebarEl, false)
    })

    it('should keep its name and no role on mobile and when overlaid', () => {
      fixtureEl.innerHTML = [
        `<dialog class="sidebar" id="mobile" style="${MOBILE}" ${NAMED}></dialog>`,
        `<dialog class="sidebar sidebar-overlaid" id="overlaid" ${NAMED}></dialog>`
      ].join('')

      for (const sidebarEl of fixtureEl.querySelectorAll('.sidebar')) {
        // eslint-disable-next-line no-new
        new Sidebar(sidebarEl)

        expect(sidebarEl.hasAttribute('role')).toBeFalse()
        expectNames(sidebarEl, true)
      }
    })

    it('should restore the name and drop the role when shown as an overlay', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" ${NAMED}></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      sidebarEl.style.setProperty('--cui-is-mobile', 'true')
      await sidebar.show()

      expect(sidebarEl.open).toBeTrue()
      expect(sidebarEl.hasAttribute('role')).toBeFalse()
      expectNames(sidebarEl, true)
    })

    it('should follow the viewport across the threshold', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}" ${NAMED}></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()
      sidebarEl.style.removeProperty('--cui-is-mobile')
      window.dispatchEvent(new Event('resize'))

      expect(sidebarEl.getAttribute('role')).toBe('presentation')
      expectNames(sidebarEl, false)

      sidebarEl.style.setProperty('--cui-is-mobile', 'true')
      window.dispatchEvent(new Event('resize'))

      expect(sidebarEl.hasAttribute('role')).toBeFalse()
      expectNames(sidebarEl, true)
    })

    it('should not write names the page did not give', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar" aria-label="Main"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      sidebarEl.style.setProperty('--cui-is-mobile', 'true')
      await sidebar.show()

      expect(sidebarEl.getAttribute('aria-label')).toBe('Main')
      expect(sidebarEl.hasAttribute('aria-labelledby')).toBeFalse()
      expect(sidebarEl.hasAttribute('aria-describedby')).toBeFalse()
    })
  })

  describe('narrow', () => {
    it('should add narrow class when not mobile', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebar = new Sidebar('.sidebar')

      sidebar.narrow()

      expect(sidebar._element.classList.contains('sidebar-narrow')).toBeTrue()
    })

    it('should not add narrow class when mobile', () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebar = new Sidebar('.sidebar')

      sidebar.narrow()

      expect(sidebar._element.classList.contains('sidebar-narrow')).toBeFalse()
    })
  })

  describe('unfoldable', () => {
    it('should add unfoldable class when not mobile', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebar = new Sidebar('.sidebar')

      sidebar.unfoldable()

      expect(sidebar._element.classList.contains('sidebar-narrow-unfoldable')).toBeTrue()
    })

    it('should not add unfoldable class when mobile', () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebar = new Sidebar('.sidebar')

      sidebar.unfoldable()

      expect(sidebar._element.classList.contains('sidebar-narrow-unfoldable')).toBeFalse()
    })
  })

  describe('reset', () => {
    it('should remove narrow and unfoldable classes taken from markup when not mobile', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar sidebar-narrow sidebar-narrow-unfoldable"></dialog>'
      const sidebar = new Sidebar('.sidebar')

      sidebar.reset()

      expect(sidebar._element.classList.contains('sidebar-narrow')).toBeFalse()
      expect(sidebar._element.classList.contains('sidebar-narrow-unfoldable')).toBeFalse()
    })

    it('should not reset when mobile', () => {
      fixtureEl.innerHTML = `<dialog class="sidebar sidebar-narrow" style="${MOBILE}"></dialog>`
      const sidebar = new Sidebar('.sidebar')

      sidebar.reset()

      expect(sidebar._element.classList.contains('sidebar-narrow')).toBeTrue()
    })
  })

  describe('toggleNarrow', () => {
    it('should alternate the narrow class', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebar = new Sidebar('.sidebar')

      sidebar.toggleNarrow()

      expect(sidebar._element.classList.contains('sidebar-narrow')).toBeTrue()

      sidebar.toggleNarrow()

      expect(sidebar._element.classList.contains('sidebar-narrow')).toBeFalse()
    })
  })

  describe('toggleUnfoldable', () => {
    it('should alternate the unfoldable class', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebar = new Sidebar('.sidebar')

      sidebar.toggleUnfoldable()

      expect(sidebar._element.classList.contains('sidebar-narrow-unfoldable')).toBeTrue()

      sidebar.toggleUnfoldable()

      expect(sidebar._element.classList.contains('sidebar-narrow-unfoldable')).toBeFalse()
    })
  })

  describe('data-coreui-toggle', () => {
    it('should toggle narrow and prevent the default on a narrow toggler', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"><button type="button" data-coreui-toggle="narrow"><span>Narrow</span></button></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })

      sidebarEl.querySelector('span').dispatchEvent(event)

      expect(sidebarEl.classList.contains('sidebar-narrow')).toBeTrue()
      expect(event.defaultPrevented).toBeTrue()
    })

    it('should toggle unfoldable and prevent the default on an unfoldable toggler', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"><button type="button" data-coreui-toggle="unfoldable"></button></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })

      sidebarEl.querySelector('button').dispatchEvent(event)

      expect(sidebarEl.classList.contains('sidebar-narrow-unfoldable')).toBeTrue()
      expect(event.defaultPrevented).toBeTrue()
    })

    it('should leave the default of other togglers inside the sidebar alone', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"><a href="#" data-coreui-toggle="tooltip">Link</a></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })

      sidebarEl.querySelector('a').addEventListener('click', clickEvent => {
        expect(clickEvent.defaultPrevented).toBeFalse()
        clickEvent.preventDefault()
      })
      sidebarEl.querySelector('a').dispatchEvent(event)

      expect(sidebarEl.classList.contains('sidebar-narrow')).toBeFalse()
      expect(sidebarEl.classList.contains('sidebar-narrow-unfoldable')).toBeFalse()
    })
  })

  describe('legacy markup', () => {
    const LEGACY = '<div class="sidebar sidebar-dark border-end" id="legacySidebar" data-coreui-theme="dark" style="--cui-sidebar-width: 13rem"><ul class="sidebar-nav"></ul></div>'

    const expectMigrated = dialogEl => {
      expect(dialogEl).toBeInstanceOf(HTMLDialogElement)
      expect(dialogEl.parentElement).toBe(fixtureEl)
      expect(dialogEl.id).toBe('legacySidebar')
      expect(dialogEl.getAttribute('data-coreui-theme')).toBe('dark')
      expect([...dialogEl.classList]).toEqual(['sidebar', 'sidebar-dark', 'border-end'])
      expect(dialogEl.style.getPropertyValue('--cui-sidebar-width').trim()).toBe('13rem')
      expect(dialogEl.querySelector('.sidebar-nav')).not.toBeNull()
      expect(fixtureEl.querySelector('div.sidebar')).toBeNull()
    }

    it('should replace a v5 <div> with a <dialog> and warn', () => {
      fixtureEl.innerHTML = LEGACY
      const spyWarn = spyOn(console, 'warn')
      const sidebar = new Sidebar(fixtureEl.querySelector('#legacySidebar'))

      expectMigrated(sidebar._element)
      expect(Sidebar.getInstance(sidebar._element)).toBe(sidebar)
      expect(spyWarn).toHaveBeenCalledTimes(1)
    })

    it('should replace a v5 <div> through the data api', async () => {
      fixtureEl.innerHTML = LEGACY
      const spyWarn = spyOn(console, 'warn')

      window.dispatchEvent(new Event('load'))
      const dialogEl = fixtureEl.querySelector('#legacySidebar')

      expectMigrated(dialogEl)
      expect(Sidebar.getInstance(dialogEl)).toBeInstanceOf(Sidebar)
      expect(spyWarn).toHaveBeenCalledTimes(1)
    })
  })

  describe('dispose', () => {
    it('should drop its window resize listener', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebar = new Sidebar('.sidebar')

      sidebar.dispose()

      const original = Sidebar.prototype._isOverlay
      let calledOnDisposedInstance = false
      Sidebar.prototype._isOverlay = function (...args) {
        if (this === sidebar) {
          calledOnDisposedInstance = true
        }

        return original.apply(this, args)
      }

      try {
        window.dispatchEvent(new Event('resize'))
      } finally {
        Sidebar.prototype._isOverlay = original
      }

      expect(calledOnDisposedInstance).toBeFalse()
    })

    it('should close an open dialog, restore page scroll and drop the instance', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()

      expect(isScrollLocked()).toBeTrue()

      sidebar.dispose()

      expect(sidebarEl.open).toBeFalse()
      expect(isScrollLocked()).toBeFalse()
      expect(Sidebar.getInstance(sidebarEl)).toBeNull()
    })

    it('should restore page scroll when disposed after the viewport stopped being mobile', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()
      sidebarEl.style.removeProperty('--cui-is-mobile')
      sidebar.dispose()

      expect(isScrollLocked()).toBeFalse()
    })

    it('should keep the window load data api handler', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)
      const spyGetOrCreate = spyOn(Sidebar, 'getOrCreateInstance')

      sidebar.dispose()
      window.dispatchEvent(new Event('load'))

      expect(spyGetOrCreate).toHaveBeenCalledWith(sidebarEl)
    })
  })

  describe('jQueryInterface', () => {
    it('should create instance when jQuery is present', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      jQueryMock.fn.sidebar = Sidebar.jQueryInterface
      jQueryMock.elements = [sidebarEl]

      jQueryMock.fn.sidebar.call(jQueryMock)

      expect(Sidebar.getInstance(sidebarEl)).toBeInstanceOf(Sidebar)
    })

    it('should call a method by its name', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const spy = spyOn(new Sidebar(sidebarEl), 'show')

      jQueryMock.fn.sidebar = Sidebar.jQueryInterface
      jQueryMock.elements = [sidebarEl]
      jQueryMock.fn.sidebar.call(jQueryMock, 'show')

      expect(spy).toHaveBeenCalled()
    })

    it('should pass the related target to show and toggle', () => {
      fixtureEl.innerHTML = '<button type="button"></button><dialog class="sidebar"></dialog>'
      const button = fixtureEl.querySelector('button')
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      jQueryMock.fn.sidebar = Sidebar.jQueryInterface
      jQueryMock.elements = [sidebarEl]

      for (const method of ['show', 'toggle']) {
        const spy = spyOn(sidebar, method)
        jQueryMock.fn.sidebar.call(jQueryMock, method, button)

        expect(spy).toHaveBeenCalledWith(button)
      }
    })

    it('should throw an error on an undefined method', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar"></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      jQueryMock.fn.sidebar = Sidebar.jQueryInterface
      jQueryMock.elements = [sidebarEl]

      expect(() => {
        jQueryMock.fn.sidebar.call(jQueryMock, 'noMethod')
      }).toThrowError(TypeError, 'No method named "noMethod"')
    })
  })

  describe('Data API', () => {
    it('should initialize every .sidebar on window load', () => {
      fixtureEl.innerHTML = '<dialog class="sidebar" id="first"></dialog><dialog class="sidebar" id="second"></dialog>'

      window.dispatchEvent(new Event('load'))

      expect(Sidebar.getInstance('#first')).toBeInstanceOf(Sidebar)
      expect(Sidebar.getInstance('#second')).toBeInstanceOf(Sidebar)
    })

    it('should open the targeted sidebar modally on mobile and return the focus to the trigger', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" data-coreui-toggle="sidebar" data-coreui-target="#sidebar">Open</button>',
        `<dialog class="sidebar" id="sidebar" style="${MOBILE}"><button type="button">Close</button></dialog>`
      ].join('')
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const trigger = fixtureEl.querySelector('[data-coreui-toggle="sidebar"]')
      const shown = eventWithin(sidebarEl, 'shown.coreui.sidebar')

      document.activeElement?.blur()
      trigger.click()

      expect(await shown).toBeTrue()
      expect(sidebarEl.matches(':modal')).toBeTrue()
      expect(sidebarEl.contains(document.activeElement)).toBeTrue()

      await Sidebar.getInstance(sidebarEl).hide()

      expect(document.activeElement).toBe(trigger)
    })

    it('should toggle the hide class of the targeted sidebar on desktop', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" data-coreui-toggle="sidebar" data-coreui-target="#sidebar">Toggle</button>',
        '<dialog class="sidebar" id="sidebar"></dialog>'
      ].join('')
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const trigger = fixtureEl.querySelector('[data-coreui-toggle="sidebar"]')
      const hidden = eventWithin(sidebarEl, 'hidden.coreui.sidebar')

      trigger.click()

      expect(await hidden).toBeTrue()
      expect(sidebarEl.classList.contains('hide')).toBeTrue()
      expect(sidebarEl.open).toBeFalse()

      const shown = eventWithin(sidebarEl, 'shown.coreui.sidebar')

      trigger.click()

      expect(await shown).toBeTrue()
      expect(sidebarEl.classList.contains('hide')).toBeFalse()
    })

    it('should prevent the default of a link trigger', () => {
      fixtureEl.innerHTML = [
        '<a href="#sidebar" data-coreui-toggle="sidebar">Toggle</a>',
        '<dialog class="sidebar" id="sidebar"></dialog>'
      ].join('')
      const trigger = fixtureEl.querySelector('a')
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })

      trigger.dispatchEvent(event)

      expect(event.defaultPrevented).toBeTrue()
    })

    it('should ignore a disabled trigger', () => {
      fixtureEl.innerHTML = [
        '<a href="#sidebar" class="disabled" data-coreui-toggle="sidebar">Toggle</a>',
        '<dialog class="sidebar" id="sidebar"></dialog>'
      ].join('')
      const spyToggle = spyOn(Sidebar.prototype, 'toggle')

      fixtureEl.querySelector('a').click()

      expect(spyToggle).not.toHaveBeenCalled()
    })

    it('should toggle from a click on an element inside the trigger', () => {
      fixtureEl.innerHTML = [
        '<button type="button" data-coreui-toggle="sidebar" data-coreui-target="#sidebar"><span>Toggle</span></button>',
        '<dialog class="sidebar" id="sidebar"></dialog>'
      ].join('')
      const trigger = fixtureEl.querySelector('button')
      const spyToggle = spyOn(Sidebar.prototype, 'toggle')

      fixtureEl.querySelector('span').click()

      expect(spyToggle).toHaveBeenCalledWith(trigger)
    })

    it('should ignore a trigger without a target', () => {
      fixtureEl.innerHTML = '<button type="button" data-coreui-toggle="sidebar" data-coreui-target="#missing">Toggle</button>'
      const spyToggle = spyOn(Sidebar.prototype, 'toggle')

      fixtureEl.querySelector('button').click()

      expect(spyToggle).not.toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    const settle = () => new Promise(resolve => {
      setTimeout(resolve, 20)
    })

    it('should not collapse a docked sidebar on Escape', async () => {
      fixtureEl.innerHTML = '<dialog class="sidebar" style="display: block"><a class="nav-link" href="#">Link</a></dialog>'
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      // eslint-disable-next-line no-new
      new Sidebar(sidebarEl)
      const events = recordEvents(sidebarEl)
      const link = sidebarEl.querySelector('.nav-link')

      link.focus()
      expect(document.activeElement).toBe(link)
      await userEvent.keyboard('{Escape}')
      await settle()

      expect(sidebarEl.classList.contains('hide')).toBeFalse()
      expect(events).toEqual([])
    })

    it('should close an open overlaid sidebar when the viewport becomes mobile and return focus to the opener', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="trigger">Open</button>',
        '<dialog class="sidebar sidebar-overlaid" style="display: block"><a class="nav-link" href="#">Link</a></dialog>'
      ].join('')
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const trigger = fixtureEl.querySelector('#trigger')
      const sidebar = new Sidebar(sidebarEl)

      trigger.focus()
      await sidebar.show(trigger)
      sidebarEl.querySelector('.nav-link').focus()

      sidebarEl.style.setProperty('--cui-is-mobile', 'true')
      window.dispatchEvent(new Event('resize'))
      await settle()

      expect(sidebarEl.open).toBeFalse()
      expect(isScrollLocked()).toBeFalse()
      expect(document.activeElement).toBe(trigger)
    })

    it('should return focus to the opener when the widened sidebar stays hidden in the layout', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="trigger">Open</button>',
        `<dialog class="sidebar hide" style="${MOBILE}; display: block"><a class="nav-link" href="#">Link</a></dialog>`
      ].join('')
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const trigger = fixtureEl.querySelector('#trigger')
      const sidebar = new Sidebar(sidebarEl)

      trigger.focus()
      await sidebar.show(trigger)
      sidebarEl.querySelector('.nav-link').focus()

      sidebarEl.style.removeProperty('--cui-is-mobile')
      window.dispatchEvent(new Event('resize'))
      await settle()

      expect(sidebarEl.open).toBeFalse()
      expect(document.activeElement).toBe(trigger)
    })

    it('should keep animating later closes when a page prevents the threshold close', async () => {
      fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}"></dialog>`
      const sidebarEl = fixtureEl.querySelector('.sidebar')
      const sidebar = new Sidebar(sidebarEl)

      await sidebar.show()
      const prevent = event => event.preventDefault()
      sidebarEl.addEventListener('hide.coreui.sidebar', prevent)

      sidebarEl.style.removeProperty('--cui-is-mobile')
      window.dispatchEvent(new Event('resize'))

      expect(sidebarEl.open).toBeTrue()
      expect(sidebar._isAnimated()).toBeTrue()

      sidebarEl.removeEventListener('hide.coreui.sidebar', prevent)
    })

    for (const [name, html, init] of [
      ['a disabled link', '<a class="nav-link disabled" href="#">Link</a>', {}],
      ['a link opened in a new tab', '<a class="nav-link" href="#">Link</a>', { ctrlKey: true }],
      ['a middle click', '<a class="nav-link" href="#">Link</a>', { button: 1 }]
    ]) {
      it(`should stay open on ${name}`, async () => {
        fixtureEl.innerHTML = `<dialog class="sidebar" style="${MOBILE}">${html}</dialog>`
        const sidebarEl = fixtureEl.querySelector('.sidebar')
        const sidebar = new Sidebar(sidebarEl)
        await sidebar.show()
        const events = recordEvents(sidebarEl)

        sidebarEl.querySelector('.nav-link').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))

        expect(events).toEqual([])
        expect(sidebarEl.open).toBeTrue()
      })
    }

    it('should resolve a reference to a replaced legacy sidebar to the same instance', () => {
      spyOn(console, 'warn')
      fixtureEl.innerHTML = '<div class="sidebar" id="legacy"></div>'
      const legacyEl = fixtureEl.querySelector('#legacy')
      const sidebar = new Sidebar(legacyEl)

      expect(Sidebar.getInstance(legacyEl)).toBe(sidebar)
      expect(Sidebar.getOrCreateInstance(legacyEl)).toBe(sidebar)
      expect(console.warn).toHaveBeenCalledTimes(1)
    })
  })
})
