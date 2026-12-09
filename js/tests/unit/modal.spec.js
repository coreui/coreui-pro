import { vi } from 'vitest'
import Data from '../../src/dom/data.js'
import Dialog from '../../src/dialog.js'
import EventHandler from '../../src/dom/event-handler.js'
import Dropdown from '../../src/dropdown.js'
import Modal from '../../src/modal.js'
import Popover from '../../src/popover.js'
import Tooltip from '../../src/tooltip.js'
import { announce } from '../../src/util/announce.js'
import { registerLayer, unregisterLayer } from '../../src/util/layers.js'
import {
  clearBodyAndDocument, clearFixture, createEvent, getFixture, jQueryMock, waitUntil
} from '../helpers/fixture.js'

describe('Modal', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
    clearBodyAndDocument()
    document.documentElement.classList.remove('dialog-open')

    for (const dialog of document.querySelectorAll('dialog[open]')) {
      dialog.close()
    }
  })

  beforeEach(() => {
    clearBodyAndDocument()
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Modal.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(Modal.Default).toEqual(jasmine.any(Object))
    })

    it('should keep its option types apart from the Dialog ones', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'
      Modal.DefaultType.keyboard = 'string'

      try {
        expect(() => new Dialog(fixtureEl.querySelector('dialog'), { keyboard: false })).not.toThrow()
      } finally {
        Modal.DefaultType.keyboard = 'boolean'
      }
    })

    it('should keep its defaults apart from the Dialog ones', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'
      Modal.Default.keyboard = false

      try {
        expect(new Dialog(fixtureEl.querySelector('dialog'))._config.keyboard).toBeTrue()
      } finally {
        Modal.Default.keyboard = true
      }
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Modal.DATA_KEY).toEqual('coreui.modal')
    })
  })

  describe('constructor', () => {
    it('should take care of element either passed as a CSS selector or DOM element', () => {
      fixtureEl.innerHTML = '<dialog class="modal" id="testDialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialogBySelector = new Modal('#testDialog')
      expect(dialogBySelector._element).toEqual(dialogEl)

      const dialogByElement = new Modal(dialogEl)
      expect(dialogByElement._element).toEqual(dialogEl)
    })
  })

  describe('toggle', () => {
    it('should toggle the dialog open state', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialogEl.open).toBeTrue()
          dialog.toggle()
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          expect(dialogEl.open).toBeFalse()
          resolve()
        })

        dialog.toggle()
      })
    })
  })

  describe('show', () => {
    it('should show a dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('show.coreui.modal', event => {
          expect(event).toBeDefined()
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialogEl.open).toBeTrue()
          expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
          resolve()
        })

        dialog.show()
      })
    })

    it('should pass relatedTarget to show event', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button id="trigger"></button>',
          '<dialog class="modal"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const trigger = fixtureEl.querySelector('#trigger')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('show.coreui.modal', event => {
          expect(event.relatedTarget).toEqual(trigger)
        })

        dialogEl.addEventListener('shown.coreui.modal', event => {
          expect(event.relatedTarget).toEqual(trigger)
          resolve()
        })

        dialog.show(trigger)
      })
    })

    it('should do nothing if a dialog is already open', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)

      // Manually open the dialog
      dialogEl.showModal()

      const spy = spyOn(EventHandler, 'trigger')
      dialog.show()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should do nothing if a dialog is transitioning', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)

      const spy = spyOn(EventHandler, 'trigger')
      dialog._isTransitioning = true

      dialog.show()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should not fire shown event when show is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('show.coreui.modal', event => {
          event.preventDefault()

          const expectedDone = () => {
            expect().nothing()
            resolve()
          }

          setTimeout(expectedDone, 10)
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          reject(new Error('shown event triggered'))
        })

        dialog.show()
      })
    })

    it('should set is transitioning if fade class is present', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal fade"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('show.coreui.modal', () => {
          setTimeout(() => {
            expect(dialog._isTransitioning).toBeTrue()
          })
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialog._isTransitioning).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should close dialog when a click occurred on data-coreui-dismiss="modal" inside dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog class="modal">',
          '  <div class="modal-header">',
          '    <button type="button" data-coreui-dismiss="modal"></button>',
          '  </div>',
          '</dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const btnClose = fixtureEl.querySelector('[data-coreui-dismiss="modal"]')
        const dialog = new Modal(dialogEl)

        const spy = spyOn(dialog, 'hide').and.callThrough()

        dialogEl.addEventListener('shown.coreui.modal', () => {
          btnClose.click()
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        dialog.show()
      })
    })
  })

  describe('hide', () => {
    describe('while it opens', () => {
      const record = modalEl => {
        const events = []
        for (const name of ['show', 'shown', 'hide', 'hidden']) {
          modalEl.addEventListener(`${name}.coreui.modal`, () => events.push(name))
        }

        return events
      }

      it('should close and settle both promises at hidden without shown', async () => {
        fixtureEl.innerHTML = '<dialog class="modal"><button type="button">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl)
        const events = record(modalEl)

        const shown = modal.show().then(() => events.push('show() settled'))
        const hidden = modal.hide().then(() => events.push('hide() settled'))
        await Promise.all([shown, hidden])

        expect(modalEl.open).toBeFalse()
        expect(events).toEqual(['show', 'hide', 'hidden', 'hide() settled', 'show() settled'])
      })

      it('should close on Escape', async () => {
        fixtureEl.innerHTML = '<dialog class="modal"><button type="button">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl)
        const events = record(modalEl)

        const shown = modal.show()
        modalEl.dispatchEvent(new Event('cancel', { cancelable: true }))
        await shown

        expect(modalEl.open).toBeFalse()
        expect(events).toEqual(['show', 'hide', 'hidden'])
      })

      it('should close on Escape when it is not modal', async () => {
        fixtureEl.innerHTML = '<dialog class="modal"><button type="button">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl, { modal: false })
        const events = record(modalEl)

        const shown = modal.show()
        modalEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
        await shown

        expect(modalEl.open).toBeFalse()
        expect(events).toEqual(['show', 'hide', 'hidden'])
      })

      it('should close on a click on the backdrop and on a dismiss button', async () => {
        fixtureEl.innerHTML = '<dialog class="modal"><button type="button" data-coreui-dismiss="modal">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl)
        const events = record(modalEl)

        let shown = modal.show()
        modalEl.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        await shown

        shown = modal.show()
        modalEl.querySelector('button').click()
        await shown

        expect(modalEl.open).toBeFalse()
        expect(events).toEqual(['show', 'hide', 'hidden', 'show', 'hide', 'hidden'])
      })

      it('should refuse a second hide while it closes', async () => {
        fixtureEl.innerHTML = '<dialog class="modal" style="transition: opacity .1s"><button type="button">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl)
        const events = record(modalEl)

        await modal.show()
        const first = modal.hide()
        await modal.hide()
        await first

        expect(events).toEqual(['show', 'shown', 'hide', 'hidden'])
      })

      it('should keep opening when hide is prevented', async () => {
        fixtureEl.innerHTML = '<dialog class="modal"><button type="button">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl)
        const events = record(modalEl)
        modalEl.addEventListener('hide.coreui.modal', event => event.preventDefault())

        const shown = modal.show()
        await modal.hide()
        await shown

        expect(modalEl.open).toBeTrue()
        expect(events).toEqual(['show', 'hide', 'shown'])
      })

      it('should not report shown after a native close', async () => {
        fixtureEl.innerHTML = '<dialog class="modal" style="transition: opacity .2s"><button type="button">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl)
        const events = record(modalEl)

        const shown = modal.show()
        modalEl.close()
        await shown
        await new Promise(resolve => {
          setTimeout(resolve, 300)
        })

        expect(events).toEqual(['show', 'hidden'])
      })

      it('should clean up and settle show() at once after a native close while it opens', async () => {
        fixtureEl.innerHTML = '<dialog class="modal" style="transition: opacity .2s"><button type="button">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl)
        const events = record(modalEl)

        modal.show().then(() => events.push('show() settled'))
        modalEl.close()
        await new Promise(resolve => {
          setTimeout(resolve, 20)
        })

        expect(events).toEqual(['show', 'hidden', 'show() settled'])
        expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
      })

      it('should settle show() at once and without shown when it is disposed', async () => {
        fixtureEl.innerHTML = '<dialog class="modal" style="transition: opacity .2s"><button type="button">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        const modal = new Modal(modalEl)
        const events = record(modalEl)
        let settled = false

        modal.show().then(() => {
          settled = true
        })
        modal.dispose()
        await new Promise(resolve => {
          setTimeout(resolve)
        })

        expect(settled).toBeTrue()

        await new Promise(resolve => {
          setTimeout(resolve, 300)
        })

        expect(events).toEqual(['show'])
      })
    })

    it('should hide a dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          dialog.hide()
        })

        dialogEl.addEventListener('hide.coreui.modal', event => {
          expect(event).toBeDefined()
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          expect(dialogEl.open).toBeFalse()
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should do nothing if the dialog is not shown', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)

      dialog.hide()

      expect().nothing()
    })

    it('should do nothing if the dialog is transitioning', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)

      dialogEl.showModal()
      dialog._isTransitioning = true
      dialog.hide()

      expect().nothing()
    })

    it('should not hide a dialog if hide is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          dialog.hide()
        })

        const hideCallback = () => {
          setTimeout(() => {
            expect(dialogEl.open).toBeTrue()
            resolve()
          }, 10)
        }

        dialogEl.addEventListener('hide.coreui.modal', event => {
          event.preventDefault()
          hideCallback()
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          reject(new Error('should not trigger hidden'))
        })

        dialog.show()
      })
    })

    it('should close on the backdrop only when the press started and ended on it', async () => {
      fixtureEl.innerHTML = '<dialog class="modal modal-instant"><input aria-label="Field"></dialog><dialog class="modal modal-instant" id="static" data-coreui-backdrop="static"><input aria-label="Field"></dialog>'
      const [modalEl, staticEl] = fixtureEl.querySelectorAll('dialog')
      const drag = (from, to, target) => {
        from.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
        to.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 0 }))
        target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      }

      const modal = new Modal(modalEl)
      await modal.show()
      drag(modalEl.querySelector('input'), modalEl, modalEl)
      drag(modalEl, modalEl.querySelector('input'), modalEl)

      expect(modalEl.open).toBeTrue()

      drag(modalEl, modalEl, modalEl)
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(modalEl.open).toBeFalse()

      const staticModal = new Modal(staticEl)
      const prevented = []
      staticEl.addEventListener('hidePrevented.coreui.modal', () => prevented.push('prevented'))
      await staticModal.show()
      drag(staticEl.querySelector('input'), staticEl, staticEl)

      expect(prevented).toEqual([])

      drag(staticEl, staticEl, staticEl)

      expect(prevented).toEqual(['prevented'])
    })

    it('should close on the backdrop only when the press is outside the dialog box', async () => {
      fixtureEl.innerHTML = '<dialog class="modal modal-instant"><input aria-label="Field"></dialog>'
      const modalEl = fixtureEl.querySelector('dialog')
      const press = ([downX, downY], [upX, upY]) => {
        modalEl.dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true, composed: true, button: 0, clientX: downX, clientY: downY
        }))
        modalEl.dispatchEvent(new PointerEvent('pointerup', {
          bubbles: true, composed: true, button: 0, clientX: upX, clientY: upY
        }))
        modalEl.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: upX, clientY: upY }))
      }

      const modal = new Modal(modalEl)
      await modal.show()
      const { left, top, right, bottom } = modalEl.getBoundingClientRect()
      const centre = [(left + right) / 2, (top + bottom) / 2]
      press(centre, centre)
      press([left, top], [left, top])
      press([left + 0.5, centre[1]], [left - 10, centre[1]])
      modalEl.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: centre[0], clientY: centre[1] }))

      expect(modalEl.open).toBeTrue()

      press([left - 10, top - 10], [right, bottom])
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(modalEl.open).toBeFalse()
    })

    it('should not bounce a static backdrop on a press inside the dialog box', async () => {
      fixtureEl.innerHTML = '<dialog class="modal modal-instant" data-coreui-backdrop="static"><input aria-label="Field"></dialog>'
      const modalEl = fixtureEl.querySelector('dialog')
      const prevented = []
      modalEl.addEventListener('hidePrevented.coreui.modal', () => prevented.push('prevented'))
      const press = ([x, y]) => {
        modalEl.dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true, composed: true, button: 0, clientX: x, clientY: y
        }))
        modalEl.dispatchEvent(new PointerEvent('pointerup', {
          bubbles: true, composed: true, button: 0, clientX: x, clientY: y
        }))
        modalEl.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }))
      }

      const modal = new Modal(modalEl)
      await modal.show()
      const { left, top, right, bottom } = modalEl.getBoundingClientRect()
      press([(left + right) / 2, (top + bottom) / 2])

      expect(prevented).toEqual([])
      expect(modalEl).not.toHaveClass('modal-static')

      press([left - 10, top - 10])

      expect(prevented).toEqual(['prevented'])
    })

    for (const mode of ['open', 'closed']) {
      it(`should close on the backdrop of a modal inside a ${mode} shadow root`, async () => {
        const drag = (from, to, target) => {
          from.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
          to.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 0 }))
          target.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
        }

        fixtureEl.innerHTML = '<div id="host"></div>'
        const root = fixtureEl.querySelector('#host').attachShadow({ mode })
        root.innerHTML = '<dialog class="modal modal-instant"><input aria-label="Field"></dialog>'
        const modalEl = root.querySelector('dialog')
        const modal = new Modal(modalEl)
        await modal.show()

        if (mode === 'open') {
          drag(modalEl.querySelector('input'), modalEl, modalEl)

          expect(modalEl.open).toBeTrue()
        }

        drag(modalEl, modalEl, modalEl)
        await new Promise(resolve => {
          setTimeout(resolve)
        })

        expect(modalEl.open).toBeFalse()
        modal.dispose()
      })
    }

    it('should close dialog when backdrop is clicked', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        const spy = spyOn(dialog, 'hide').and.callThrough()

        dialogEl.addEventListener('shown.coreui.modal', () => {
          // Click directly on the dialog element (backdrop area)
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        dialog.show()
      })
    })

    it('should not close dialog when clicking inside dialog content', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog class="modal">',
          '  <div class="modal-body">Content</div>',
          '</dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialogBody = fixtureEl.querySelector('.modal-body')
        const dialog = new Modal(dialogEl)

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          // Click on inner content - should not close
          const clickEvent = new MouseEvent('click', { bubbles: true })
          dialogBody.dispatchEvent(clickEvent)

          setTimeout(() => {
            expect(spy).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        dialog.show()
      })
    })

    it('should hold messages for half a second after it opens its dialog, and not when it is not modal', async () => {
      fixtureEl.innerHTML = '<dialog class="modal modal-instant" id="modal"><button type="button">Close</button></dialog><dialog class="modal modal-instant" id="panel"><button type="button">Close</button></dialog>'
      const [modalEl, panelEl] = ['#modal', '#panel'].map(selector => fixtureEl.querySelector(selector))
      const messagesIn = host => [...(host.querySelector(':scope > [data-coreui-live-announcer] > [aria-live="polite"]')?.children ?? [])].map(message => message.textContent)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      try {
        announce('Opened')
        await new Modal(modalEl).show()
        vi.advanceTimersByTime(499)
        expect(messagesIn(modalEl)).toEqual([])

        vi.advanceTimersByTime(1)
        expect(messagesIn(modalEl)).toEqual(['Opened'])

        await Modal.getInstance(modalEl).hide()
        vi.advanceTimersByTime(500)
        announce('Panel')
        await new Modal(panelEl, { modal: false }).show()
        vi.advanceTimersByTime(0)
        expect(messagesIn(document.body)).toContain('Panel')
      } finally {
        vi.useRealTimers()
        document.body.querySelector(':scope > [data-coreui-live-announcer]')?.remove()
      }
    })

    it('should hold page announcements from the moment it closes its dialog', async () => {
      fixtureEl.innerHTML = '<dialog class="modal modal-instant"><div class="modal-dialog"><div class="modal-content"></div></div></dialog>'
      const dialog = new Modal(fixtureEl.querySelector('.modal'))
      const messages = () => [...document.body.querySelector(':scope > [data-coreui-live-announcer] > [aria-live="polite"]').children].map(message => message.textContent)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      try {
        announce('Before')
        vi.advanceTimersByTime(100)
        await dialog.show()
        vi.advanceTimersByTime(300)

        dialog.hide()
        announce('After')
        vi.advanceTimersByTime(499)
        expect(messages()).toEqual(['Before'])

        vi.advanceTimersByTime(1)
        expect(messages()).toEqual(['Before', 'After'])
      } finally {
        vi.useRealTimers()
        document.body.querySelector(':scope > [data-coreui-live-announcer]')?.remove()
      }
    })

    it('should hold page announcements when it closes its dialog after the closing transition', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"><div class="modal-dialog"><div class="modal-content"></div></div></dialog>'
      const modalEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(modalEl)
      const messages = () => [...document.body.querySelector(':scope > [data-coreui-live-announcer] > [aria-live="polite"]').children].map(message => message.textContent)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      try {
        announce('Before')
        vi.advanceTimersByTime(100)
        const shown = dialog.show()
        vi.advanceTimersByTime(50)
        await shown

        modalEl.addEventListener('hidden.coreui.modal', () => announce('After'), { once: true })
        const hidden = dialog.hide()
        vi.advanceTimersByTime(50)
        await hidden
        vi.advanceTimersByTime(400)
        expect(messages()).toEqual(['Before'])

        vi.advanceTimersByTime(200)
        expect(messages()).toEqual(['Before', 'After'])
      } finally {
        vi.useRealTimers()
        document.body.querySelector(':scope > [data-coreui-live-announcer]')?.remove()
      }
    })

    it('should keep a message sent during its closing transition for the page', async () => {
      fixtureEl.innerHTML = '<dialog class="modal" style="transition: opacity .3s"><div class="modal-dialog"><div class="modal-content"></div></div></dialog>'
      const modalEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(modalEl)
      const messages = () => [...document.body.querySelector(':scope > [data-coreui-live-announcer] > [aria-live="polite"]').children].map(message => message.textContent)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      try {
        announce('Before')
        vi.advanceTimersByTime(100)
        const shown = dialog.show()
        vi.advanceTimersByTime(350)
        await shown

        const hidden = dialog.hide()
        announce('During')
        vi.advanceTimersByTime(350)
        await hidden
        vi.advanceTimersByTime(600)

        expect(messages()).toEqual(['Before', 'During'])
      } finally {
        vi.useRealTimers()
        document.body.querySelector(':scope > [data-coreui-live-announcer]')?.remove()
      }
    })
  })

  describe('backdrop static', () => {
    it('should not close dialog when backdrop is static and backdrop is clicked', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          backdrop: 'static'
        })

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)

          setTimeout(() => {
            expect(spy).not.toHaveBeenCalled()
            expect(dialogEl.open).toBeTrue()
            resolve()
          }, 10)
        })

        dialog.show()
      })
    })

    it('should add modal-static class when backdrop is static and clicked', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          backdrop: 'static'
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)

          expect(dialogEl.classList.contains('modal-static')).toBeTrue()

          setTimeout(() => {
            expect(dialogEl.classList.contains('modal-static')).toBeFalse()
            resolve()
          }, 300)
        })

        dialog.show()
      })
    })

    it('should drop the bounce class when hidden while the static backdrop bounces', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'
      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl, { backdrop: 'static' })
      await dialog.show()

      dialogEl.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(dialogEl).toHaveClass('modal-static')
      await dialog.hide()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(dialogEl.open).toBeFalse()
      expect(dialogEl).not.toHaveClass('modal-static')
    })

    it('should finish closing when the static backdrop is clicked while it hides', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'
      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl, { backdrop: 'static' })
      await dialog.show()

      const hiding = dialog.hide()
      dialogEl.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await hiding
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(dialogEl.open).toBeFalse()
      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
    })

    it('should fire hidePrevented.coreui.modal event when static backdrop is clicked', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          backdrop: 'static'
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)
        })

        dialogEl.addEventListener('hidePrevented.coreui.modal', () => {
          resolve()
        })

        dialog.show()
      })
    })
  })

  describe('non-modal dialogs', () => {
    it('should leave the focus in the page when a non-modal dialog closes without it', async () => {
      fixtureEl.innerHTML = '<input id="field"><button type="button" id="open">Open</button><dialog class="modal modal-instant"><button type="button">Close</button></dialog>'
      const [field, open] = ['#field', '#open'].map(selector => fixtureEl.querySelector(selector))
      const modal = new Modal(fixtureEl.querySelector('dialog'), { modal: false })

      await modal.show(open)
      field.focus()
      await modal.hide()

      expect(document.activeElement).toBe(field)
    })

    it('should give the focus back when the press that closes a non-modal dialog did not focus its button', async () => {
      fixtureEl.innerHTML = '<button type="button" id="open">Open</button><dialog class="modal modal-instant"><button type="button">Close</button></dialog>'
      const open = fixtureEl.querySelector('#open')
      const modalEl = fixtureEl.querySelector('dialog')
      const modal = new Modal(modalEl, { modal: false })

      await modal.show(open)
      modalEl.querySelector('button').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
      document.activeElement.blur()
      await modal.hide()

      expect(document.activeElement).toBe(open)
    })

    it('should leave the focus on the page when a non-modal dialog closes with the focus nowhere', async () => {
      fixtureEl.innerHTML = '<button type="button" id="open">Open</button><dialog class="modal modal-instant"><button type="button">Close</button></dialog>'
      const open = fixtureEl.querySelector('#open')
      const modal = new Modal(fixtureEl.querySelector('dialog'), { modal: false })

      await modal.show(open)
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      document.activeElement.blur()
      await modal.hide()

      expect(document.activeElement).toBe(document.body)
    })

    it('should open a non-modal dialog with show() when modal = false', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          modal: false
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialogEl.open).toBeTrue()
          expect(dialogEl.classList.contains('modal-nonmodal')).toBeTrue()
          // Non-modal dialogs should not add dialog-open to the root element
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should remove modal-nonmodal class on hide', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          modal: false
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialogEl.classList.contains('modal-nonmodal')).toBeTrue()
          dialog.hide()
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          expect(dialogEl.classList.contains('modal-nonmodal')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should not respond to backdrop clicks for non-modal dialogs', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          modal: false
        })

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)

          setTimeout(() => {
            expect(spy).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        dialog.show()
      })
    })

    it('should close non-modal dialog with escape key when keyboard = true', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          modal: false,
          keyboard: true
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Escape'
          dialogEl.dispatchEvent(keydownEvent)
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          resolve()
        })

        dialog.show()
      })
    })

    it('should not close non-modal dialog with escape key when keyboard = false', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          modal: false,
          keyboard: false
        })

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Escape'
          dialogEl.dispatchEvent(keydownEvent)

          setTimeout(() => {
            expect(spy).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        dialog.show()
      })
    })

    it('should use data-coreui-modal="false" to create non-modal dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button data-coreui-toggle="modal" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="modal" data-coreui-modal="false"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="modal"]')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const dialog = Modal.getInstance(dialogEl)
          expect(dialog._config.modal).toBeFalse()
          expect(dialogEl.classList.contains('modal-nonmodal')).toBeTrue()
          resolve()
        })

        trigger.click()
      })
    })
  })

  describe('layers', () => {
    const once = (element, type) => new Promise(resolve => {
      element.addEventListener(type, resolve, { once: true })
    })

    const dropdownMarkup = '<div class="dropdown"><button type="button" id="dd" data-coreui-toggle="dropdown">D</button><div class="dropdown-menu"><button type="button" class="dropdown-item" id="item">I</button></div></div>'

    it('should close a dropdown inside it when it hides, also when the dialog closes natively', async () => {
      fixtureEl.innerHTML = `<dialog class="modal modal-instant">${dropdownMarkup}</dialog>`

      const dialogEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(dialogEl)
      const dropdown = new Dropdown(fixtureEl.querySelector('#dd'))

      const shown = once(dialogEl, 'shown.coreui.modal')
      modal.show()
      await shown
      dropdown.show()
      const hidden = once(dialogEl, 'hidden.coreui.modal')
      modal.hide()

      expect(dropdown._isShown()).toBeFalse()

      await hidden

      const shownAgain = once(dialogEl, 'shown.coreui.modal')
      modal.show()
      await shownAgain
      dropdown.show()
      const closed = once(dialogEl, 'close')
      dialogEl.close()
      await closed
      await waitUntil(() => !dropdown._isShown())

      expect(dropdown._isShown()).toBeFalse()
    })

    it('should close only a dropdown inside it on Escape in the dropdown', async () => {
      fixtureEl.innerHTML = `<dialog class="modal modal-instant">${dropdownMarkup}</dialog>`

      const dialogEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(dialogEl)
      const dropdown = new Dropdown(fixtureEl.querySelector('#dd'))

      const shown = once(dialogEl, 'shown.coreui.modal')
      modal.show()
      await shown
      dropdown.show()
      fixtureEl.querySelector('#item').focus()
      const escape = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' })
      fixtureEl.querySelector('#item').dispatchEvent(escape)

      expect(escape.defaultPrevented).toBeTrue()
      expect(dropdown._isShown()).toBeFalse()
      expect(dialogEl.open).toBeTrue()
    })

    it('should close the dropdown it opens from and hand the focus to the dropdown toggle after it hides', async () => {
      fixtureEl.innerHTML = [
        '<style>.dropdown-menu:not(.show) { display: none; }</style>',
        '<div class="dropdown"><button type="button" id="dd" data-coreui-toggle="dropdown" data-coreui-auto-close="outside">D</button>',
        '<div class="dropdown-menu"><button type="button" class="dropdown-item" id="item" data-coreui-toggle="modal" data-coreui-target="#m">Open</button></div></div>',
        '<dialog class="modal modal-instant" id="m"></dialog>'
      ].join('')

      const dialogEl = fixtureEl.querySelector('#m')
      const dropdown = new Dropdown(fixtureEl.querySelector('#dd'))
      dropdown.show()
      document.activeElement.blur()
      const shown = once(dialogEl, 'shown.coreui.modal')
      fixtureEl.querySelector('#item').click()
      await shown

      expect(dropdown._isShown()).toBeFalse()

      const hidden = once(dialogEl, 'hidden.coreui.modal')
      Modal.getInstance(dialogEl).hide()
      await hidden

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#dd'))
    })

    it('should hand the focus to the focus target of a layer it opened from, which closed on the way', async () => {
      fixtureEl.innerHTML = [
        '<div id="anchor"><input id="field"></div>',
        '<div id="panel"><button type="button" id="open" data-coreui-toggle="modal" data-coreui-target="#m">Open</button></div>',
        '<dialog class="modal modal-instant" id="m"></dialog>'
      ].join('')

      const panel = fixtureEl.querySelector('#panel')
      const entry = {
        anchor: () => fixtureEl.querySelector('#anchor'),
        closesOn: () => true,
        dismiss() {
          panel.hidden = true
          unregisterLayer(entry)
        },
        focusTarget: () => fixtureEl.querySelector('#field'),
        isOpen: () => !panel.hidden,
        kind: 'popup',
        parts: () => [fixtureEl.querySelector('#anchor'), panel]
      }
      registerLayer(entry)
      const dialogEl = fixtureEl.querySelector('#m')
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.modal', resolve, { once: true })
      })
      fixtureEl.querySelector('#open').click()
      await shown

      expect(panel.hidden).toBeTrue()

      const hidden = new Promise(resolve => {
        dialogEl.addEventListener('hidden.coreui.modal', resolve, { once: true })
      })
      Modal.getInstance(dialogEl).hide()
      await hidden

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#field'))
    })
  })

  describe('handleUpdate', () => {
    it('should exist for API consistency', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)

      expect(typeof dialog.handleUpdate).toEqual('function')
      // Should not throw
      dialog.handleUpdate()
    })
  })

  describe('keyboard', () => {
    it('should close dialog when escape key is pressed', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const cancelEvent = createEvent('cancel', { cancelable: true })
          dialogEl.dispatchEvent(cancelEvent)
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          resolve()
        })

        dialog.show()
      })
    })

    it('should fire cancel.coreui.modal event when escape is pressed', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const cancelEvent = createEvent('cancel', { cancelable: true })
          dialogEl.dispatchEvent(cancelEvent)
        })

        dialogEl.addEventListener('cancel.coreui.modal', () => {
          resolve()
        })

        dialog.show()
      })
    })

    it('should not close dialog when escape key is pressed with keyboard = false', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          keyboard: false
        })

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const cancelEvent = createEvent('cancel', { cancelable: true })
          dialogEl.dispatchEvent(cancelEvent)

          setTimeout(() => {
            expect(spy).not.toHaveBeenCalled()
            expect(dialogEl.open).toBeTrue()
            resolve()
          }, 10)
        })

        dialog.show()
      })
    })

    it('should show static backdrop animation when escape pressed and keyboard = false', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          keyboard: false
        })

        const spy = spyOn(dialog, '_triggerBackdropTransition').and.callThrough()

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const cancelEvent = createEvent('cancel', { cancelable: true })
          dialogEl.dispatchEvent(cancelEvent)

          setTimeout(() => {
            expect(spy).toHaveBeenCalled()
            resolve()
          }, 10)
        })

        dialog.show()
      })
    })
  })

  describe('dispose', () => {
    it('should dispose a dialog', () => {
      fixtureEl.innerHTML = '<dialog class="modal" id="exampleDialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)

      expect(Modal.getInstance(dialogEl)).toEqual(dialog)

      const spyOff = spyOn(EventHandler, 'off')

      dialog.dispose()

      expect(Modal.getInstance(dialogEl)).toBeNull()
      expect(spyOff).toHaveBeenCalled()
    })

    it('should close the dialog and restore body scroll when disposed while open', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal" id="exampleDialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialogEl.open).toBeTrue()
          expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()

          dialog.dispose()

          expect(dialogEl.open).toBeFalse()
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should hold page announcements from the moment it is disposed while open', async () => {
      fixtureEl.innerHTML = '<dialog class="modal modal-instant"><div class="modal-dialog"><div class="modal-content"></div></div></dialog>'
      const dialog = new Modal(fixtureEl.querySelector('.modal'))
      const messages = () => [...document.body.querySelector(':scope > [data-coreui-live-announcer] > [aria-live="polite"]').children].map(message => message.textContent)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      try {
        announce('Before')
        vi.advanceTimersByTime(100)
        await dialog.show()
        vi.advanceTimersByTime(300)

        dialog.dispose()
        announce('After')
        vi.advanceTimersByTime(499)
        expect(messages()).toEqual(['Before'])

        vi.advanceTimersByTime(1)
        expect(messages()).toEqual(['Before', 'After'])
      } finally {
        vi.useRealTimers()
        document.body.querySelector(':scope > [data-coreui-live-announcer]')?.remove()
      }
    })

    it('should not hold page announcements when it is disposed closed', () => {
      fixtureEl.innerHTML = '<dialog class="modal modal-instant"><div class="modal-dialog"><div class="modal-content"></div></div></dialog>'
      const dialog = new Modal(fixtureEl.querySelector('.modal'))
      const messages = () => [...document.body.querySelector(':scope > [data-coreui-live-announcer] > [aria-live="polite"]').children].map(message => message.textContent)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      try {
        announce('Before')
        vi.advanceTimersByTime(100)

        dialog.dispose()
        announce('After')
        vi.advanceTimersByTime(1)
        expect(messages()).toEqual(['Before', 'After'])
      } finally {
        vi.useRealTimers()
        document.body.querySelector(':scope > [data-coreui-live-announcer]')?.remove()
      }
    })

    it('should remove the native cancel listener on dispose', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal" id="exampleDialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)
        const spy = jasmine.createSpy('cancel')

        dialogEl.addEventListener('cancel.coreui.modal', spy)

        dialog.dispose()

        // After dispose, a native cancel event must not reach the component
        dialogEl.dispatchEvent(createEvent('cancel', { cancelable: true }))

        setTimeout(() => {
          expect(spy).not.toHaveBeenCalled()
          resolve()
        }, 10)
      })
    })

    it('should keep a consumer cancel listener after dispose', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)
      const consumerSpy = jasmine.createSpy('consumerCancel')

      // A consumer registers its own native cancel listener via EventHandler
      EventHandler.on(dialogEl, 'cancel', consumerSpy)

      dialog.dispose()

      // dispose removes only the component's handler; the consumer's survives
      dialogEl.dispatchEvent(createEvent('cancel', { cancelable: true }))

      expect(consumerSpy).toHaveBeenCalled()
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
          `<button type="button" id="${id}-trigger" data-coreui-toggle="modal" data-coreui-target="#${id}">Open</button>`,
          `<dialog class="modal" id="${id}">`,
          '<button type="button" class="btn-close" data-coreui-dismiss="modal" aria-label="Close"></button>',
          '<input type="text">',
          '</dialog>'
        ].join(''))

        const element = fixtureEl.querySelector(`#${id}`)

        return {
          element,
          instance: Modal.getOrCreateInstance(element, config),
          trigger: fixtureEl.querySelector(`#${id}-trigger`)
        }
      }

      const disposeOn = (target, type, instance) => {
        target.addEventListener(type, () => instance.dispose(), { capture: true, once: true })
      }

      const scrollIsLocked = () => document.documentElement.classList.contains('dialog-open') || document.documentElement.style.overflow !== ''

      it('should not throw from show() when a show listener disposes it', async () => {
        const { element, instance } = mount()

        disposeOn(element, 'show.coreui.modal', instance)

        expect(await collectErrors(() => instance.show())).toEqual([])
        expect(element.open).toBeFalse()
        expect(scrollIsLocked()).toBeFalse()
      })

      it('should open from its trigger without an error when a show listener disposes it', async () => {
        const { element, instance, trigger } = mount()

        disposeOn(element, 'show.coreui.modal', instance)

        expect(await collectErrors(() => trigger.click())).toEqual([])
        expect(element.open).toBeFalse()
      })

      it('should close from the dismiss button without an error when a hide listener disposes it', async () => {
        const { element, instance } = mount()

        await instance.show()
        disposeOn(element, 'hide.coreui.modal', instance)

        expect(await collectErrors(() => element.querySelector('.btn-close').click())).toEqual([])
        expect(element.open).toBeFalse()
        expect(scrollIsLocked()).toBeFalse()
      })

      it('should not throw from hide() when a hide listener disposes it', async () => {
        const { element, instance } = mount()

        await instance.show()
        disposeOn(element, 'hide.coreui.modal', instance)

        expect(await collectErrors(() => instance.hide())).toEqual([])
        expect(element.open).toBeFalse()
      })

      it('should close on a cancel request without an error when a cancel listener disposes it', async () => {
        const { element, instance } = mount()

        await instance.show()
        disposeOn(element, 'cancel.coreui.modal', instance)

        expect(await collectErrors(() => element.dispatchEvent(createEvent('cancel', { cancelable: true })))).toEqual([])
        expect(element.open).toBeFalse()
        expect(scrollIsLocked()).toBeFalse()
      })

      it('should close a non-modal modal on Escape without an error when a cancel listener disposes it', async () => {
        const { element, instance } = mount('target', { modal: false })

        await instance.show()
        disposeOn(element, 'cancel.coreui.modal', instance)

        expect(await collectErrors(() => {
          element.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
        })).toEqual([])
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
    it('should leave the focus the page moves in hidden where the page put it', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="open" data-coreui-toggle="modal" data-coreui-target="#m">Open</button>',
        '<button type="button" id="other">Other</button>',
        '<dialog id="m" class="modal modal-instant"><button type="button">Close</button></dialog>'
      ].join('')
      const [open, other, modalEl] = ['#open', '#other', '#m'].map(selector => fixtureEl.querySelector(selector))
      modalEl.addEventListener('hidden.coreui.modal', () => other.focus())

      open.focus()
      open.click()
      await Modal.getInstance(modalEl).hide()

      expect(document.activeElement).toBe(other)
    })

    it('should give the focus back before hidden', async () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="open" data-coreui-toggle="modal" data-coreui-target="#m">Open</button>',
        '<dialog id="m" class="modal modal-instant"><button type="button">Close</button></dialog>'
      ].join('')
      const [open, modalEl] = ['#open', '#m'].map(selector => fixtureEl.querySelector(selector))
      let focusedOnHidden
      modalEl.addEventListener('hidden.coreui.modal', () => {
        focusedOnHidden = document.activeElement
      })

      open.focus()
      open.click()
      modalEl.querySelector('button').focus()
      await Modal.getInstance(modalEl).hide()

      expect(focusedOnHidden).toBe(open)
    })

    it('should give the focus back to the button the user pressed when the press did not focus it', async () => {
      fixtureEl.innerHTML = '<button type="button" id="open">Open</button><dialog class="modal modal-instant"><button type="button">Close</button></dialog>'
      const open = fixtureEl.querySelector('#open')
      const modal = new Modal(fixtureEl.querySelector('dialog'))

      open.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
      await modal.show()
      await modal.hide()

      expect(document.activeElement).toBe(open)
    })

    it('should toggle dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button type="button" data-coreui-toggle="modal" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="modal"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="modal"]')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialogEl.open).toBeTrue()
          setTimeout(() => trigger.click(), 10)
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          expect(dialogEl.open).toBeFalse()
          resolve()
        })

        trigger.click()
      })
    })

    it('should not open the dialog when the show event is prevented', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button type="button" data-coreui-toggle="modal" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="modal"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="modal"]')

        dialogEl.addEventListener('show.coreui.modal', event => event.preventDefault())

        trigger.click()

        setTimeout(() => {
          expect(dialogEl.open).toBeFalse()
          resolve()
        }, 10)
      })
    })

    it('should not recreate a new dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button type="button" data-coreui-toggle="modal" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="modal"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="modal"]')

        const spy = spyOn(dialog, 'toggle').and.callThrough()

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        trigger.click()
      })
    })

    it('should prevent default when the trigger is <a> or <area>', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<a data-coreui-toggle="modal" href="#" data-coreui-target="#exampleDialog"></a>',
          '<dialog id="exampleDialog" class="modal"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="modal"]')

        const spy = spyOn(Event.prototype, 'preventDefault').and.callThrough()

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialogEl.open).toBeTrue()
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        trigger.click()
      })
    })

    it('should focus the trigger on hide', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button data-coreui-toggle="modal" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="modal"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="modal"]')

        const spy = spyOn(trigger, 'focus')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const dialog = Modal.getInstance(dialogEl)
          dialog.hide()
        })

        const hideListener = () => {
          setTimeout(() => {
            expect(spy).toHaveBeenCalledWith({ preventScroll: true })
            resolve()
          }, 20)
        }

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          hideListener()
        })

        trigger.click()
      })
    })

    it('should use data attributes for config', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button data-coreui-toggle="modal" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="modal" data-coreui-backdrop="static"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="modal"]')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const dialog = Modal.getInstance(dialogEl)
          expect(dialog._config.backdrop).toEqual('static')
          resolve()
        })

        trigger.click()
      })
    })
  })

  describe('dialog swapping', () => {
    it('should swap dialogs when trigger is inside an open dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button data-coreui-toggle="modal" data-coreui-target="#dialog1">Open first</button>',
          '<dialog id="dialog1" class="modal">',
          '  <button data-coreui-toggle="modal" data-coreui-target="#dialog2">Go to second</button>',
          '</dialog>',
          '<dialog id="dialog2" class="modal"></dialog>'
        ].join('')

        const dialog1El = fixtureEl.querySelector('#dialog1')
        const dialog2El = fixtureEl.querySelector('#dialog2')
        const firstTrigger = fixtureEl.querySelector('[data-coreui-target="#dialog1"]')
        const swapTrigger = dialog1El.querySelector('[data-coreui-target="#dialog2"]')

        dialog1El.addEventListener('shown.coreui.modal', () => {
          // Now click the swap trigger inside dialog1
          swapTrigger.click()
        })

        dialog2El.addEventListener('shown.coreui.modal', () => {
          expect(dialog2El.open).toBeTrue()
        })

        dialog1El.addEventListener('hidden.coreui.modal', () => {
          expect(dialog1El.open).toBeFalse()
          expect(dialog2El.open).toBeTrue()
          resolve()
        })

        firstTrigger.click()
      })
    })

    const mountSwap = () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="open" data-coreui-toggle="modal" data-coreui-target="#dialog1">Open first</button>',
        '<dialog id="dialog1" class="modal modal-instant"><button type="button" id="next" data-coreui-toggle="modal" data-coreui-target="#dialog2">Go to second</button></dialog>',
        '<dialog id="dialog2" class="modal modal-instant"><button type="button">Close</button></dialog>'
      ].join('')
      return ['#open', '#dialog1', '#next', '#dialog2'].map(selector => fixtureEl.querySelector(selector))
    }

    it('should give the focus back to the page trigger when the modal swapped in closes', async () => {
      const [open, , next, dialog2] = mountSwap()

      open.focus()
      open.click()
      next.focus()
      next.click()
      await Modal.getInstance(dialog2).hide()

      expect(document.activeElement).toBe(open)
    })

    it('should keep a modal-instant class the page gave the outgoing modal', () => {
      const [open, dialog1, next] = mountSwap()

      open.click()
      next.click()

      expect(dialog1.open).toBeFalse()
      expect(dialog1.classList.contains('modal-instant')).toBeTrue()
    })

    describe('mid-swap and rejected swaps', () => {
      const once = (element, type) => new Promise(resolve => {
        element.addEventListener(type, resolve, { once: true })
      })

      const mount = (secondAttributes = '', firstAttributes = '') => {
        fixtureEl.innerHTML = [
          '<button id="open" data-coreui-toggle="modal" data-coreui-target="#first">Open first</button>',
          `<dialog id="first" ${firstAttributes || 'class="modal"'}>`,
          '  <button id="to-second" data-coreui-toggle="modal" data-coreui-target="#second">Go to second</button>',
          '</dialog>',
          `<dialog id="second" ${secondAttributes || 'class="modal"'}>`,
          '  <button id="to-first" data-coreui-toggle="modal" data-coreui-target="#first">Back to first</button>',
          '</dialog>'
        ].join('')

        return ['#open', '#first', '#second', '#to-second', '#to-first'].map(selector => fixtureEl.querySelector(selector))
      }

      it('should not open both modals when a swap trigger is clicked mid-swap, and swap back once the incoming one is shown', async () => {
        const [open, first, second, toSecond, toFirst] = mount()
        open.click()
        await once(first, 'shown.coreui.modal')

        const secondShown = once(second, 'shown.coreui.modal')
        toSecond.click()
        toFirst.click()

        expect([first.open, second.open]).toEqual([false, true])

        await secondShown
        const firstShown = once(first, 'shown.coreui.modal')
        toFirst.click()
        await firstShown

        expect([first.open, second.open]).toEqual([true, false])
      })

      it('should swap back from an instant modal', async () => {
        const [open, first, second, toSecond, toFirst] = mount('class="modal modal-instant"')
        open.click()
        await once(first, 'shown.coreui.modal')

        toSecond.click()

        expect(second.classList.contains('modal-swap-in')).toBeFalse()

        const firstShown = once(first, 'shown.coreui.modal')
        toFirst.click()
        await firstShown

        expect([first.open, second.open]).toEqual([true, false])
      })

      it('should not swap out of a modal that is still opening', async () => {
        const [open, first, second, toSecond] = mount()
        const firstShown = once(first, 'shown.coreui.modal')
        open.click()
        toSecond.click()

        expect([first.open, second.open]).toEqual([true, false])
        await firstShown
      })

      it('should drop the swap-in class of a modal closed while it swaps in', async () => {
        const [open, , second, toSecond] = mount()
        open.click()
        await once(fixtureEl.querySelector('#first'), 'shown.coreui.modal')
        toSecond.click()
        const hidden = once(second, 'hidden.coreui.modal')
        await Modal.getInstance(second).hide()
        await hidden

        expect(second.classList.contains('modal-swap-in')).toBeFalse()
      })

      it('should not swap into a modal that is already open', async () => {
        const [, first, second, toSecond] = mount('class="modal" data-coreui-modal="false"', 'class="modal" data-coreui-modal="false"')
        await Modal.getOrCreateInstance(first).show()
        await Modal.getOrCreateInstance(second).show()
        toSecond.click()

        expect([first.open, second.open, second.classList.contains('modal-swap-in')]).toEqual([true, true, false])
      })

      it('should close the modal from a toggle inside it that targets the same modal', async () => {
        fixtureEl.innerHTML = '<dialog class="modal modal-instant" id="self"><button type="button" data-coreui-toggle="modal" data-coreui-target="#self">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        await Modal.getOrCreateInstance(modalEl).show()

        modalEl.querySelector('button').click()

        expect(modalEl.open).toBeFalse()
      })

      it('should close the modal on a double click of a toggle inside it that targets the same modal', async () => {
        fixtureEl.innerHTML = '<dialog class="modal" id="self"><button type="button" data-coreui-toggle="modal" data-coreui-target="#self">Close</button></dialog>'
        const modalEl = fixtureEl.querySelector('dialog')
        await Modal.getOrCreateInstance(modalEl).show()

        modalEl.querySelector('button').click()
        modalEl.querySelector('button').click()
        await new Promise(resolve => {
          setTimeout(resolve, 50)
        })

        expect(modalEl.open).toBeFalse()
      })

      it('should not swap into a modal that is still closing', async () => {
        const [, first, second, toSecond] = mount('class="modal" data-coreui-modal="false"', 'class="modal" data-coreui-modal="false"')
        await Modal.getOrCreateInstance(second).show()
        await Modal.getOrCreateInstance(first).show()
        Modal.getInstance(second).hide()
        toSecond.click()

        expect([first.open, second.classList.contains('hiding'), second.classList.contains('modal-swap-in')]).toEqual([true, true, false])
      })

      it('should keep the current modal open when the incoming one cancels its show', async () => {
        const [open, first, second, toSecond] = mount()
        open.click()
        await once(first, 'shown.coreui.modal')
        second.addEventListener('show.coreui.modal', event => event.preventDefault(), { once: true })
        toSecond.click()

        expect([first.open, second.open]).toEqual([true, false])
      })

      it('should not open the incoming modal when the current one cancels its hide', async () => {
        const [open, first, second, toSecond] = mount()
        open.click()
        await once(first, 'shown.coreui.modal')
        first.addEventListener('hide.coreui.modal', event => event.preventDefault(), { once: true })
        toSecond.click()

        expect([first.open, second.open]).toEqual([true, false])
      })

      it('should clear the swap mark when the incoming modal is disposed mid-swap', async () => {
        const [open, first, second, toSecond, toFirst] = mount()
        open.click()
        await once(first, 'shown.coreui.modal')
        toSecond.click()
        Modal.getInstance(second).dispose()

        expect(second.classList.contains('modal-swap-in')).toBeFalse()

        const secondShown = once(second, 'shown.coreui.modal')
        Modal.getOrCreateInstance(second).show()
        await secondShown
        const firstShown = once(first, 'shown.coreui.modal')
        toFirst.click()

        expect([first.open, second.open]).toEqual([true, false])
        await firstShown
      })
    })
  })

  describe('getInstance', () => {
    it('should return dialog instance', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')
      const dialog = new Modal(dialogEl)

      expect(Modal.getInstance(dialogEl)).toEqual(dialog)
      expect(Modal.getInstance(dialogEl)).toBeInstanceOf(Modal)
    })

    it('should return null when there is no dialog instance', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')

      expect(Modal.getInstance(dialogEl)).toBeNull()
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return dialog instance', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')
      const dialog = new Modal(dialogEl)

      expect(Modal.getOrCreateInstance(dialogEl)).toEqual(dialog)
      expect(Modal.getInstance(dialogEl)).toEqual(Modal.getOrCreateInstance(dialogEl, {}))
      expect(Modal.getOrCreateInstance(dialogEl)).toBeInstanceOf(Modal)
    })

    it('should return new instance when there is no dialog instance', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')

      expect(Modal.getInstance(dialogEl)).toBeNull()
      expect(Modal.getOrCreateInstance(dialogEl)).toBeInstanceOf(Modal)
    })

    it('should return new instance when there is no dialog instance with given configuration', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')

      expect(Modal.getInstance(dialogEl)).toBeNull()
      const dialog = Modal.getOrCreateInstance(dialogEl, {
        backdrop: 'static'
      })
      expect(dialog).toBeInstanceOf(Modal)
      expect(dialog._config.backdrop).toEqual('static')
    })

    it('should return the instance when exists without given configuration', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')
      const dialog = new Modal(dialogEl, {
        backdrop: 'static'
      })
      expect(Modal.getInstance(dialogEl)).toEqual(dialog)

      const dialog2 = Modal.getOrCreateInstance(dialogEl, {
        backdrop: true
      })
      expect(dialog).toBeInstanceOf(Modal)
      expect(dialog2).toEqual(dialog)

      expect(dialog2._config.backdrop).toEqual('static')
    })
  })

  describe('child component cleanup', () => {
    for (const [name, Tip] of [['tooltip', Tooltip], ['popover', Popover]]) {
      it(`should hide a ${name} created from code inside the dialog when the dialog closes`, () => {
        return new Promise(resolve => {
          fixtureEl.innerHTML = '<dialog class="modal"><button type="button" title="Tip" data-coreui-content="Body">Hover</button></dialog>'

          const dialogEl = fixtureEl.querySelector('.modal')
          const trigger = dialogEl.querySelector('button')
          const dialog = new Modal(dialogEl)
          const tip = new Tip(trigger, { animation: false })
          let tipHidden = false

          trigger.addEventListener(`hidden.coreui.${name}`, () => {
            tipHidden = true
          })

          dialogEl.addEventListener('shown.coreui.modal', () => {
            trigger.addEventListener(`shown.coreui.${name}`, () => dialog.hide(), { once: true })
            tip.show()
          })

          dialogEl.addEventListener('hidden.coreui.modal', () => {
            expect(tipHidden).toBeTrue()
            tip.dispose()
            resolve()
          })

          dialog.show()
        })
      })
    }

    it('should hide toast instances inside dialog when dialog closes', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog class="modal">',
          '  <div class="toast show">Toast content</div>',
          '</dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.modal')
        const toastEl = fixtureEl.querySelector('.toast')
        const dialog = new Modal(dialogEl)

        const fakeToast = { hide: jasmine.createSpy('toastHide') }
        Data.set(toastEl, 'coreui.toast', fakeToast)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          dialog.hide()
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          expect(fakeToast.hide).toHaveBeenCalled()
          Data.remove(toastEl, 'coreui.toast')
          resolve()
        })

        dialog.show()
      })
    })
  })

  describe('stacked modals', () => {
    it('should keep dialog-open on the root element when closing one of two open modal dialogs', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog id="dialog1" class="modal"></dialog>',
          '<dialog id="dialog2" class="modal"></dialog>'
        ].join('')

        const dialog1El = fixtureEl.querySelector('#dialog1')
        const dialog2El = fixtureEl.querySelector('#dialog2')
        const dialog1 = new Modal(dialog1El)
        const dialog2 = new Modal(dialog2El)

        dialog1El.addEventListener('shown.coreui.modal', () => {
          dialog2.show()
        })

        dialog2El.addEventListener('shown.coreui.modal', () => {
          expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
          dialog1.hide()
        })

        dialog1El.addEventListener('hidden.coreui.modal', () => {
          expect(dialog2El.open).toBeTrue()
          expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
          dialog2.hide()
        })

        dialog2El.addEventListener('hidden.coreui.modal', () => {
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        dialog1.show()
      })
    })
  })

  describe('modal-instant', () => {
    it('should show and fire shown event when modal-instant class is present', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal modal-instant"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          expect(dialog._isTransitioning).toBeFalse()
          expect(dialogEl.open).toBeTrue()
          resolve()
        })

        dialog.show()
      })
    })

    it('should not report as animated when modal-instant is present', () => {
      fixtureEl.innerHTML = '<dialog class="modal modal-instant"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)

      expect(dialog._isAnimated()).toBeFalse()
    })

    it('should report as animated when modal-instant is not present', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const dialog = new Modal(dialogEl)

      expect(dialog._isAnimated()).toBeTrue()
    })
  })

  describe('hiding class', () => {
    it('should add hiding class during hide and remove after hidden', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl)

        dialogEl.addEventListener('shown.coreui.modal', () => {
          dialog.hide()
          // hiding class should be present during the transition
          expect(dialogEl.classList.contains('hiding')).toBeTrue()
        })

        dialogEl.addEventListener('hidden.coreui.modal', () => {
          expect(dialogEl.classList.contains('hiding')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should remove hiding class when disposed during the exit transition', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const modalEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(modalEl)
      const shown = new Promise(resolve => {
        modalEl.addEventListener('shown.coreui.modal', resolve, { once: true })
      })

      modal.show()
      await shown
      modal.hide()

      expect(modalEl.classList.contains('hiding')).toBeTrue()

      modal.dispose()

      expect(modalEl.classList.contains('hiding')).toBeFalse()
    })

    it('should fire hidden once and release the scroll when closed during the exit transition', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const modalEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(modalEl)
      const shown = new Promise(resolve => {
        modalEl.addEventListener('shown.coreui.modal', resolve, { once: true })
      })
      let hiddenCount = 0

      modalEl.addEventListener('hidden.coreui.modal', () => {
        hiddenCount++
      })

      modal.show()
      await shown
      modal.hide()
      modalEl.close()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(hiddenCount).toEqual(1)
      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
    })

    it('should release the scroll and still catch a later native close when the exit loses the open attribute', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const modalEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(modalEl)
      const next = type => new Promise(resolve => {
        modalEl.addEventListener(`${type}.coreui.modal`, resolve, { once: true })
      })
      let hiddenCount = 0

      let shown = next('shown')
      modal.show()
      await shown

      const hidden = next('hidden')
      modal.hide()
      modalEl.removeAttribute('open')
      await hidden

      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()

      shown = next('shown')
      modal.show()
      await shown
      modalEl.addEventListener('hidden.coreui.modal', () => {
        hiddenCount++
      })
      modalEl.close()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(hiddenCount).toEqual(1)
      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
    })

    it('should keep a dialog shown by an instance that replaced one during the exit transition', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const modalEl = fixtureEl.querySelector('.modal')
      const shown = new Promise(resolve => {
        modalEl.addEventListener('shown.coreui.modal', resolve, { once: true })
      })
      let hiddenCount = 0

      modalEl.addEventListener('hidden.coreui.modal', () => {
        hiddenCount++
      })

      const first = new Modal(modalEl)
      first.show()
      await shown
      first.hide()
      new Modal(modalEl).show()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(modalEl.open).toBeTrue()
      expect(hiddenCount).toEqual(0)
    })

    it('should not fire hidden on an instance that replaced one during the exit transition and was never shown', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const modalEl = fixtureEl.querySelector('.modal')
      const shown = new Promise(resolve => {
        modalEl.addEventListener('shown.coreui.modal', resolve, { once: true })
      })
      let hiddenCount = 0

      modalEl.addEventListener('hidden.coreui.modal', () => {
        hiddenCount++
      })

      const first = new Modal(modalEl)
      first.show()
      await shown
      first.hide()
      const second = new Modal(modalEl)
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(modalEl.open).toBeFalse()
      expect(Modal.getInstance(modalEl)).toBe(second)
      expect(hiddenCount).toEqual(0)
    })

    it('should keep a dialog shown by a new instance right after the open one was disposed', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const modalEl = fixtureEl.querySelector('.modal')
      const shown = new Promise(resolve => {
        modalEl.addEventListener('shown.coreui.modal', resolve, { once: true })
      })
      const first = new Modal(modalEl)

      first.show()
      await shown
      first.dispose()
      Modal.getOrCreateInstance(modalEl).show()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(modalEl.open).toBeTrue()
      expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
    })
  })

  describe('hidePrevented', () => {
    it('should not add modal-static class when hidePrevented is default prevented', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          backdrop: 'static'
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          dialogEl.addEventListener('hidePrevented.coreui.modal', event => {
            event.preventDefault()

            setTimeout(() => {
              expect(dialogEl.classList.contains('modal-static')).toBeFalse()
              resolve()
            }, 10)
          })

          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)
        })

        dialog.show()
      })
    })
  })

  describe('non-modal keyboard', () => {
    it('should fire cancel.coreui.modal event on Escape for non-modal dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          modal: false,
          keyboard: true
        })

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Escape'
          dialogEl.dispatchEvent(keydownEvent)
        })

        dialogEl.addEventListener('cancel.coreui.modal', () => {
          resolve()
        })

        dialog.show()
      })
    })

    it('should not close and not trigger backdrop transition for non-modal with keyboard = false on Escape', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

        const dialogEl = fixtureEl.querySelector('.modal')
        const dialog = new Modal(dialogEl, {
          modal: false,
          keyboard: false
        })

        const hideSpy = spyOn(dialog, 'hide')
        const backdropSpy = spyOn(dialog, '_triggerBackdropTransition')

        dialogEl.addEventListener('shown.coreui.modal', () => {
          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Escape'
          dialogEl.dispatchEvent(keydownEvent)

          setTimeout(() => {
            expect(hideSpy).not.toHaveBeenCalled()
            expect(backdropSpy).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        dialog.show()
      })
    })
  })

  describe('jQueryInterface', () => {
    it('should create a modal', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')

      jQueryMock.fn.modal = Modal.jQueryInterface
      jQueryMock.elements = [dialogEl]

      jQueryMock.fn.modal.call(jQueryMock)

      expect(Modal.getInstance(dialogEl)).not.toBeNull()
    })

    it('should create a modal with given config', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')

      jQueryMock.fn.modal = Modal.jQueryInterface
      jQueryMock.elements = [dialogEl]

      jQueryMock.fn.modal.call(jQueryMock, { keyboard: false })

      const modal = Modal.getInstance(dialogEl)
      expect(modal).not.toBeNull()
      expect(modal._config.keyboard).toBeFalse()
    })

    it('should not re create a modal', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(dialogEl)

      jQueryMock.fn.modal = Modal.jQueryInterface
      jQueryMock.elements = [dialogEl]

      jQueryMock.fn.modal.call(jQueryMock)

      expect(Modal.getInstance(dialogEl)).toEqual(modal)
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const action = 'undefinedMethod'

      jQueryMock.fn.modal = Modal.jQueryInterface
      jQueryMock.elements = [dialogEl]

      expect(() => {
        jQueryMock.fn.modal.call(jQueryMock, action)
      }).toThrowError(TypeError, `No method named "${action}"`)
    })

    it('should call show method', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'

      const dialogEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(dialogEl)

      jQueryMock.fn.modal = Modal.jQueryInterface
      jQueryMock.elements = [dialogEl]

      const spy = spyOn(modal, 'show')

      jQueryMock.fn.modal.call(jQueryMock, 'show')

      expect(spy).toHaveBeenCalled()
    })
  })

  describe('legacy markup', () => {
    it('should rebuild v5 markup into a native <dialog> inside a shell', () => {
      fixtureEl.innerHTML = [
        '<div class="modal fade" id="legacyModal" data-coreui-keyboard="false" aria-labelledby="legacyLabel">',
        '  <div class="modal-dialog modal-lg modal-dialog-centered">',
        '    <div class="modal-content">',
        '      <div class="modal-header"><h5 class="modal-title" id="legacyLabel">Title</h5></div>',
        '      <div class="modal-body">Body</div>',
        '    </div>',
        '  </div>',
        '</div>'
      ].join('')

      const legacyEl = fixtureEl.querySelector('#legacyModal')
      const modal = new Modal(legacyEl)

      const dialogEl = legacyEl.querySelector('dialog')
      expect(dialogEl).not.toBeNull()
      expect(modal._element).toEqual(dialogEl)

      expect(dialogEl.id).toEqual('legacyModal')
      expect(dialogEl.getAttribute('data-coreui-keyboard')).toEqual('false')
      expect(dialogEl.getAttribute('aria-labelledby')).toEqual('legacyLabel')
      expect(dialogEl.classList.contains('modal')).toBeTrue()
      expect(dialogEl.classList.contains('modal-lg')).toBeTrue()
      expect(dialogEl.classList.contains('fade')).toBeFalse()
      expect(dialogEl.classList.contains('modal-instant')).toBeFalse()
      expect(dialogEl.querySelector('.modal-dialog')).toBeNull()
      expect(dialogEl.querySelector('.modal-content')).toBeNull()
      expect(dialogEl.querySelector('.modal-header')).not.toBeNull()
      expect(dialogEl.querySelector('.modal-body')).not.toBeNull()

      expect(legacyEl.hasAttribute('data-coreui-legacy-shell')).toBeTrue()
      expect(legacyEl.hasAttribute('id')).toBeFalse()
      expect(legacyEl.style.display).toEqual('contents')
    })

    it('should map the missing .fade class to .modal-instant', () => {
      fixtureEl.innerHTML = [
        '<div class="modal">',
        '  <div class="modal-dialog modal-dialog-scrollable"><div class="modal-content"></div></div>',
        '</div>'
      ].join('')

      const legacyEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(legacyEl)

      expect(modal._element.classList.contains('modal-instant')).toBeTrue()
      expect(modal._element.classList.contains('modal-scrollable')).toBeTrue()
      expect(modal._element.classList.contains('modal-dialog-scrollable')).toBeFalse()
    })

    it('should keep events reachable through the pre-migration reference', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="modal"><div class="modal-dialog"><div class="modal-content"></div></div></div>'

        const legacyEl = fixtureEl.querySelector('.modal')
        const modal = new Modal(legacyEl)

        legacyEl.addEventListener('shown.coreui.modal', () => {
          expect(modal._element.open).toBeTrue()
          resolve()
        })

        modal.show()
      })
    })

    it('should resolve getInstance and getOrCreateInstance through the shell', () => {
      fixtureEl.innerHTML = '<div class="modal"><div class="modal-dialog"><div class="modal-content"></div></div></div>'

      const legacyEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(legacyEl)

      expect(Modal.getInstance(legacyEl)).toEqual(modal)
      expect(Modal.getOrCreateInstance(legacyEl)).toEqual(modal)
    })

    it('should swap into a migrated modal with the swap class on its dialog', async () => {
      fixtureEl.innerHTML = [
        '<dialog class="modal" id="first"><button type="button" data-coreui-toggle="modal" data-coreui-target="#legacyModal">Next</button></dialog>',
        '<div class="modal fade" id="legacyModal"><div class="modal-dialog"><div class="modal-content"></div></div></div>'
      ].join('')
      await Modal.getOrCreateInstance(fixtureEl.querySelector('#first')).show()

      fixtureEl.querySelector('#first button').click()

      expect(fixtureEl.querySelector('dialog#legacyModal').classList.contains('modal-swap-in')).toBeTrue()
    })

    it('should open a migrated modal from a data-api trigger', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button type="button" data-coreui-toggle="modal" data-coreui-target="#legacyModal"></button>',
          '<div class="modal fade" id="legacyModal"><div class="modal-dialog"><div class="modal-content"></div></div></div>'
        ].join('')

        const trigger = fixtureEl.querySelector('button')

        fixtureEl.addEventListener('shown.coreui.modal', () => {
          const dialogEl = fixtureEl.querySelector('dialog.modal')
          expect(dialogEl.open).toBeTrue()
          resolve()
        })

        trigger.click()
      })
    })
  })
})
