import { userEvent } from 'vitest/browser'
import Data from '../../src/dom/data.js'
import EventHandler from '../../src/dom/event-handler.js'
import Drawer from '../../src/drawer.js'
import Popover from '../../src/popover.js'
import Tooltip from '../../src/tooltip.js'
import { isVisible } from '../../src/util/index.js'
import {
  clearBodyAndDocument, clearFixture, createEvent, getFixture, jQueryMock
} from '../helpers/fixture.js'

const frames = count => new Promise(resolve => {
  const step = () => (count-- > 0 ? requestAnimationFrame(step) : resolve())
  step()
})

const eventWithin = (element, name, timeout) => new Promise(resolve => {
  const timer = setTimeout(() => resolve(false), timeout)
  element.addEventListener(name, () => {
    clearTimeout(timer)
    resolve(true)
  }, { once: true })
})

describe('Drawer', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
    document.documentElement.classList.remove('dialog-open')
    clearBodyAndDocument()

    for (const dialog of document.querySelectorAll('dialog[open]')) {
      dialog.close()
    }
  })

  beforeEach(() => {
    clearBodyAndDocument()
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Drawer.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(Drawer.Default).toEqual(jasmine.any(Object))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Drawer.DATA_KEY).toEqual('coreui.drawer')
    })
  })

  describe('constructor', () => {
    it('should call hide when a element with data-coreui-dismiss="drawer" is clicked', () => {
      fixtureEl.innerHTML = [
        '<dialog class="drawer">',
        '  <a href="#" data-coreui-dismiss="drawer">Close</a>',
        '</dialog>'
      ].join('')

      const drawerEl = fixtureEl.querySelector('.drawer')
      const closeEl = fixtureEl.querySelector('a')
      const drawer = new Drawer(drawerEl)

      const spy = spyOn(drawer, 'hide')

      closeEl.click()

      expect(drawer._config.keyboard).toBeTrue()
      expect(spy).toHaveBeenCalled()
    })

    it('should call hide on a responsive drawer without an explicit data-coreui-target', () => {
      fixtureEl.innerHTML = [
        '<dialog class="drawer-lg drawer-end">',
        '  <button type="button" data-coreui-dismiss="drawer">Close</button>',
        '</dialog>'
      ].join('')

      const drawerEl = fixtureEl.querySelector('dialog')
      const closeEl = fixtureEl.querySelector('button')
      const drawer = new Drawer(drawerEl)

      const spy = spyOn(drawer, 'hide')

      closeEl.click()

      expect(spy).toHaveBeenCalled()
    })

    it('should hide if esc is pressed (non-modal via keydown)', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl, { scroll: true, backdrop: false })

        const spy = spyOn(drawer, 'hide').and.callThrough()

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          const keyDownEsc = createEvent('keydown')
          keyDownEsc.key = 'Escape'
          drawerEl.dispatchEvent(keyDownEsc)

          setTimeout(() => {
            expect(spy).toHaveBeenCalled()
            resolve()
          }, 10)
        })

        drawer.show()
      })
    })

    it('should hide if cancel event fires (modal mode)', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl)

        const spy = spyOn(drawer, 'hide').and.callThrough()

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          const cancelEvent = createEvent('cancel', { cancelable: true })
          drawerEl.dispatchEvent(cancelEvent)

          setTimeout(() => {
            expect(spy).toHaveBeenCalled()
            resolve()
          }, 10)
        })

        drawer.show()
      })
    })

    it('should not hide if esc is not pressed', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl, { scroll: true, backdrop: false })

        const spy = spyOn(drawer, 'hide')

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          const keydownTab = createEvent('keydown')
          keydownTab.key = 'Tab'
          drawerEl.dispatchEvent(keydownTab)

          setTimeout(() => {
            expect(spy).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        drawer.show()
      })
    })

    it('should not hide if esc is pressed but with keyboard = false', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl, { keyboard: false })

        const spy = spyOn(drawer, 'hide')
        const hidePreventedSpy = jasmine.createSpy('hidePrevented')
        drawerEl.addEventListener('hidePrevented.coreui.drawer', hidePreventedSpy)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(drawer._config.keyboard).toBeFalse()
          const cancelEvent = createEvent('cancel', { cancelable: true })
          drawerEl.dispatchEvent(cancelEvent)

          setTimeout(() => {
            expect(hidePreventedSpy).toHaveBeenCalled()
            expect(spy).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        drawer.show()
      })
    })

    it('should stay open on every Escape with keyboard = false', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer drawer-instant"><button type="button">Inside</button></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl, { keyboard: false })
      const hidePrevented = jasmine.createSpy('hidePrevented')
      const hidden = jasmine.createSpy('hidden')
      drawerEl.addEventListener('hidePrevented.coreui.drawer', hidePrevented)
      drawerEl.addEventListener('hidden.coreui.drawer', hidden)

      drawer.show()
      drawerEl.querySelector('button').focus()

      await userEvent.keyboard('{Escape}{Escape}{Escape}')

      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(drawerEl.open).toBeTrue()
      expect(hidePrevented).toHaveBeenCalledTimes(3)
      expect(hidden).not.toHaveBeenCalled()
    })

    it('should not hide if user clicks on static backdrop', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl, { backdrop: 'static' })

        const spyHide = spyOn(drawer, 'hide')
        const hidePreventedSpy = jasmine.createSpy('hidePrevented')
        drawerEl.addEventListener('hidePrevented.coreui.drawer', hidePreventedSpy)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          // Click on dialog element itself (backdrop area)
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: drawerEl })
          drawerEl.dispatchEvent(clickEvent)

          setTimeout(() => {
            expect(hidePreventedSpy).toHaveBeenCalled()
            expect(spyHide).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        drawer.show()
      })
    })

    it('should call `hide` on resize, if element\'s position is not fixed any more', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer-lg"></dialog>'

        const drawerEl = fixtureEl.querySelector('dialog')
        const drawer = new Drawer(drawerEl)

        const spy = spyOn(drawer, 'hide').and.callThrough()

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          // Override computed position to non-fixed so resize handler triggers hide
          drawerEl.style.position = 'static'

          const resizeEvent = createEvent('resize')
          window.dispatchEvent(resizeEvent)
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        drawer.show()
      })
    })

    it('should not hide a plain `.drawer` on resize, since only a responsive variant lays out inline', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer drawer-end drawer-instant"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')
      await new Drawer(drawerEl).show()
      drawerEl.style.position = 'static'

      window.dispatchEvent(createEvent('resize'))
      await frames(2)

      expect(drawerEl.open).toBeTrue()
    })

    it('should hide a drawer of a custom breakpoint on resize when its position is not fixed', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer-3xl drawer-end drawer-instant"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')
      const drawer = new Drawer(drawerEl)
      await drawer.show()
      const spy = spyOn(drawer, 'hide').and.callThrough()
      drawerEl.style.position = 'static'

      window.dispatchEvent(createEvent('resize'))

      expect(spy).toHaveBeenCalled()
    })

    it('should hide a drawer when its expanding navbar widens without a window resize', async () => {
      fixtureEl.innerHTML = [
        '<nav class="navbar navbar-expand-md" style="width: 100px">',
        '  <dialog class="drawer drawer-end drawer-instant" style="position: fixed"></dialog>',
        '</nav>'
      ].join('')

      const navbarEl = fixtureEl.querySelector('.navbar')
      const drawerEl = fixtureEl.querySelector('dialog')
      await new Drawer(drawerEl).show()
      await frames(2)

      expect(drawerEl.open).toBeTrue()

      drawerEl.style.position = 'static'
      const hidden = eventWithin(drawerEl, 'hidden.coreui.drawer', 500)
      navbarEl.style.width = '200px'

      expect(await hidden).toBeTrue()
    })

    it('should keep a drawer open when its navbar widens and the drawer stays fixed', async () => {
      fixtureEl.innerHTML = [
        '<nav class="navbar navbar-expand-md" style="width: 100px">',
        '  <dialog class="drawer drawer-end drawer-instant" style="position: fixed"></dialog>',
        '</nav>'
      ].join('')

      const navbarEl = fixtureEl.querySelector('.navbar')
      const drawerEl = fixtureEl.querySelector('dialog')
      await new Drawer(drawerEl).show()
      await frames(2)
      navbarEl.style.width = '200px'
      await frames(3)

      expect(drawerEl.open).toBeTrue()
    })

    it('should observe only a plain drawer in an expanding navbar', () => {
      fixtureEl.innerHTML = [
        '<dialog class="drawer" id="alone"></dialog>',
        '<nav class="navbar"><dialog class="drawer" id="static-navbar"></dialog></nav>',
        '<nav class="navbar navbar-expand-md"><dialog class="drawer-lg" id="responsive"></dialog></nav>',
        '<nav class="navbar navbar-expand-md"><dialog class="drawer" id="expanding"></dialog></nav>'
      ].join('')

      const observed = ['#alone', '#static-navbar', '#responsive', '#expanding']
        .map(selector => new Drawer(fixtureEl.querySelector(selector))._resizeObserver !== null)

      expect(observed).toEqual([false, false, false, true])
    })

    it('should not throw when created without an element', () => {
      expect(() => new Drawer(null)).not.toThrow()
    })

    it('should disconnect the navbar resize observer on dispose', () => {
      fixtureEl.innerHTML = [
        '<nav class="navbar navbar-expand-md">',
        '  <dialog class="drawer"></dialog>',
        '</nav>'
      ].join('')

      const navbarEl = fixtureEl.querySelector('.navbar')
      const drawerEl = fixtureEl.querySelector('dialog')
      const observeSpy = spyOn(ResizeObserver.prototype, 'observe').and.callThrough()
      const drawer = new Drawer(drawerEl)
      const observer = drawer._resizeObserver
      const disconnectSpy = spyOn(observer, 'disconnect').and.callThrough()

      expect(observeSpy).toHaveBeenCalledWith(navbarEl)

      drawer.dispose()

      expect(disconnectSpy).toHaveBeenCalled()
    })

    it('should cancel a pending navbar check on dispose', async () => {
      fixtureEl.innerHTML = [
        '<nav class="navbar navbar-expand-md" style="width: 100px">',
        '  <dialog class="drawer drawer-end drawer-instant" style="position: fixed"></dialog>',
        '</nav>'
      ].join('')

      const navbarEl = fixtureEl.querySelector('.navbar')
      const drawer = new Drawer(fixtureEl.querySelector('dialog'))
      await drawer.show()
      await frames(2)
      const cancelSpy = spyOn(window, 'cancelAnimationFrame').and.callThrough()
      navbarEl.style.width = '200px'

      await new Promise(resolve => {
        const poll = () => (drawer._resizeFrame === null ? setTimeout(poll) : resolve())
        poll()
      })

      const frame = drawer._resizeFrame
      drawer.dispose()
      await frames(2)

      expect(frame).not.toBeNull()
      expect(cancelSpy).toHaveBeenCalledWith(frame)
    })
  })

  describe('config', () => {
    it('should have default values', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl)

      expect(drawer._config.backdrop).toBeTrue()
      expect(drawer._config.keyboard).toBeTrue()
      expect(drawer._config.scroll).toBeFalse()
    })

    it('should read data attributes and override default config', () => {
      fixtureEl.innerHTML = '<dialog class="drawer" data-coreui-scroll="true" data-coreui-backdrop="false" data-coreui-keyboard="false"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl)

      expect(drawer._config.backdrop).toBeFalse()
      expect(drawer._config.keyboard).toBeFalse()
      expect(drawer._config.scroll).toBeTrue()
    })

    it('given a config object must override data attributes', () => {
      fixtureEl.innerHTML = '<dialog class="drawer" data-coreui-scroll="true" data-coreui-backdrop="false" data-coreui-keyboard="false"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl, {
        backdrop: true,
        keyboard: true,
        scroll: false
      })
      expect(drawer._config.backdrop).toBeTrue()
      expect(drawer._config.keyboard).toBeTrue()
      expect(drawer._config.scroll).toBeFalse()
    })
  })

  describe('options', () => {
    it('if scroll is enabled, should not add dialog-open class to the root element', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl, { scroll: true, backdrop: false })

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          drawer.hide()
        })
        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          resolve()
        })
        drawer.show()
      })
    })

    it('if scroll is disabled, should add dialog-open class to the root element', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl, { scroll: false })

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
          drawer.hide()
        })
        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })
        drawer.show()
      })
    })

    it('should hide a shown element if user click on backdrop', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('dialog')
        const drawer = new Drawer(drawerEl, { backdrop: true })

        const spy = spyOn(drawer, 'hide').and.callThrough()

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          // Click on dialog element itself (backdrop area)
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: drawerEl })
          drawerEl.dispatchEvent(clickEvent)
        })

        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        drawer.show()
      })
    })

    it('should not respond to backdrop clicks for non-modal drawers (scroll + no backdrop)', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl, {
          scroll: true,
          backdrop: false
        })

        const spy = spyOn(drawer, 'hide')

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          // Click on dialog element itself
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: drawerEl })
          drawerEl.dispatchEvent(clickEvent)

          setTimeout(() => {
            expect(spy).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        drawer.show()
      })
    })
  })

  describe('toggle', () => {
    it('should call show method if drawer is not open', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl)

      const spy = spyOn(drawer, 'show')

      drawer.toggle()

      expect(spy).toHaveBeenCalled()
    })

    it('should call hide method if drawer is open', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(drawerEl.open).toBeTrue()
          const spy = spyOn(drawer, 'hide')

          drawer.toggle()

          expect(spy).toHaveBeenCalled()
          resolve()
        })

        drawer.show()
      })
    })
  })

  describe('show', () => {
    it('should open the dialog element', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'
        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('show.coreui.drawer', () => {
          expect(drawerEl.open).toBeFalse()
        })

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(drawerEl.open).toBeTrue()
          resolve()
        })

        drawer.show()
      })
    })

    it('should do nothing if already open', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')
      const drawer = new Drawer(drawerEl)

      // Manually open the dialog
      drawerEl.showModal()

      const spyTrigger = spyOn(EventHandler, 'trigger')
      drawer.show()

      expect(spyTrigger).not.toHaveBeenCalled()
    })

    it('should show a hidden element', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('dialog')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(drawerEl.open).toBeTrue()
          resolve()
        })

        drawer.show()
      })
    })

    it('should not fire shown when show is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('dialog')
        const drawer = new Drawer(drawerEl)

        const expectEnd = () => {
          setTimeout(() => {
            expect(drawerEl.open).toBeFalse()
            resolve()
          }, 10)
        }

        drawerEl.addEventListener('show.coreui.drawer', event => {
          event.preventDefault()
          expectEnd()
        })

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          reject(new Error('should not fire shown event'))
        })

        drawer.show()
      })
    })

    it('on window load, should call show on a drawer element, if its markup contains open attribute', () => {
      fixtureEl.innerHTML = '<dialog class="drawer" open></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')
      const spy = spyOn(Drawer.prototype, 'show').and.callThrough()

      window.dispatchEvent(createEvent('load'))

      const instance = Drawer.getInstance(drawerEl)
      expect(instance).not.toBeNull()
      expect(spy).toHaveBeenCalled()
    })
  })

  describe('hide', () => {
    it('should close on toggle() while it opens', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer" data-coreui-scroll="true" data-coreui-backdrop="false"><button type="button">Close</button></dialog>'
      const element = fixtureEl.querySelector('dialog')
      const instance = new Drawer(element)
      const events = []
      for (const name of ['shown', 'hide', 'hidden']) {
        element.addEventListener(`${name}.coreui.drawer`, () => events.push(name))
      }

      const shown = instance.show()
      await instance.toggle()
      await shown

      expect(element.open).toBeFalse()
      expect(events).toEqual(['hide', 'hidden'])
    })

    it('should close while it opens and report no shown', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer"><button type="button">Close</button></dialog>'
      const element = fixtureEl.querySelector('dialog')
      const instance = new Drawer(element)
      const events = []
      for (const name of ['shown', 'hide', 'hidden']) {
        element.addEventListener(`${name}.coreui.drawer`, () => events.push(name))
      }

      const shown = instance.show()
      await instance.hide()
      await shown

      expect(element.open).toBeFalse()
      expect(events).toEqual(['hide', 'hidden'])
    })

    it('should close the dialog element', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'
        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          expect(drawerEl.open).toBeFalse()
          resolve()
        })

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          drawer.hide()
        })

        drawer.show()
      })
    })

    it('should do nothing if not open', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const spyTrigger = spyOn(EventHandler, 'trigger')

      const drawerEl = fixtureEl.querySelector('dialog')
      const drawer = new Drawer(drawerEl)

      drawer.hide()
      expect(spyTrigger).not.toHaveBeenCalled()
    })

    it('should hide a shown element', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('dialog')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          drawer.hide()
        })

        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          expect(drawerEl.open).toBeFalse()
          resolve()
        })

        drawer.show()
      })
    })

    it('should not fire hidden when hide is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('dialog')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('hide.coreui.drawer', event => {
          event.preventDefault()
          setTimeout(() => {
            expect(drawerEl.open).toBeTrue()
            resolve()
          }, 10)
        })

        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          reject(new Error('should not fire hidden event'))
        })

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          drawer.hide()
        })

        drawer.show()
      })
    })
  })

  describe('dispose', () => {
    it('should dispose a drawer', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')
      const drawer = new Drawer(drawerEl)

      expect(Drawer.getInstance(drawerEl)).toEqual(drawer)

      const spyOff = spyOn(EventHandler, 'off')

      drawer.dispose()

      expect(Drawer.getInstance(drawerEl)).toBeNull()
      expect(spyOff).toHaveBeenCalled()
    })

    it('should close the drawer and restore body scroll when disposed while open', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('dialog')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(drawerEl.open).toBeTrue()
          expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()

          drawer.dispose()

          expect(drawerEl.open).toBeFalse()
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        drawer.show()
      })
    })

    describe('from a listener of its own event', () => {
      const collectErrors = async callback => {
        const errors = []
        const onError = event => {
          errors.push(event.error ?? event.reason)
          event.preventDefault()
        }

        window.addEventListener('error', onError)
        window.addEventListener('unhandledrejection', onError)

        try {
          await callback()
          await new Promise(resolve => {
            setTimeout(resolve, 20)
          })
        } finally {
          window.removeEventListener('error', onError)
          window.removeEventListener('unhandledrejection', onError)
        }

        return errors
      }

      const settles = promise => Promise.race([
        promise.then(() => true),
        new Promise(resolve => {
          setTimeout(() => resolve(false), 500)
        })
      ])

      const mount = (id = 'target', config = {}) => {
        fixtureEl.insertAdjacentHTML('beforeend', [
          `<button type="button" id="${id}-trigger" data-coreui-toggle="drawer" data-coreui-target="#${id}">Open</button>`,
          `<dialog class="drawer drawer-start" id="${id}">`,
          '<button type="button" class="btn-close" data-coreui-dismiss="drawer" aria-label="Close"></button>',
          '<input type="text">',
          '</dialog>'
        ].join(''))

        const element = fixtureEl.querySelector(`#${id}`)

        return {
          element,
          instance: Drawer.getOrCreateInstance(element, config),
          trigger: fixtureEl.querySelector(`#${id}-trigger`)
        }
      }

      const disposeOn = (target, type, instance) => {
        target.addEventListener(type, () => instance.dispose(), { capture: true, once: true })
      }

      const scrollIsLocked = () => document.documentElement.classList.contains('dialog-open') || document.documentElement.style.overflow !== ''

      it('should not throw from show() when a show listener disposes it', async () => {
        const { element, instance } = mount()

        disposeOn(element, 'show.coreui.drawer', instance)

        expect(await collectErrors(() => instance.show())).toEqual([])
        expect(element.open).toBeFalse()
        expect(scrollIsLocked()).toBeFalse()
      })

      it('should open from its trigger without an error when a show listener disposes it', async () => {
        const { element, instance, trigger } = mount()

        disposeOn(element, 'show.coreui.drawer', instance)

        expect(await collectErrors(() => trigger.click())).toEqual([])
        expect(element.open).toBeFalse()
      })

      it('should close from the dismiss button without an error when a hide listener disposes it', async () => {
        const { element, instance } = mount()

        await instance.show()
        disposeOn(element, 'hide.coreui.drawer', instance)

        expect(await collectErrors(() => element.querySelector('.btn-close').click())).toEqual([])
        expect(element.open).toBeFalse()
        expect(scrollIsLocked()).toBeFalse()
      })

      it('should not throw from hide() when a hide listener disposes it', async () => {
        const { element, instance } = mount()

        await instance.show()
        disposeOn(element, 'hide.coreui.drawer', instance)

        expect(await collectErrors(() => instance.hide())).toEqual([])
        expect(element.open).toBeFalse()
      })

      for (const type of ['focus', 'focusin']) {
        it(`should release the page scroll when a ${type} listener disposes it while it opens`, async () => {
          const { element, instance } = mount()

          disposeOn(document, type, instance)

          expect(await collectErrors(() => instance.show())).toEqual([])
          expect(element.open).toBeFalse()
          expect(scrollIsLocked()).toBeFalse()

          const next = mount('next')

          expect(await collectErrors(async () => {
            expect(await settles(next.instance.show())).toBeTrue()
            expect(next.element.open).toBeTrue()
            expect(scrollIsLocked()).toBeTrue()
            expect(await settles(next.instance.hide())).toBeTrue()
          })).toEqual([])
          expect(next.element.open).toBeFalse()
          expect(scrollIsLocked()).toBeFalse()
        })
      }
    })
  })

  describe('data-api', () => {
    it('should not prevent event for input', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<input type="checkbox" data-coreui-toggle="drawer" data-coreui-target="#drawerdiv1">',
          '<dialog id="drawerdiv1" class="drawer"></dialog>'
        ].join('')

        const target = fixtureEl.querySelector('input')
        const drawerEl = fixtureEl.querySelector('#drawerdiv1')

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(drawerEl.open).toBeTrue()
          expect(target.checked).toBeTrue()
          resolve()
        })

        target.click()
      })
    })

    it('should not call toggle on disabled elements', () => {
      fixtureEl.innerHTML = [
        '<a href="#" data-coreui-toggle="drawer" data-coreui-target="#drawerdiv1" class="disabled"></a>',
        '<dialog id="drawerdiv1" class="drawer"></dialog>'
      ].join('')

      const target = fixtureEl.querySelector('a')

      const spy = spyOn(Drawer.prototype, 'toggle')

      target.click()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should close the open drawer when another one opens again while it closes', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="toggle-a" data-coreui-toggle="drawer" data-coreui-target="#a">A</button>',
        '<button type="button" id="toggle-b" data-coreui-toggle="drawer" data-coreui-target="#b">B</button>',
        '<dialog id="a" class="drawer" data-coreui-scroll="true" data-coreui-backdrop="false"></dialog>',
        '<dialog id="b" class="drawer" data-coreui-scroll="true" data-coreui-backdrop="false"></dialog>'
      ].join('')
      const [toggleA, toggleB, a, b] = ['#toggle-a', '#toggle-b', '#a', '#b'].map(selector => fixtureEl.querySelector(selector))
      await Drawer.getOrCreateInstance(a).show()

      toggleB.click()
      toggleA.click()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect([a.open, a.classList.contains('hiding'), b.open]).toEqual([true, false, false])
    })

    it('should close on a double click of a toggler inside it', async () => {
      fixtureEl.innerHTML = '<dialog id="panel" class="drawer"><button type="button" data-coreui-toggle="drawer" data-coreui-target="#panel">Close</button></dialog>'
      const drawerEl = fixtureEl.querySelector('dialog')
      await Drawer.getOrCreateInstance(drawerEl).show()

      drawerEl.querySelector('button').click()
      drawerEl.querySelector('button').click()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(drawerEl.open).toBeFalse()
    })

    it('should hide the open drawer when a toggler opens another one', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button id="btn2" data-coreui-toggle="drawer" data-coreui-target="#drawer2"></button>',
          '<dialog id="drawer1" class="drawer"></dialog>',
          '<dialog id="drawer2" class="drawer"></dialog>'
        ].join('')

        const trigger2 = fixtureEl.querySelector('#btn2')
        const drawerEl1 = document.querySelector('#drawer1')
        const drawerEl2 = document.querySelector('#drawer2')
        const drawer1 = new Drawer(drawerEl1)

        drawerEl1.addEventListener('shown.coreui.drawer', () => {
          trigger2.click()
        })
        drawerEl1.addEventListener('hidden.coreui.drawer', () => {
          expect(Drawer.getInstance(drawerEl2)).not.toBeNull()
          resolve()
        })
        drawer1.show()
      })
    })

    it('should keep the open drawer and not open the other when the open one prevents hide', async () => {
      fixtureEl.innerHTML = [
        '<dialog id="a" class="drawer drawer-instant"><button type="button" data-coreui-toggle="drawer" data-coreui-target="#b">B</button></dialog>',
        '<dialog id="b" class="drawer drawer-instant"></dialog>'
      ].join('')
      const [a, b] = ['#a', '#b'].map(selector => fixtureEl.querySelector(selector))
      await Drawer.getOrCreateInstance(a).show()
      a.addEventListener('hide.coreui.drawer', event => event.preventDefault())

      a.querySelector('button').click()
      await frames(2)

      expect([a.open, b.open]).toEqual([true, false])
    })

    it('should keep the open drawer when the other one prevents show', async () => {
      fixtureEl.innerHTML = [
        '<dialog id="a" class="drawer drawer-instant"><button type="button" data-coreui-toggle="drawer" data-coreui-target="#b">B</button></dialog>',
        '<dialog id="b" class="drawer drawer-instant"></dialog>'
      ].join('')
      const [a, b] = ['#a', '#b'].map(selector => fixtureEl.querySelector(selector))
      await Drawer.getOrCreateInstance(a).show()
      b.addEventListener('show.coreui.drawer', event => event.preventDefault())
      const hideSpy = jasmine.createSpy('hide')
      a.addEventListener('hide.coreui.drawer', hideSpy)

      a.querySelector('button').click()
      await frames(2)

      expect([a.open, b.open, a.classList.contains('hiding')]).toEqual([true, false, false])
      expect(hideSpy).not.toHaveBeenCalled()
    })

    it('should switch to the other drawer when neither prevents it', async () => {
      fixtureEl.innerHTML = [
        '<dialog id="a" class="drawer drawer-instant"><button type="button" data-coreui-toggle="drawer" data-coreui-target="#b">B</button></dialog>',
        '<dialog id="b" class="drawer drawer-instant"></dialog>'
      ].join('')
      const [a, b] = ['#a', '#b'].map(selector => fixtureEl.querySelector(selector))
      await Drawer.getOrCreateInstance(a).show()
      const shown = eventWithin(b, 'shown.coreui.drawer', 1000)
      const events = []
      b.addEventListener('show.coreui.drawer', () => events.push('show b'))
      a.addEventListener('hide.coreui.drawer', () => events.push('hide a'))

      a.querySelector('button').click()

      expect(await shown).toBeTrue()
      expect([a.open, b.open]).toEqual([false, true])
      expect(events).toEqual(['show b', 'hide a'])
    })

    it('should close only the toggled drawer when another one is open', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="toggle-b" data-coreui-toggle="drawer" data-coreui-target="#b">B</button>',
        '<dialog id="a" class="drawer drawer-instant" data-coreui-scroll="true" data-coreui-backdrop="false"></dialog>',
        '<dialog id="b" class="drawer drawer-instant" data-coreui-scroll="true" data-coreui-backdrop="false"></dialog>'
      ].join('')
      const [toggleB, a, b] = ['#toggle-b', '#a', '#b'].map(selector => fixtureEl.querySelector(selector))
      await Drawer.getOrCreateInstance(a).show()
      await Drawer.getOrCreateInstance(b).show()

      toggleB.click()
      await frames(2)

      expect([a.open, b.open]).toEqual([true, false])
    })

    it('should not bring a drawer back on a double click of a toggler inside it while another one is open', async () => {
      fixtureEl.innerHTML = [
        '<dialog id="a" class="drawer" data-coreui-scroll="true" data-coreui-backdrop="false"></dialog>',
        '<dialog id="b" class="drawer" data-coreui-scroll="true" data-coreui-backdrop="false"><button type="button" data-coreui-toggle="drawer" data-coreui-target="#b">Close</button></dialog>'
      ].join('')
      const [a, b] = ['#a', '#b'].map(selector => fixtureEl.querySelector(selector))
      await Drawer.getOrCreateInstance(a).show()
      await Drawer.getOrCreateInstance(b).show()
      const hidden = eventWithin(b, 'hidden.coreui.drawer', 1000)

      b.querySelector('button').click()
      b.querySelector('button').click()

      expect(await hidden).toBeTrue()
      expect([a.open, b.open]).toEqual([true, false])
    })

    it('should close a drawer opened in the markup when another one opens', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="toggle-b" data-coreui-toggle="drawer" data-coreui-target="#b">B</button>',
        '<dialog id="a" class="drawer drawer-instant" open></dialog>',
        '<dialog id="b" class="drawer drawer-instant"></dialog>'
      ].join('')
      const [toggleB, a, b] = ['#toggle-b', '#a', '#b'].map(selector => fixtureEl.querySelector(selector))
      const shown = eventWithin(b, 'shown.coreui.drawer', 1000)

      toggleB.click()

      expect(await shown).toBeTrue()
      expect([a.open, b.open]).toEqual([false, true])
    })

    it('should leave the open drawer alone when a toggler has no dialog to open', async () => {
      fixtureEl.innerHTML = [
        '<dialog id="a" class="drawer drawer-instant">',
        '  <button type="button" id="missing" data-coreui-toggle="drawer" data-coreui-target="#nothing">Missing</button>',
        '  <button type="button" id="not-dialog" data-coreui-toggle="drawer" data-coreui-target="#plain">Plain</button>',
        '</dialog>',
        '<div id="plain" class="drawer"></div>'
      ].join('')
      const a = fixtureEl.querySelector('#a')
      await Drawer.getOrCreateInstance(a).show()
      const errors = []
      const onError = event => {
        errors.push(event.message)
        event.preventDefault()
      }

      window.addEventListener('error', onError)
      a.querySelector('#missing').click()
      a.querySelector('#not-dialog').click()
      window.removeEventListener('error', onError)
      await frames(2)

      expect(a.open).toBeTrue()
      expect(errors).toEqual([])
    })

    it('should leave the focus in the page when a non-modal drawer closes without it', async () => {
      fixtureEl.innerHTML = [
        '<input id="field">',
        '<button type="button" id="btn" data-coreui-toggle="drawer" data-coreui-target="#drawer">Open</button>',
        '<dialog id="drawer" class="drawer drawer-instant" data-coreui-scroll="true" data-coreui-backdrop="false"><button type="button">Close</button></dialog>'
      ].join('')
      const [field, trigger, drawerEl] = ['#field', '#btn', '#drawer'].map(selector => fixtureEl.querySelector(selector))
      const hidden = new Promise(resolve => {
        drawerEl.addEventListener('hidden.coreui.drawer', resolve, { once: true })
      })

      trigger.focus()
      trigger.click()
      field.focus()
      Drawer.getInstance(drawerEl).hide()
      await hidden
      await frames(1)

      expect(document.activeElement).toBe(field)
    })

    it('should focus on trigger element after closing drawer', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button id="btn" data-coreui-toggle="drawer" data-coreui-target="#drawer"></button>',
          '<dialog id="drawer" class="drawer"></dialog>'
        ].join('')

        const trigger = fixtureEl.querySelector('#btn')
        const drawerEl = fixtureEl.querySelector('#drawer')
        const drawer = new Drawer(drawerEl)
        const spy = spyOn(trigger, 'focus')

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          drawer.hide()
        })
        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          setTimeout(() => {
            expect(spy).toHaveBeenCalledWith({ preventScroll: true })
            resolve()
          }, 5)
        })

        trigger.click()
      })
    })

    it('should not focus on trigger element after closing drawer, if it is not visible', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button id="btn" data-coreui-toggle="drawer" data-coreui-target="#drawer"></button>',
          '<dialog id="drawer" class="drawer"></dialog>'
        ].join('')

        const trigger = fixtureEl.querySelector('#btn')
        const drawerEl = fixtureEl.querySelector('#drawer')
        const drawer = new Drawer(drawerEl)
        const spy = spyOn(trigger, 'focus')

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          trigger.style.display = 'none'
          drawer.hide()
        })
        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          setTimeout(() => {
            expect(isVisible(trigger)).toBeFalse()
            expect(spy).not.toHaveBeenCalled()
            resolve()
          }, 5)
        })

        trigger.click()
      })
    })
  })

  describe('getInstance', () => {
    it('should return drawer instance', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')
      const drawer = new Drawer(drawerEl)

      expect(Drawer.getInstance(drawerEl)).toEqual(drawer)
      expect(Drawer.getInstance(drawerEl)).toBeInstanceOf(Drawer)
    })

    it('should return null when there is no drawer instance', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')

      expect(Drawer.getInstance(drawerEl)).toBeNull()
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return drawer instance', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')
      const drawer = new Drawer(drawerEl)

      expect(Drawer.getOrCreateInstance(drawerEl)).toEqual(drawer)
      expect(Drawer.getInstance(drawerEl)).toEqual(Drawer.getOrCreateInstance(drawerEl, {}))
      expect(Drawer.getOrCreateInstance(drawerEl)).toBeInstanceOf(Drawer)
    })

    it('should return new instance when there is no Drawer instance', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')

      expect(Drawer.getInstance(drawerEl)).toBeNull()
      expect(Drawer.getOrCreateInstance(drawerEl)).toBeInstanceOf(Drawer)
    })

    it('should return new instance when there is no drawer instance with given configuration', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')

      expect(Drawer.getInstance(drawerEl)).toBeNull()
      const drawer = Drawer.getOrCreateInstance(drawerEl, {
        scroll: true
      })
      expect(drawer).toBeInstanceOf(Drawer)

      expect(drawer._config.scroll).toBeTrue()
    })

    it('should return the instance when exists without given configuration', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('dialog')
      const drawer = new Drawer(drawerEl, {
        scroll: true
      })
      expect(Drawer.getInstance(drawerEl)).toEqual(drawer)

      const drawer2 = Drawer.getOrCreateInstance(drawerEl, {
        scroll: false
      })
      expect(drawer).toBeInstanceOf(Drawer)
      expect(drawer2).toEqual(drawer)

      expect(drawer2._config.scroll).toBeTrue()
    })
  })

  describe('child component cleanup', () => {
    for (const [name, Tip] of [['tooltip', Tooltip], ['popover', Popover]]) {
      it(`should hide a ${name} created from code inside the drawer when the drawer closes`, () => {
        return new Promise(resolve => {
          fixtureEl.innerHTML = '<dialog class="drawer"><button type="button" title="Tip" data-coreui-content="Body">Hover</button></dialog>'

          const drawerEl = fixtureEl.querySelector('dialog')
          const trigger = drawerEl.querySelector('button')
          const drawer = new Drawer(drawerEl)
          const tip = new Tip(trigger, { animation: false })
          let tipHidden = false

          trigger.addEventListener(`hidden.coreui.${name}`, () => {
            tipHidden = true
          })

          drawerEl.addEventListener('shown.coreui.drawer', () => {
            trigger.addEventListener(`shown.coreui.${name}`, () => drawer.hide(), { once: true })
            tip.show()
          })

          drawerEl.addEventListener('hidden.coreui.drawer', () => {
            expect(tipHidden).toBeTrue()
            tip.dispose()
            resolve()
          })

          drawer.show()
        })
      })
    }

    it('should hide toast instances inside drawer when drawer closes', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog class="drawer">',
          '  <div class="toast show">Toast content</div>',
          '</dialog>'
        ].join('')

        const drawerEl = fixtureEl.querySelector('.drawer')
        const toastEl = fixtureEl.querySelector('.toast')
        const drawer = new Drawer(drawerEl)

        const fakeToast = { hide: jasmine.createSpy('toastHide') }
        Data.set(toastEl, 'coreui.toast', fakeToast)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          drawer.hide()
        })

        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          expect(fakeToast.hide).toHaveBeenCalled()
          Data.remove(toastEl, 'coreui.toast')
          resolve()
        })

        drawer.show()
      })
    })
  })

  describe('drawer-instant', () => {
    it('should show and fire shown event when drawer-instant class is present', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer drawer-instant"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(drawer._isTransitioning).toBeFalse()
          expect(drawerEl.open).toBeTrue()
          resolve()
        })

        drawer.show()
      })
    })

    it('should not report as animated when drawer-instant is present', () => {
      fixtureEl.innerHTML = '<dialog class="drawer drawer-instant"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl)

      expect(drawer._isAnimated()).toBeFalse()
    })

    it('should report as animated when drawer-instant is not present', () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl)

      expect(drawer._isAnimated()).toBeTrue()
    })
  })

  describe('hiding class', () => {
    it('should add hiding class during hide and remove after hidden', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl)

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          drawer.hide()
          expect(drawerEl.classList.contains('hiding')).toBeTrue()
        })

        drawerEl.addEventListener('hidden.coreui.drawer', () => {
          expect(drawerEl.classList.contains('hiding')).toBeFalse()
          resolve()
        })

        drawer.show()
      })
    })

    it('should remove hiding class when disposed during the exit transition', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl)
      const shown = new Promise(resolve => {
        drawerEl.addEventListener('shown.coreui.drawer', resolve, { once: true })
      })

      drawer.show()
      await shown
      drawer.hide()

      expect(drawerEl.classList.contains('hiding')).toBeTrue()

      drawer.dispose()

      expect(drawerEl.classList.contains('hiding')).toBeFalse()
    })

    it('should fire hidden once and release the scroll when closed during the exit transition', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl)
      const shown = new Promise(resolve => {
        drawerEl.addEventListener('shown.coreui.drawer', resolve, { once: true })
      })
      let hiddenCount = 0

      drawerEl.addEventListener('hidden.coreui.drawer', () => {
        hiddenCount++
      })

      drawer.show()
      await shown
      drawer.hide()
      drawerEl.close()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(hiddenCount).toEqual(1)
      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
    })

    it('should fire hidden and release the scroll each time a form with method="dialog" closes it', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer"><form method="dialog"><button type="submit">Done</button></form></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl)
      const next = type => new Promise(resolve => {
        drawerEl.addEventListener(`${type}.coreui.drawer`, resolve, { once: true })
      })
      const closeWithForm = async () => {
        const shown = next('shown')
        drawer.show()
        await shown

        const hidden = next('hidden')
        fixtureEl.querySelector('button').click()
        await hidden
      }

      await closeWithForm()
      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()

      await closeWithForm()
      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
    })

    it('should keep a dialog shown by a new instance right after the open one was disposed', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      const shown = new Promise(resolve => {
        drawerEl.addEventListener('shown.coreui.drawer', resolve, { once: true })
      })
      const first = new Drawer(drawerEl)

      first.show()
      await shown
      first.dispose()
      Drawer.getOrCreateInstance(drawerEl).show()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(drawerEl.open).toBeTrue()
      expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
    })

    it('should finish the lifecycle when an open-by-default drawer is closed natively', async () => {
      fixtureEl.innerHTML = '<dialog class="drawer" open><form method="dialog"><button type="submit">Done</button></form></dialog>'

      const drawerEl = fixtureEl.querySelector('.drawer')
      let hiddenCount = 0

      drawerEl.addEventListener('hidden.coreui.drawer', () => {
        hiddenCount++
      })

      window.dispatchEvent(createEvent('load'))
      drawerEl.querySelector('button').click()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(drawerEl.open).toBeFalse()
      expect(hiddenCount).toEqual(1)
    })
  })

  describe('swipe', () => {
    const open = async (className = 'drawer drawer-end', config = {}) => {
      fixtureEl.innerHTML = `<dialog class="${className}"><div class="drawer-header"><h5 class="drawer-title">Title</h5></div><div class="drawer-body"></div></dialog>`

      const drawerEl = fixtureEl.querySelector('.drawer')
      const drawer = new Drawer(drawerEl, config)
      await drawer.show()
      return { drawer, drawerEl }
    }

    const swipe = (target, x, y = 0) => {
      const options = { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch' }
      target.dispatchEvent(new PointerEvent('pointerdown', { ...options, clientX: 100, clientY: 100 }))
      target.dispatchEvent(new PointerEvent('pointerup', { ...options, clientX: 100 + x, clientY: 100 + y }))
    }

    it('should close when its header is swiped toward its edge', async () => {
      const { drawerEl } = await open()
      const hidden = eventWithin(drawerEl, 'hidden.coreui.drawer', 1000)

      swipe(drawerEl.querySelector('.drawer-title'), -80)
      expect(drawerEl.classList.contains('hiding')).toBeFalse()

      swipe(drawerEl.querySelector('.drawer-title'), 80)
      expect(await hidden).toBeTrue()
      expect(drawerEl.open).toBeFalse()
    })

    it('should close with a static backdrop and the keyboard off', async () => {
      const { drawerEl } = await open('drawer drawer-bottom', { backdrop: 'static', keyboard: false })
      const hidden = eventWithin(drawerEl, 'hidden.coreui.drawer', 1000)

      swipe(drawerEl.querySelector('.drawer-title'), 0, 80)
      expect(await hidden).toBeTrue()
    })

    it('should stay open when hide is prevented', async () => {
      const { drawerEl } = await open()
      const hideSpy = jasmine.createSpy('hide').and.callFake(event => event.preventDefault())
      drawerEl.addEventListener('hide.coreui.drawer', hideSpy)

      swipe(drawerEl.querySelector('.drawer-title'), 80)
      expect(hideSpy).toHaveBeenCalledTimes(1)
      expect(drawerEl.open).toBeTrue()
      expect(drawerEl.classList.contains('hiding')).toBeFalse()
    })

    it('should close only the drawer whose header was swiped', async () => {
      const { drawerEl } = await open()
      const body = drawerEl.querySelector('.drawer-body')
      body.innerHTML = '<dialog class="drawer drawer-end" id="inner"><div class="drawer-header">Inner</div></dialog>'
      const innerEl = body.querySelector('#inner')
      await new Drawer(innerEl).show()
      const hidden = eventWithin(innerEl, 'hidden.coreui.drawer', 1000)

      swipe(innerEl.querySelector('.drawer-header'), 80)
      expect(await hidden).toBeTrue()
      expect(innerEl.open).toBeFalse()
      expect(drawerEl.open).toBeTrue()
      expect(drawerEl.classList.contains('hiding')).toBeFalse()
    })

    it('should not hide after dispose', async () => {
      const { drawer, drawerEl } = await open()
      const hideSpy = spyOn(Drawer.prototype, 'hide')

      drawer.dispose()
      swipe(drawerEl.querySelector('.drawer-title'), 80)
      expect(hideSpy).not.toHaveBeenCalled()
    })
  })

  describe('drawer-static class', () => {
    it('should add drawer-static class when static backdrop is clicked, then remove it', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer"></dialog>'

        const drawerEl = fixtureEl.querySelector('.drawer')
        const drawer = new Drawer(drawerEl, {
          backdrop: 'static'
        })

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: drawerEl })
          drawerEl.dispatchEvent(clickEvent)

          expect(drawerEl.classList.contains('drawer-static')).toBeTrue()
          expect(drawerEl.classList.contains('dialog-static')).toBeFalse()

          setTimeout(() => {
            expect(drawerEl.classList.contains('drawer-static')).toBeFalse()
            resolve()
          }, 300)
        })

        drawer.show()
      })
    })
  })

  describe('resize negative path', () => {
    it('should not hide drawer on resize when position is still fixed', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="drawer-lg"></dialog>'

        const drawerEl = fixtureEl.querySelector('dialog')
        const drawer = new Drawer(drawerEl)

        const spy = spyOn(drawer, 'hide')

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          drawerEl.style.position = 'fixed'

          const resizeEvent = createEvent('resize')
          window.dispatchEvent(resizeEvent)

          setTimeout(() => {
            expect(spy).not.toHaveBeenCalled()
            expect(drawerEl.open).toBeTrue()
            resolve()
          }, 10)
        })

        drawer.show()
      })
    })

    it('should not hide a dialog that only has "drawer" inside another class name', async () => {
      fixtureEl.innerHTML = '<dialog class="my-drawer"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')
      dialogEl.show()

      const resizeEvent = createEvent('resize')
      window.dispatchEvent(resizeEvent)
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(Drawer.getInstance(dialogEl)).toBeNull()
      expect(dialogEl.open).toBeTrue()
    })
  })

  describe('data-api link trigger', () => {
    it('should prevent default when the trigger is <a>', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<a href="#" data-coreui-toggle="drawer" data-coreui-target="#drawerEl">Toggle</a>',
          '<dialog id="drawerEl" class="drawer"></dialog>'
        ].join('')

        const drawerEl = fixtureEl.querySelector('.drawer')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="drawer"]')

        const spy = spyOn(Event.prototype, 'preventDefault').and.callThrough()

        drawerEl.addEventListener('shown.coreui.drawer', () => {
          expect(drawerEl.open).toBeTrue()
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        trigger.click()
      })
    })

    it('should not prevent default when the <a> trigger has no target', () => {
      fixtureEl.innerHTML = '<a href="#missing" data-coreui-toggle="drawer">Toggle</a>'
      let prevented
      const onClick = event => {
        prevented = event.defaultPrevented
        event.preventDefault()
      }

      document.addEventListener('click', onClick)
      fixtureEl.querySelector('a').click()
      document.removeEventListener('click', onClick)

      expect(prevented).toBeFalse()
    })
  })

  describe('jQueryInterface', () => {
    it('should create a drawer', () => {
      fixtureEl.innerHTML = '<dialog class="drawer drawer-start"></dialog>'

      const el = fixtureEl.querySelector('.drawer')

      jQueryMock.fn.drawer = Drawer.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.drawer.call(jQueryMock)

      expect(Drawer.getInstance(el)).not.toBeNull()
    })

    it('should create a drawer with given config', () => {
      fixtureEl.innerHTML = '<dialog class="drawer drawer-start"></dialog>'

      const el = fixtureEl.querySelector('.drawer')

      jQueryMock.fn.drawer = Drawer.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.drawer.call(jQueryMock, { keyboard: false })

      const instance = Drawer.getInstance(el)
      expect(instance).not.toBeNull()
      expect(instance._config.keyboard).toBeFalse()
    })

    it('should not re create a drawer', () => {
      fixtureEl.innerHTML = '<dialog class="drawer drawer-start"></dialog>'

      const el = fixtureEl.querySelector('.drawer')
      const instance = new Drawer(el)

      jQueryMock.fn.drawer = Drawer.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.drawer.call(jQueryMock)

      expect(Drawer.getInstance(el)).toEqual(instance)
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<dialog class="drawer drawer-start"></dialog>'

      const el = fixtureEl.querySelector('.drawer')
      const action = 'undefinedMethod'

      jQueryMock.fn.drawer = Drawer.jQueryInterface
      jQueryMock.elements = [el]

      expect(() => {
        jQueryMock.fn.drawer.call(jQueryMock, action)
      }).toThrowError(TypeError, `No method named "${action}"`)
    })

    it('should call show method', () => {
      fixtureEl.innerHTML = '<dialog class="drawer drawer-start"></dialog>'

      const el = fixtureEl.querySelector('.drawer')
      const instance = new Drawer(el)

      jQueryMock.fn.drawer = Drawer.jQueryInterface
      jQueryMock.elements = [el]

      const spy = spyOn(instance, 'show')

      jQueryMock.fn.drawer.call(jQueryMock, 'show')

      expect(spy).toHaveBeenCalledWith(el)
    })
  })
})
