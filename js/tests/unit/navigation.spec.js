import Navigation from '../../src/navigation.js'
import Data from '../../src/dom/data.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

describe('Navigation', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  it('should take care of element either passed as a CSS selector or DOM element', () => {
    fixtureEl.innerHTML = '<nav data-coreui-navigation></nav>'

    const navEl = fixtureEl.querySelector('nav')
    const navigationBySelector = new Navigation('nav')
    expect(navigationBySelector._element).toEqual(navEl)

    const navigationByElement = new Navigation(navEl)
    expect(navigationByElement._element).toEqual(navEl)
  })

  it('should return version', () => {
    expect(Navigation.VERSION).toEqual(jasmine.any(String))
  })

  describe('Constructor', () => {
    it('should set default config', () => {
      fixtureEl.innerHTML = '<nav data-coreui-navigation></nav>'
      const navEl = fixtureEl.querySelector('nav')
      const navigation = new Navigation(navEl) // eslint-disable-line no-unused-vars

      expect(Navigation.Default.activeLinksExact).toBe(true)
      expect(Navigation.Default.groupsAutoCollapse).toBe(true)
    })

    it('should throw a TypeError when groupsAutoCollapse is a string', () => {
      fixtureEl.innerHTML = '<ul class="sidebar-nav" data-coreui-groups-auto-collapse="False"></ul>'

      expect(() => new Navigation(fixtureEl.querySelector('ul'))).toThrowError('NAVIGATION: Option "groupsAutoCollapse" provided type "string" but expected type "boolean".')
    })

    it('should merge custom config with default', () => {
      fixtureEl.innerHTML = '<nav data-coreui-navigation></nav>'
      const navEl = fixtureEl.querySelector('nav')
      const customConfig = {
        activeLinksExact: false,
        groupsAutoCollapse: false
      }
      const navigation = new Navigation(navEl, customConfig)

      expect(navigation._config.activeLinksExact).toBe(false)
      expect(navigation._config.groupsAutoCollapse).toBe(false)
    })

    it('should call _setActiveLink on initialization', () => {
      fixtureEl.innerHTML = `
        <nav data-coreui-navigation>
          <a class="nav-link" href="${window.location.href}">Active Link</a>
        </nav>
      `
      const navEl = fixtureEl.querySelector('nav')
      spyOn(Navigation.prototype, '_setActiveLink')

      const navigation = new Navigation(navEl) // eslint-disable-line no-unused-vars

      expect(Navigation.prototype._setActiveLink).toHaveBeenCalled()
    })

    it('should add event listeners on initialization', () => {
      fixtureEl.innerHTML = '<nav data-coreui-navigation></nav>'
      const navEl = fixtureEl.querySelector('nav')
      spyOn(Navigation.prototype, '_addEventListeners')

      const navigation = new Navigation(navEl) // eslint-disable-line no-unused-vars

      expect(Navigation.prototype._addEventListeners).toHaveBeenCalled()
    })
  })

  describe('Data API', () => {
    it('should initialize navigation on elements with data-coreui-navigation', () => {
      fixtureEl.innerHTML = '<nav data-coreui-navigation></nav>'
      const navEl = fixtureEl.querySelector('nav')
      spyOn(Navigation, 'getOrCreateInstance')

      const loadEvent = new Event('load')
      window.dispatchEvent(loadEvent)

      expect(Navigation.getOrCreateInstance).toHaveBeenCalledWith(navEl)
    })
  })

  describe('Static methods', () => {
    describe('jQueryInterface', () => {
      it('should create instance when jQuery is present', () => {
        fixtureEl.innerHTML = '<nav data-coreui-navigation></nav>'
        const navEl = fixtureEl.querySelector('nav')
        jQueryMock.fn.navigation = Navigation.jQueryInterface
        jQueryMock.elements = [navEl]

        jQueryMock.fn.navigation.call(jQueryMock)

        expect(Navigation.getInstance(navEl)).toBeInstanceOf(Navigation)
      })
    })
  })

  describe('_setActiveLink', () => {
    it('should call _setActiveLink during initialization', () => {
      fixtureEl.innerHTML = '<nav data-coreui-navigation></nav>'
      const navEl = fixtureEl.querySelector('nav')
      spyOn(Navigation.prototype, '_setActiveLink')

      const navigation = new Navigation(navEl) // eslint-disable-line no-unused-vars

      expect(Navigation.prototype._setActiveLink).toHaveBeenCalled()
    })

    it('should add active class to partial matching links when activeLinksExact is false', () => {
      // Give the page a real path for the duration of the test, so the link
      // can be a genuine prefix of it — the runner's own URL is just the bare
      // origin, which an anchor would normalise away.
      const originalUrl = window.location.href
      window.history.replaceState({}, '', '/context/child')

      try {
        const currentUrlBase = `${window.location.origin}/context`
        fixtureEl.innerHTML = `
          <nav data-coreui-navigation>
            <a class="nav-link" href="${currentUrlBase}">Partial Match</a>
            <a class="nav-link" href="${window.location.origin}/definitely-no-match">No Match</a>
          </nav>
        `
        const navEl = fixtureEl.querySelector('nav')
        const partialLink = navEl.querySelector(`a[href="${currentUrlBase}"]`)
        const noMatchLink = navEl.querySelector(`a[href="${window.location.origin}/definitely-no-match"]`)

        const navigation = new Navigation(navEl, { activeLinksExact: false }) // eslint-disable-line no-unused-vars

        expect(partialLink.classList.contains('active')).toBe(true)
        expect(noMatchLink.classList.contains('active')).toBe(false)
      } finally {
        window.history.replaceState({}, '', originalUrl)
      }
    })

    for (const activeLinksExact of [true, false]) {
      it(`should give every active link aria-current when activeLinksExact is ${activeLinksExact}`, () => {
        const originalUrl = window.location.href
        window.history.replaceState({}, '', '/context/child?tab=2#section')

        try {
          const { origin } = window.location
          fixtureEl.innerHTML = `
            <nav data-coreui-navigation>
              <a class="nav-link" href="${origin}/context">Section</a>
              <a class="nav-link" href="${origin}/context/child">Page</a>
              <a class="nav-link" href="${origin}/other">Other</a>
            </nav>
          `
          const [sectionLink, pageLink, otherLink] = fixtureEl.querySelectorAll('a')

          new Navigation(fixtureEl.querySelector('nav'), { activeLinksExact }) // eslint-disable-line no-new

          expect(pageLink.classList.contains('active')).toBe(true)
          expect(pageLink.getAttribute('aria-current')).toBe('page')
          expect(sectionLink.classList.contains('active')).toBe(!activeLinksExact)
          expect(sectionLink.getAttribute('aria-current')).toBe(activeLinksExact ? null : 'page')
          expect(otherLink.hasAttribute('aria-current')).toBe(false)
        } finally {
          window.history.replaceState({}, '', originalUrl)
        }
      })
    }

    for (const activeLinksExact of [true, false]) {
      it(`should leave a link without href inactive when activeLinksExact is ${activeLinksExact}`, () => {
        fixtureEl.innerHTML = `
          <nav data-coreui-navigation>
            <a class="nav-link disabled" aria-disabled="true">Disabled</a>
          </nav>
        `
        const link = fixtureEl.querySelector('a')

        new Navigation(fixtureEl.querySelector('nav'), { activeLinksExact }) // eslint-disable-line no-new

        expect(link.classList.contains('active')).toBe(false)
        expect(link.hasAttribute('aria-current')).toBe(false)
      })
    }

    it('should skip nav-group-toggle elements', () => {
      const currentUrl = window.location.href
      fixtureEl.innerHTML = `
        <nav data-coreui-navigation>
          <a class="nav-link nav-group-toggle" href="${currentUrl}">Toggle</a>
        </nav>
      `
      const navEl = fixtureEl.querySelector('nav')
      const toggleLink = navEl.querySelector('a')

      const navigation = new Navigation(navEl, { activeLinksExact: true }) // eslint-disable-line no-unused-vars

      expect(toggleLink.classList.contains('active')).toBe(false)
      expect(toggleLink.hasAttribute('aria-current')).toBe(false)
    })
  })

  describe('Parent group handling', () => {
    it('should process parent groups during initialization', () => {
      fixtureEl.innerHTML = `
        <nav data-coreui-navigation>
          <div class="nav-group">
            <div class="nav-group">
              <a class="nav-link" href="/some/path">Link</a>
            </div>
          </div>
        </nav>
      `
      const navEl = fixtureEl.querySelector('nav')

      // Just test that navigation initializes without errors with nested groups
      expect(() => {
        const navigation = new Navigation(navEl) // eslint-disable-line no-unused-vars
      }).not.toThrow()
    })
  })

  describe('Event handling', () => {
    for (const [value, othersOpen] of [['true', false], ['false', true]]) {
      it(`should ${othersOpen ? 'leave the other group open' : 'close the other group'} with data-coreui-groups-auto-collapse="${value}"`, () => {
        fixtureEl.innerHTML = `
          <nav data-coreui-navigation data-coreui-groups-auto-collapse="${value}">
            <div class="nav-group">
              <a class="nav-group-toggle">First</a>
              <div class="nav-group-items">Items</div>
            </div>
            <div class="nav-group">
              <a class="nav-group-toggle">Second</a>
              <div class="nav-group-items">Items</div>
            </div>
          </nav>
        `
        const navEl = fixtureEl.querySelector('nav')
        const navigation = new Navigation(navEl) // eslint-disable-line no-unused-vars
        const [first, second] = navEl.querySelectorAll('.nav-group')

        first.querySelector('.nav-group-toggle').click()
        second.querySelector('.nav-group-toggle').click()

        expect(second.classList.contains('show')).toBe(true)
        expect(first.classList.contains('show')).toBe(othersOpen)
      })
    }

    it('should handle nav-group-toggle clicks', () => {
      fixtureEl.innerHTML = `
        <nav data-coreui-navigation>
          <div class="nav-group">
            <a class="nav-group-toggle">Toggle</a>
            <div class="nav-group-items">Items</div>
          </div>
        </nav>
      `
      const navEl = fixtureEl.querySelector('nav')
      const navigation = new Navigation(navEl) // eslint-disable-line no-unused-vars
      const group = navEl.querySelector('.nav-group')
      const toggle = navEl.querySelector('.nav-group-toggle')

      toggle.click()

      expect(group.classList.contains('show')).toBe(true)
      expect(toggle.getAttribute('aria-expanded')).toBe('true')

      toggle.click()

      expect(toggle.getAttribute('aria-expanded')).toBe('false')
    })
  })

  describe('nav group transition', () => {
    it('should keep the second toggle animating until its own transition ends', async () => {
      fixtureEl.innerHTML = `
        <nav data-coreui-navigation>
          <div class="nav-group">
            <a class="nav-group-toggle">Toggle</a>
            <div class="nav-group-items" style="transition: height .1s">Items</div>
          </div>
        </nav>
      `
      const navEl = fixtureEl.querySelector('nav')
      const navigation = new Navigation(navEl) // eslint-disable-line no-unused-vars
      const toggle = navEl.querySelector('.nav-group-toggle')
      const items = navEl.querySelector('.nav-group-items')
      const sleep = ms => new Promise(resolve => {
        setTimeout(resolve, ms)
      })

      toggle.click()
      await sleep(50)
      toggle.click()
      await sleep(70)

      expect(items).toHaveClass('collapsing')

      await sleep(150)

      expect(items).not.toHaveClass('collapsing')
    })
  })

  describe('Constants and getters', () => {
    it('should have correct NAME', () => {
      expect(Navigation.NAME).toBe('navigation')
    })

    it('should have correct DATA_KEY', () => {
      expect(Navigation.DATA_KEY).toBe('coreui.navigation')
    })

    it('should have correct Default config', () => {
      expect(Navigation.Default).toEqual({
        activeLinksExact: true,
        groupsAutoCollapse: true
      })
    })

    it('should have correct DefaultType', () => {
      expect(Navigation.DefaultType).toEqual({
        activeLinksExact: 'boolean',
        groupsAutoCollapse: 'boolean'
      })
    })
  })

  describe('dispose', () => {
    it('should leave no instance behind for an element passed as a selector', () => {
      fixtureEl.innerHTML = '<nav id="nav" data-coreui-navigation></nav>'
      const navigation = new Navigation('#nav')

      navigation.dispose()

      expect(Navigation.getInstance('#nav')).toBeNull()
      expect(Data.get('#nav', 'coreui.navigation')).toBeNull()
    })
  })
})
