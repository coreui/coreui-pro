import { userEvent } from 'vitest/browser'
import ContextMenu from '../../src/context-menu.js'
import DatePicker from '../../src/date-picker.js'
import Data from '../../src/dom/data.js'
import EventHandler from '../../src/dom/event-handler.js'
import Dialog from '../../src/dialog.js'
import Dropdown from '../../src/dropdown.js'
import MultiSelect from '../../src/multi-select.js'
import Popover from '../../src/popover.js'
import Tooltip from '../../src/tooltip.js'
import { registerLayer, unregisterLayer } from '../../src/util/layers.js'
import {
  clearBodyAndDocument, clearFixture, createEvent, getFixture, jQueryMock
} from '../helpers/fixture.js'

describe('Dialog', () => {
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
      expect(Dialog.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(Dialog.Default).toEqual(jasmine.any(Object))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Dialog.DATA_KEY).toEqual('coreui.dialog')
    })
  })

  describe('constructor', () => {
    it('should take care of element either passed as a CSS selector or DOM element', () => {
      fixtureEl.innerHTML = '<dialog class="dialog" id="testDialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialogBySelector = new Dialog('#testDialog')
      expect(dialogBySelector._element).toEqual(dialogEl)

      const dialogByElement = new Dialog(dialogEl)
      expect(dialogByElement._element).toEqual(dialogEl)
    })
  })

  describe('toggle', () => {
    it('should toggle the dialog open state', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          expect(dialogEl.open).toBeTrue()
          dialog.toggle()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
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
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('show.coreui.dialog', event => {
          expect(event).toBeDefined()
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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
          '<dialog class="dialog"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const trigger = fixtureEl.querySelector('#trigger')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('show.coreui.dialog', event => {
          expect(event.relatedTarget).toEqual(trigger)
        })

        dialogEl.addEventListener('shown.coreui.dialog', event => {
          expect(event.relatedTarget).toEqual(trigger)
          resolve()
        })

        dialog.show(trigger)
      })
    })

    it('should do nothing if a dialog is already open', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      // Manually open the dialog
      dialogEl.showModal()

      const spy = spyOn(EventHandler, 'trigger')
      dialog.show()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should do nothing if a dialog is transitioning', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      const spy = spyOn(EventHandler, 'trigger')
      dialog._isTransitioning = true

      dialog.show()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should not fire shown event when show is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('show.coreui.dialog', event => {
          event.preventDefault()

          const expectedDone = () => {
            expect().nothing()
            resolve()
          }

          setTimeout(expectedDone, 10)
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          reject(new Error('shown event triggered'))
        })

        dialog.show()
      })
    })

    it('should set is transitioning if fade class is present', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog fade"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('show.coreui.dialog', () => {
          setTimeout(() => {
            expect(dialog._isTransitioning).toBeTrue()
          })
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          expect(dialog._isTransitioning).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should close dialog when a click occurred on data-coreui-dismiss="dialog" inside dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog class="dialog">',
          '  <div class="dialog-header">',
          '    <button type="button" data-coreui-dismiss="dialog"></button>',
          '  </div>',
          '</dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const btnClose = fixtureEl.querySelector('[data-coreui-dismiss="dialog"]')
        const dialog = new Dialog(dialogEl)

        const spy = spyOn(dialog, 'hide').and.callThrough()

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          btnClose.click()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        dialog.show()
      })
    })
  })

  describe('hide', () => {
    it('should close while it opens and report no shown', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog"><button type="button">Close</button></dialog>'
      const element = fixtureEl.querySelector('dialog')
      const instance = new Dialog(element)
      const events = []
      for (const name of ['shown', 'hide', 'hidden']) {
        element.addEventListener(`${name}.coreui.dialog`, () => events.push(name))
      }

      const shown = instance.show()
      await instance.hide()
      await shown

      expect(element.open).toBeFalse()
      expect(events).toEqual(['hide', 'hidden'])
    })

    it('should hide a dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialog.hide()
        })

        dialogEl.addEventListener('hide.coreui.dialog', event => {
          expect(event).toBeDefined()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(dialogEl.open).toBeFalse()
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should do nothing if the dialog is not shown', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      dialog.hide()

      expect().nothing()
    })

    it('should do nothing if the dialog is transitioning', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      dialogEl.showModal()
      dialog._isTransitioning = true
      dialog.hide()

      expect().nothing()
    })

    it('should not hide a dialog if hide is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialog.hide()
        })

        const hideCallback = () => {
          setTimeout(() => {
            expect(dialogEl.open).toBeTrue()
            resolve()
          }, 10)
        }

        dialogEl.addEventListener('hide.coreui.dialog', event => {
          event.preventDefault()
          hideCallback()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          reject(new Error('should not trigger hidden'))
        })

        dialog.show()
      })
    })

    it('should close dialog when backdrop is clicked', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        const spy = spyOn(dialog, 'hide').and.callThrough()

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          // Click directly on the dialog element (backdrop area)
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        dialog.show()
      })
    })

    it('should not close dialog when clicking inside dialog content', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog class="dialog">',
          '  <div class="dialog-body">Content</div>',
          '</dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialogBody = fixtureEl.querySelector('.dialog-body')
        const dialog = new Dialog(dialogEl)

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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
  })

  describe('native close', () => {
    it('should finish the lifecycle when the dialog is closed natively', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)
        const hideSpy = jasmine.createSpy('hide')

        dialogEl.addEventListener('hide.coreui.dialog', hideSpy)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialogEl.close()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(dialogEl.open).toBeFalse()
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          expect(dialog._openedAsModal).toBeFalse()
          expect(hideSpy).not.toHaveBeenCalled()
          resolve()
        })

        dialog.show()
      })
    })

    it('should finish the lifecycle when a form with method="dialog" is submitted', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog class="dialog dialog-instant">',
          '  <form method="dialog"><button type="submit">Save</button></form>',
          '</dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialogEl.querySelector('button').click()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(dialogEl.open).toBeFalse()
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should fire hidden once when hide() closes the dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)
        const hiddenSpy = jasmine.createSpy('hidden')

        dialogEl.addEventListener('hidden.coreui.dialog', hiddenSpy)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialog.hide()
        })

        dialog.show()

        setTimeout(() => {
          expect(hiddenSpy).toHaveBeenCalledTimes(1)
          expect(dialog._closedByComponent).toBeFalse()
          resolve()
        }, 50)
      })
    })

    it('should not react to a native close after dispose', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)
        const hiddenSpy = jasmine.createSpy('hidden')

        dialogEl.addEventListener('hidden.coreui.dialog', hiddenSpy)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialog.dispose()
          dialogEl.dispatchEvent(createEvent('close'))

          setTimeout(() => {
            expect(hiddenSpy).not.toHaveBeenCalled()
            resolve()
          }, 50)
        })

        dialog.show()
      })
    })
  })

  describe('backdrop static', () => {
    it('should not close dialog when backdrop is static and backdrop is clicked', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          backdrop: 'static'
        })

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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

    it('should add dialog-static class when backdrop is static and clicked', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          backdrop: 'static'
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)

          expect(dialogEl.classList.contains('dialog-static')).toBeTrue()

          setTimeout(() => {
            expect(dialogEl.classList.contains('dialog-static')).toBeFalse()
            resolve()
          }, 300)
        })

        dialog.show()
      })
    })

    it('should fire hidePrevented.coreui.dialog event when static backdrop is clicked', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          backdrop: 'static'
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const clickEvent = new MouseEvent('click')
          Object.defineProperty(clickEvent, 'target', { value: dialogEl })
          dialogEl.dispatchEvent(clickEvent)
        })

        dialogEl.addEventListener('hidePrevented.coreui.dialog', () => {
          resolve()
        })

        dialog.show()
      })
    })
  })

  describe('non-modal dialogs', () => {
    it('should open a non-modal dialog with show() when modal = false', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          modal: false
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          expect(dialogEl.open).toBeTrue()
          expect(dialogEl.classList.contains('dialog-nonmodal')).toBeTrue()
          // Non-modal dialogs should not add dialog-open to the root element
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should remove dialog-nonmodal class on hide', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          modal: false
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          expect(dialogEl.classList.contains('dialog-nonmodal')).toBeTrue()
          dialog.hide()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(dialogEl.classList.contains('dialog-nonmodal')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should not respond to backdrop clicks for non-modal dialogs', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          modal: false
        })

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          modal: false,
          keyboard: true
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Escape'
          dialogEl.dispatchEvent(keydownEvent)
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          resolve()
        })

        dialog.show()
      })
    })

    it('should not close non-modal dialog with an escape key that ends an input composition, repeats or was handled', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, { modal: false })
        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
            dialogEl.dispatchEvent(new KeyboardEvent('keydown', {
              bubbles: true, cancelable: true, key: 'Escape', ...init
            }))
          }

          const repeated = new KeyboardEvent('keydown', {
            bubbles: true, cancelable: true, key: 'Escape', repeat: true
          })
          dialogEl.dispatchEvent(repeated)
          const handled = new KeyboardEvent('keydown', {
            bubbles: true, cancelable: true, key: 'Escape'
          })
          handled.preventDefault()
          dialogEl.dispatchEvent(handled)

          setTimeout(() => {
            expect(repeated.defaultPrevented).toBeTrue()
            expect(spy).not.toHaveBeenCalled()
            resolve()
          }, 10)
        })

        dialog.show()
      })
    })

    it('should not close non-modal dialog with escape key when keyboard = false', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          modal: false,
          keyboard: false
        })

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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
          '<button data-coreui-toggle="dialog" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="dialog" data-coreui-modal="false"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="dialog"]')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const dialog = Dialog.getInstance(dialogEl)
          expect(dialog._config.modal).toBeFalse()
          expect(dialogEl.classList.contains('dialog-nonmodal')).toBeTrue()
          resolve()
        })

        trigger.click()
      })
    })
  })

  describe('handleUpdate', () => {
    it('should exist for API consistency', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      expect(typeof dialog.handleUpdate).toEqual('function')
      // Should not throw
      dialog.handleUpdate()
    })
  })

  describe('keyboard', () => {
    it('should close dialog when escape key is pressed', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const cancelEvent = createEvent('cancel', { cancelable: true })
          dialogEl.dispatchEvent(cancelEvent)
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          resolve()
        })

        dialog.show()
      })
    })

    it('should fire cancel.coreui.dialog event when escape is pressed', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const cancelEvent = createEvent('cancel', { cancelable: true })
          dialogEl.dispatchEvent(cancelEvent)
        })

        dialogEl.addEventListener('cancel.coreui.dialog', () => {
          resolve()
        })

        dialog.show()
      })
    })

    it('should not close dialog when escape key is pressed with keyboard = false', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          keyboard: false
        })

        const spy = spyOn(dialog, 'hide')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          keyboard: false
        })

        const spy = spyOn(dialog, '_triggerBackdropTransition').and.callThrough()

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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

    it('should keep a modal dialog open and bounce on every Escape with keyboard = false', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"><button type="button">Inside</button></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl, { keyboard: false })
      const hidePrevented = jasmine.createSpy('hidePrevented')
      const hidden = jasmine.createSpy('hidden')
      dialogEl.addEventListener('hidePrevented.coreui.dialog', hidePrevented)
      dialogEl.addEventListener('hidden.coreui.dialog', hidden)

      dialog.show()
      dialogEl.querySelector('button').focus()

      await userEvent.keyboard('{Escape}{Escape}{Escape}')

      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(dialogEl.open).toBeTrue()
      expect(hidePrevented).toHaveBeenCalledTimes(3)
      expect(hidden).not.toHaveBeenCalled()
    })

    it('should keep a modal dialog open on every Escape while the focus is on the body with keyboard = false', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"><button type="button">Inside</button></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl, { keyboard: false })
      const hidePrevented = jasmine.createSpy('hidePrevented')
      const hidden = jasmine.createSpy('hidden')
      dialogEl.addEventListener('hidePrevented.coreui.dialog', hidePrevented)
      dialogEl.addEventListener('hidden.coreui.dialog', hidden)

      dialog.show()
      dialogEl.querySelector('button').focus()
      dialogEl.querySelector('button').disabled = true
      await new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      })

      expect(document.activeElement).toBe(document.body)

      await userEvent.keyboard('{Escape}{Escape}{Escape}')

      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })

      expect(dialogEl.open).toBeTrue()
      expect(hidePrevented).not.toHaveBeenCalled()
      expect(hidden).not.toHaveBeenCalled()
    })

    it('should not bounce on a repeated Escape with keyboard = false', () => {
      fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl, { keyboard: false })
      const hidePrevented = jasmine.createSpy('hidePrevented')
      dialogEl.addEventListener('hidePrevented.coreui.dialog', hidePrevented)

      dialog.show()

      const keydown = new KeyboardEvent('keydown', {
        key: 'Escape', repeat: true, bubbles: true, cancelable: true
      })
      dialogEl.dispatchEvent(keydown)

      expect(keydown.defaultPrevented).toBeTrue()
      expect(hidePrevented).not.toHaveBeenCalled()
    })

    it('should leave an Escape handled inside the dialog alone with keyboard = false', () => {
      fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"><input type="text"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl, { keyboard: false })
      const hidePrevented = jasmine.createSpy('hidePrevented')
      dialogEl.addEventListener('hidePrevented.coreui.dialog', hidePrevented)
      dialogEl.querySelector('input').addEventListener('keydown', event => event.preventDefault())

      dialog.show()
      dialogEl.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

      expect(hidePrevented).not.toHaveBeenCalled()
    })

    it('should let Escape clear a search field or close a popover inside a dialog with keyboard = false', async () => {
      fixtureEl.innerHTML = [
        '<dialog class="dialog dialog-instant"><input type="search" value="abc">',
        '<div popover id="pop"><button type="button">In</button></div></dialog>'
      ].join('')

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl, { keyboard: false })
      const hidePrevented = jasmine.createSpy('hidePrevented')
      dialogEl.addEventListener('hidePrevented.coreui.dialog', hidePrevented)
      const search = dialogEl.querySelector('input')
      const popover = dialogEl.querySelector('#pop')

      dialog.show()
      search.focus()
      await userEvent.keyboard('{Escape}')

      expect(search.value).toEqual('')

      popover.showPopover()
      popover.querySelector('button').focus()
      await userEvent.keyboard('{Escape}')

      expect(popover.matches(':popover-open')).toBeFalse()
      expect(hidePrevented).not.toHaveBeenCalled()
      expect(dialogEl.open).toBeTrue()
    })

    it('should let Escape clear a search field before it closes a non-modal dialog', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"><input type="search" value="abc"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl, { modal: false })
      const search = dialogEl.querySelector('input')
      const hidden = new Promise(resolve => {
        dialogEl.addEventListener('hidden.coreui.dialog', resolve)
      })

      dialog.show()
      search.focus()
      await userEvent.keyboard('{Escape}')

      expect(search.value).toEqual('')
      expect(dialogEl.open).toBeTrue()

      await userEvent.keyboard('{Escape}')
      await hidden

      expect(dialogEl.open).toBeFalse()
    })

    it('should leave the Escape keydown to the browser in a modal dialog with keyboard = true', () => {
      fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"><button type="button">Inside</button></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      dialog.show()

      const keydown = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      dialogEl.querySelector('button').dispatchEvent(keydown)

      expect(keydown.defaultPrevented).toBeFalse()
      expect(dialogEl.open).toBeTrue()
    })

    it('should keep a non-modal dialog open on an Escape from a dialog nested inside it', () => {
      fixtureEl.innerHTML = [
        '<dialog class="dialog dialog-instant" id="outer">',
        '  <dialog class="dialog dialog-instant" id="inner"><button type="button">Inside</button></dialog>',
        '</dialog>'
      ].join('')

      const outerEl = fixtureEl.querySelector('#outer')
      const outer = new Dialog(outerEl, { modal: false })
      const hide = spyOn(outer, 'hide').and.callThrough()

      outer.show()
      outerEl.querySelector('#inner').show()
      outerEl.querySelector('#inner button').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

      expect(hide).not.toHaveBeenCalled()
      expect(outerEl.open).toBeTrue()
    })

    it('should let Escape close a dialog nested inside one with keyboard = false', async () => {
      fixtureEl.innerHTML = [
        '<dialog class="dialog dialog-instant" id="outer">',
        '  <dialog class="dialog dialog-instant" id="inner"><button type="button">Inside</button></dialog>',
        '</dialog>'
      ].join('')

      const outerEl = fixtureEl.querySelector('#outer')
      const innerEl = fixtureEl.querySelector('#inner')
      const outer = new Dialog(outerEl, { keyboard: false })
      const inner = new Dialog(innerEl)
      const outerHidePrevented = jasmine.createSpy('hidePrevented')
      outerEl.addEventListener('hidePrevented.coreui.dialog', outerHidePrevented)
      const innerHidden = new Promise(resolve => {
        innerEl.addEventListener('hidden.coreui.dialog', resolve)
      })

      outer.show()
      inner.show()
      innerEl.querySelector('button').focus()

      await userEvent.keyboard('{Escape}')
      await innerHidden

      expect(innerEl.open).toBeFalse()
      expect(outerEl.open).toBeTrue()
      expect(outerHidePrevented).not.toHaveBeenCalled()
    })
  })

  describe('dispose', () => {
    it('should dispose a dialog', () => {
      fixtureEl.innerHTML = '<dialog class="dialog" id="exampleDialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      expect(Dialog.getInstance(dialogEl)).toEqual(dialog)

      const spyOff = spyOn(EventHandler, 'off')

      dialog.dispose()

      expect(Dialog.getInstance(dialogEl)).toBeNull()
      expect(spyOff).toHaveBeenCalled()
    })

    it('should close the dialog and restore body scroll when disposed while open', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog" id="exampleDialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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

    it('should remove the native cancel listener on dispose', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog" id="exampleDialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)
        const spy = jasmine.createSpy('cancel')

        dialogEl.addEventListener('cancel.coreui.dialog', spy)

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
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)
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
          `<button type="button" id="${id}-trigger" data-coreui-toggle="dialog" data-coreui-target="#${id}">Open</button>`,
          `<dialog class="dialog" id="${id}">`,
          '<button type="button" class="btn-close" data-coreui-dismiss="dialog" aria-label="Close"></button>',
          '<input type="text">',
          '</dialog>'
        ].join(''))

        const element = fixtureEl.querySelector(`#${id}`)

        return {
          element,
          instance: Dialog.getOrCreateInstance(element, config),
          trigger: fixtureEl.querySelector(`#${id}-trigger`)
        }
      }

      const disposeOn = (target, type, instance) => {
        target.addEventListener(type, () => instance.dispose(), { capture: true, once: true })
      }

      const scrollIsLocked = () => document.documentElement.classList.contains('dialog-open') || document.documentElement.style.overflow !== ''

      it('should not throw from show() when a show listener disposes it', async () => {
        const { element, instance } = mount()

        disposeOn(element, 'show.coreui.dialog', instance)

        expect(await collectErrors(() => instance.show())).toEqual([])
        expect(element.open).toBeFalse()
        expect(scrollIsLocked()).toBeFalse()
      })

      it('should open from its trigger without an error when a show listener disposes it', async () => {
        const { element, instance, trigger } = mount()

        disposeOn(element, 'show.coreui.dialog', instance)

        expect(await collectErrors(() => trigger.click())).toEqual([])
        expect(element.open).toBeFalse()
      })

      it('should close from the dismiss button without an error when a hide listener disposes it', async () => {
        const { element, instance } = mount()

        await instance.show()
        disposeOn(element, 'hide.coreui.dialog', instance)

        expect(await collectErrors(() => element.querySelector('.btn-close').click())).toEqual([])
        expect(element.open).toBeFalse()
        expect(scrollIsLocked()).toBeFalse()
      })

      it('should not throw from hide() when a hide listener disposes it', async () => {
        const { element, instance } = mount()

        await instance.show()
        disposeOn(element, 'hide.coreui.dialog', instance)

        expect(await collectErrors(() => instance.hide())).toEqual([])
        expect(element.open).toBeFalse()
      })

      it('should close on a cancel request without an error when a cancel listener disposes it', async () => {
        const { element, instance } = mount()

        await instance.show()
        disposeOn(element, 'cancel.coreui.dialog', instance)

        expect(await collectErrors(() => element.dispatchEvent(createEvent('cancel', { cancelable: true })))).toEqual([])
        expect(element.open).toBeFalse()
        expect(scrollIsLocked()).toBeFalse()
      })

      it('should close a non-modal dialog on Escape without an error when a cancel listener disposes it', async () => {
        const { element, instance } = mount('target', { modal: false })

        await instance.show()
        disposeOn(element, 'cancel.coreui.dialog', instance)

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
    it('should toggle dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button type="button" data-coreui-toggle="dialog" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="dialog"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="dialog"]')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          expect(dialogEl.open).toBeTrue()
          setTimeout(() => trigger.click(), 10)
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(dialogEl.open).toBeFalse()
          resolve()
        })

        trigger.click()
      })
    })

    it('should not open the dialog when the show event is prevented', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button type="button" data-coreui-toggle="dialog" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="dialog"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="dialog"]')

        dialogEl.addEventListener('show.coreui.dialog', event => event.preventDefault())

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
          '<button type="button" data-coreui-toggle="dialog" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="dialog"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="dialog"]')

        const spy = spyOn(dialog, 'toggle').and.callThrough()

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          expect(spy).toHaveBeenCalled()
          resolve()
        })

        trigger.click()
      })
    })

    it('should prevent default when the trigger is <a> or <area>', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<a data-coreui-toggle="dialog" href="#" data-coreui-target="#exampleDialog"></a>',
          '<dialog id="exampleDialog" class="dialog"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="dialog"]')

        const spy = spyOn(Event.prototype, 'preventDefault').and.callThrough()

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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
          '<button data-coreui-toggle="dialog" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="dialog"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="dialog"]')

        const spy = spyOn(trigger, 'focus')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const dialog = Dialog.getInstance(dialogEl)
          dialog.hide()
        })

        const hideListener = () => {
          setTimeout(() => {
            expect(spy).toHaveBeenCalledWith({ preventScroll: true })
            resolve()
          }, 20)
        }

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          hideListener()
        })

        trigger.click()
      })
    })

    it('should use data attributes for config', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button data-coreui-toggle="dialog" data-coreui-target="#exampleDialog"></button>',
          '<dialog id="exampleDialog" class="dialog" data-coreui-backdrop="static"></dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const trigger = fixtureEl.querySelector('[data-coreui-toggle="dialog"]')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const dialog = Dialog.getInstance(dialogEl)
          expect(dialog._config.backdrop).toEqual('static')
          resolve()
        })

        trigger.click()
      })
    })
  })

  describe('dialog swapping', () => {
    it('should keep a dialog-instant class the page gave the outgoing dialog', () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="open" data-coreui-toggle="dialog" data-coreui-target="#dialog1">Open first</button>',
        '<dialog id="dialog1" class="dialog dialog-instant"><button type="button" id="next" data-coreui-toggle="dialog" data-coreui-target="#dialog2">Go to second</button></dialog>',
        '<dialog id="dialog2" class="dialog dialog-instant"><button type="button">Close</button></dialog>'
      ].join('')
      const [open, dialog1, next] = ['#open', '#dialog1', '#next'].map(selector => fixtureEl.querySelector(selector))

      open.click()
      next.click()

      expect(dialog1.open).toBeFalse()
      expect(dialog1.classList.contains('dialog-instant')).toBeTrue()
    })

    it('should swap dialogs when trigger is inside an open dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<button data-coreui-toggle="dialog" data-coreui-target="#dialog1">Open first</button>',
          '<dialog id="dialog1" class="dialog">',
          '  <button data-coreui-toggle="dialog" data-coreui-target="#dialog2">Go to second</button>',
          '</dialog>',
          '<dialog id="dialog2" class="dialog"></dialog>'
        ].join('')

        const dialog1El = fixtureEl.querySelector('#dialog1')
        const dialog2El = fixtureEl.querySelector('#dialog2')
        const firstTrigger = fixtureEl.querySelector('[data-coreui-target="#dialog1"]')
        const swapTrigger = dialog1El.querySelector('[data-coreui-target="#dialog2"]')

        dialog1El.addEventListener('shown.coreui.dialog', () => {
          // Now click the swap trigger inside dialog1
          swapTrigger.click()
        })

        dialog2El.addEventListener('shown.coreui.dialog', () => {
          expect(dialog2El.open).toBeTrue()
        })

        dialog1El.addEventListener('hidden.coreui.dialog', () => {
          expect(dialog1El.open).toBeFalse()
          expect(dialog2El.open).toBeTrue()
          resolve()
        })

        firstTrigger.click()
      })
    })

    it('should keep the dialog open when a trigger inside it targets the same dialog', async () => {
      fixtureEl.innerHTML = [
        '<button data-coreui-toggle="dialog" data-coreui-target="#dialog1">Open first</button>',
        '<dialog id="dialog1" class="dialog">',
        '  <button data-coreui-toggle="dialog" data-coreui-target="#dialog1">Same dialog</button>',
        '</dialog>'
      ].join('')

      const dialogEl = fixtureEl.querySelector('#dialog1')
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })
      let hideFired = false
      dialogEl.addEventListener('hide.coreui.dialog', () => {
        hideFired = true
      })

      fixtureEl.querySelector('button').click()
      await shown
      dialogEl.querySelector('button').click()
      await new Promise(resolve => {
        setTimeout(resolve, 10)
      })

      expect(hideFired).toBeFalse()
      expect(dialogEl.open).toBeTrue()
    })

    it('should prevent default on a link trigger that targets its own open dialog', async () => {
      fixtureEl.innerHTML = [
        '<button data-coreui-toggle="dialog" data-coreui-target="#dialog1">Open first</button>',
        '<dialog id="dialog1" class="dialog">',
        '  <a href="#dialog1" data-coreui-toggle="dialog">Same dialog</a>',
        '</dialog>'
      ].join('')

      const dialogEl = fixtureEl.querySelector('#dialog1')
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })
      let hideFired = false
      dialogEl.addEventListener('hide.coreui.dialog', () => {
        hideFired = true
      })

      fixtureEl.querySelector('button').click()
      await shown
      const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true })
      dialogEl.querySelector('a').dispatchEvent(clickEvent)

      expect(clickEvent.defaultPrevented).toBeTrue()
      expect(hideFired).toBeFalse()
      expect(dialogEl.open).toBeTrue()
    })

    describe('mid-swap and rejected swaps', () => {
      const once = (element, type) => new Promise(resolve => {
        element.addEventListener(type, resolve, { once: true })
      })

      const mount = (secondAttributes = '', firstAttributes = '') => {
        fixtureEl.innerHTML = [
          '<button id="open" data-coreui-toggle="dialog" data-coreui-target="#first">Open first</button>',
          `<dialog id="first" ${firstAttributes || 'class="dialog"'}>`,
          '  <button id="to-second" data-coreui-toggle="dialog" data-coreui-target="#second">Go to second</button>',
          '</dialog>',
          `<dialog id="second" ${secondAttributes || 'class="dialog"'}>`,
          '  <button id="to-first" data-coreui-toggle="dialog" data-coreui-target="#first">Back to first</button>',
          '</dialog>'
        ].join('')

        return ['#open', '#first', '#second', '#to-second', '#to-first'].map(selector => fixtureEl.querySelector(selector))
      }

      it('should not open both dialogs when a swap trigger is clicked mid-swap, and swap back once the incoming one is shown', async () => {
        const [open, first, second, toSecond, toFirst] = mount()
        open.click()
        await once(first, 'shown.coreui.dialog')

        const secondShown = once(second, 'shown.coreui.dialog')
        toSecond.click()
        toFirst.click()

        expect([first.open, second.open]).toEqual([false, true])

        await secondShown
        const firstShown = once(first, 'shown.coreui.dialog')
        toFirst.click()
        await firstShown

        expect([first.open, second.open]).toEqual([true, false])
      })

      it('should swap back from an instant dialog', async () => {
        const [open, first, second, toSecond, toFirst] = mount('class="dialog dialog-instant"')
        open.click()
        await once(first, 'shown.coreui.dialog')

        toSecond.click()

        expect(second.classList.contains('dialog-swap-in')).toBeFalse()

        const firstShown = once(first, 'shown.coreui.dialog')
        toFirst.click()
        await firstShown

        expect([first.open, second.open]).toEqual([true, false])
      })

      it('should not swap out of a dialog that is still opening', async () => {
        const [open, first, second, toSecond] = mount()
        const firstShown = once(first, 'shown.coreui.dialog')
        open.click()
        toSecond.click()

        expect([first.open, second.open]).toEqual([true, false])
        await firstShown
      })

      it('should drop the swap-in class of a dialog closed while it swaps in', async () => {
        const [open, , second, toSecond] = mount()
        open.click()
        await once(fixtureEl.querySelector('#first'), 'shown.coreui.dialog')
        toSecond.click()
        const hidden = once(second, 'hidden.coreui.dialog')
        await Dialog.getInstance(second).hide()
        await hidden

        expect(second.classList.contains('dialog-swap-in')).toBeFalse()
      })

      it('should not swap into a dialog that is already open', async () => {
        const [, first, second, toSecond] = mount('class="dialog" data-coreui-modal="false"', 'class="dialog" data-coreui-modal="false"')
        await Dialog.getOrCreateInstance(first).show()
        await Dialog.getOrCreateInstance(second).show()
        toSecond.click()

        expect([first.open, second.open, second.classList.contains('dialog-swap-in')]).toEqual([true, true, false])
      })

      it('should not swap into a dialog that is still closing', async () => {
        const [, first, second, toSecond] = mount('class="dialog" data-coreui-modal="false"', 'class="dialog" data-coreui-modal="false"')
        await Dialog.getOrCreateInstance(second).show()
        await Dialog.getOrCreateInstance(first).show()
        Dialog.getInstance(second).hide()
        toSecond.click()

        expect([first.open, second.classList.contains('hiding'), second.classList.contains('dialog-swap-in')]).toEqual([true, true, false])
      })

      it('should keep the current dialog open when the incoming one cancels its show', async () => {
        const [open, first, second, toSecond] = mount()
        open.click()
        await once(first, 'shown.coreui.dialog')
        second.addEventListener('show.coreui.dialog', event => event.preventDefault(), { once: true })
        toSecond.click()

        expect([first.open, second.open]).toEqual([true, false])
      })

      it('should not open the incoming dialog when the current one cancels its hide', async () => {
        const [open, first, second, toSecond] = mount()
        open.click()
        await once(first, 'shown.coreui.dialog')
        first.addEventListener('hide.coreui.dialog', event => event.preventDefault(), { once: true })
        toSecond.click()

        expect([first.open, second.open]).toEqual([true, false])
      })

      it('should clear the swap mark when the incoming dialog is disposed mid-swap', async () => {
        const [open, first, second, toSecond, toFirst] = mount()
        open.click()
        await once(first, 'shown.coreui.dialog')
        toSecond.click()
        Dialog.getInstance(second).dispose()

        expect(second.classList.contains('dialog-swap-in')).toBeFalse()

        const secondShown = once(second, 'shown.coreui.dialog')
        Dialog.getOrCreateInstance(second).show()
        await secondShown
        const firstShown = once(first, 'shown.coreui.dialog')
        toFirst.click()

        expect([first.open, second.open]).toEqual([true, false])
        await firstShown
      })
    })
  })

  describe('getInstance', () => {
    it('should return dialog instance', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')
      const dialog = new Dialog(dialogEl)

      expect(Dialog.getInstance(dialogEl)).toEqual(dialog)
      expect(Dialog.getInstance(dialogEl)).toBeInstanceOf(Dialog)
    })

    it('should return null when there is no dialog instance', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')

      expect(Dialog.getInstance(dialogEl)).toBeNull()
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return dialog instance', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')
      const dialog = new Dialog(dialogEl)

      expect(Dialog.getOrCreateInstance(dialogEl)).toEqual(dialog)
      expect(Dialog.getInstance(dialogEl)).toEqual(Dialog.getOrCreateInstance(dialogEl, {}))
      expect(Dialog.getOrCreateInstance(dialogEl)).toBeInstanceOf(Dialog)
    })

    it('should return new instance when there is no dialog instance', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')

      expect(Dialog.getInstance(dialogEl)).toBeNull()
      expect(Dialog.getOrCreateInstance(dialogEl)).toBeInstanceOf(Dialog)
    })

    it('should return new instance when there is no dialog instance with given configuration', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')

      expect(Dialog.getInstance(dialogEl)).toBeNull()
      const dialog = Dialog.getOrCreateInstance(dialogEl, {
        backdrop: 'static'
      })
      expect(dialog).toBeInstanceOf(Dialog)
      expect(dialog._config.backdrop).toEqual('static')
    })

    it('should return the instance when exists without given configuration', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')
      const dialog = new Dialog(dialogEl, {
        backdrop: 'static'
      })
      expect(Dialog.getInstance(dialogEl)).toEqual(dialog)

      const dialog2 = Dialog.getOrCreateInstance(dialogEl, {
        backdrop: true
      })
      expect(dialog).toBeInstanceOf(Dialog)
      expect(dialog2).toEqual(dialog)

      expect(dialog2._config.backdrop).toEqual('static')
    })
  })

  describe('child component cleanup', () => {
    for (const [name, Tip] of [['tooltip', Tooltip], ['popover', Popover]]) {
      it(`should hide a ${name} created from code inside the dialog when the dialog closes`, () => {
        return new Promise(resolve => {
          fixtureEl.innerHTML = '<dialog class="dialog"><button type="button" title="Tip" data-coreui-content="Body">Hover</button></dialog>'

          const dialogEl = fixtureEl.querySelector('.dialog')
          const trigger = dialogEl.querySelector('button')
          const dialog = new Dialog(dialogEl)
          const tip = new Tip(trigger, { animation: false })
          let tipHidden = false

          trigger.addEventListener(`hidden.coreui.${name}`, () => {
            tipHidden = true
          })

          dialogEl.addEventListener('shown.coreui.dialog', () => {
            trigger.addEventListener(`shown.coreui.${name}`, () => dialog.hide(), { once: true })
            tip.show()
          })

          dialogEl.addEventListener('hidden.coreui.dialog', () => {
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
          '<dialog class="dialog">',
          '  <div class="toast show">Toast content</div>',
          '</dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const toastEl = fixtureEl.querySelector('.toast')
        const dialog = new Dialog(dialogEl)

        const fakeToast = { hide: jasmine.createSpy('toastHide') }
        Data.set(toastEl, 'coreui.toast', fakeToast)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialog.hide()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(fakeToast.hide).toHaveBeenCalled()
          Data.remove(toastEl, 'coreui.toast')
          resolve()
        })

        dialog.show()
      })
    })

    it('should hide open pickers, dropdowns, context menus and multi selects inside dialog when dialog closes', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog class="dialog">',
          '  <div id="picker"></div>',
          '  <div class="dropdown">',
          '    <button class="btn" data-coreui-toggle="dropdown">Menu</button>',
          '    <ul class="dropdown-menu"><li><a class="dropdown-item" href="#">Item</a></li></ul>',
          '  </div>',
          '  <div id="area" data-coreui-target="#context">Area</div>',
          '  <ul class="menu" id="context"><li><button class="menu-item" type="button">Copy</button></li></ul>',
          '  <select id="select" multiple><option value="1">One</option></select>',
          '</dialog>'
        ].join('')

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)
        const children = [
          new DatePicker(fixtureEl.querySelector('#picker')),
          new Dropdown(fixtureEl.querySelector('[data-coreui-toggle="dropdown"]')),
          new ContextMenu(fixtureEl.querySelector('#area')),
          new MultiSelect(fixtureEl.querySelector('#select'))
        ]

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          for (const child of children) {
            child.show()
          }

          dialog.hide()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          const [picker, dropdown, contextMenu, multiSelect] = children
          const open = [picker._popup.isShown, dropdown._isShown(), contextMenu._isShown(), multiSelect._isShown()]

          for (const child of children) {
            child.dispose()
          }

          expect(open).toEqual([false, false, false, false])
          resolve()
        })

        dialog.show()
      })
    })

    it('should close a dropdown opened inside it when it closes after opening again during its exit', async () => {
      fixtureEl.innerHTML = [
        '<dialog class="dialog">',
        '  <div class="dropdown">',
        '    <button class="btn" data-coreui-toggle="dropdown">Menu</button>',
        '    <ul class="dropdown-menu"><li><a class="dropdown-item" href="#">Item</a></li></ul>',
        '  </div>',
        '</dialog>'
      ].join('')

      const dialog = new Dialog(fixtureEl.querySelector('.dialog'), { modal: false })
      const dropdown = new Dropdown(fixtureEl.querySelector('[data-coreui-toggle="dropdown"]'))
      await dialog.show()
      dialog.hide()
      await dialog.show()

      dropdown.show()
      await dialog.hide()
      const open = dropdown._isShown()
      dropdown.dispose()

      expect(open).toBeFalse()
    })
  })

  describe('stacked modals', () => {
    it('should keep dialog-open on the root element when closing one of two open modal dialogs', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = [
          '<dialog id="dialog1" class="dialog"></dialog>',
          '<dialog id="dialog2" class="dialog"></dialog>'
        ].join('')

        const dialog1El = fixtureEl.querySelector('#dialog1')
        const dialog2El = fixtureEl.querySelector('#dialog2')
        const dialog1 = new Dialog(dialog1El)
        const dialog2 = new Dialog(dialog2El)

        dialog1El.addEventListener('shown.coreui.dialog', () => {
          dialog2.show()
        })

        dialog2El.addEventListener('shown.coreui.dialog', () => {
          expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
          dialog1.hide()
        })

        dialog1El.addEventListener('hidden.coreui.dialog', () => {
          expect(dialog2El.open).toBeTrue()
          expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
          dialog2.hide()
        })

        dialog2El.addEventListener('hidden.coreui.dialog', () => {
          expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
          resolve()
        })

        dialog1.show()
      })
    })
  })

  describe('dialog-instant', () => {
    it('should show and fire shown event when dialog-instant class is present', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          expect(dialog._isTransitioning).toBeFalse()
          expect(dialogEl.open).toBeTrue()
          resolve()
        })

        dialog.show()
      })
    })

    it('should not report as animated when dialog-instant is present', () => {
      fixtureEl.innerHTML = '<dialog class="dialog dialog-instant"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      expect(dialog._isAnimated()).toBeFalse()
    })

    it('should report as animated when dialog-instant is not present', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)

      expect(dialog._isAnimated()).toBeTrue()
    })
  })

  describe('hiding class', () => {
    it('should add hiding class during hide and remove after hidden', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl)

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialog.hide()
          // hiding class should be present during the transition
          expect(dialogEl.classList.contains('hiding')).toBeTrue()
        })

        dialogEl.addEventListener('hidden.coreui.dialog', () => {
          expect(dialogEl.classList.contains('hiding')).toBeFalse()
          resolve()
        })

        dialog.show()
      })
    })

    it('should remove hiding class when disposed during the exit transition', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })

      dialog.show()
      await shown
      dialog.hide()

      expect(dialogEl.classList.contains('hiding')).toBeTrue()

      dialog.dispose()

      expect(dialogEl.classList.contains('hiding')).toBeFalse()
    })

    it('should fire hidden once and release the scroll when closed during the exit transition', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })
      let hiddenCount = 0

      dialogEl.addEventListener('hidden.coreui.dialog', () => {
        hiddenCount++
      })

      dialog.show()
      await shown
      dialog.hide()
      dialogEl.close()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(hiddenCount).toEqual(1)
      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
    })

    it('should release the scroll and still catch a later native close when the exit loses the open attribute', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const dialog = new Dialog(dialogEl)
      const next = type => new Promise(resolve => {
        dialogEl.addEventListener(`${type}.coreui.dialog`, resolve, { once: true })
      })
      let hiddenCount = 0

      let shown = next('shown')
      dialog.show()
      await shown

      const hidden = next('hidden')
      dialog.hide()
      dialogEl.removeAttribute('open')
      await hidden

      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()

      shown = next('shown')
      dialog.show()
      await shown
      dialogEl.addEventListener('hidden.coreui.dialog', () => {
        hiddenCount++
      })
      dialogEl.close()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(hiddenCount).toEqual(1)
      expect(document.documentElement.classList.contains('dialog-open')).toBeFalse()
    })

    it('should keep a dialog shown by an instance that replaced one during the exit transition', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })
      let hiddenCount = 0

      dialogEl.addEventListener('hidden.coreui.dialog', () => {
        hiddenCount++
      })

      const first = new Dialog(dialogEl)
      first.show()
      await shown
      first.hide()
      new Dialog(dialogEl).show()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(dialogEl.open).toBeTrue()
      expect(hiddenCount).toEqual(0)
    })

    it('should not fire hidden on an instance that replaced one during the exit transition and was never shown', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })
      let hiddenCount = 0

      dialogEl.addEventListener('hidden.coreui.dialog', () => {
        hiddenCount++
      })

      const first = new Dialog(dialogEl)
      first.show()
      await shown
      first.hide()
      const second = new Dialog(dialogEl)
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(dialogEl.open).toBeFalse()
      expect(Dialog.getInstance(dialogEl)).toBe(second)
      expect(hiddenCount).toEqual(0)
    })

    it('should keep a dialog shown by a new instance right after the open one was disposed', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('.dialog')
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })
      const first = new Dialog(dialogEl)

      first.show()
      await shown
      first.dispose()
      Dialog.getOrCreateInstance(dialogEl).show()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(dialogEl.open).toBeTrue()
      expect(document.documentElement.classList.contains('dialog-open')).toBeTrue()
    })
  })

  describe('hidePrevented', () => {
    it('should not add dialog-static class when hidePrevented is default prevented', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          backdrop: 'static'
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          dialogEl.addEventListener('hidePrevented.coreui.dialog', event => {
            event.preventDefault()

            setTimeout(() => {
              expect(dialogEl.classList.contains('dialog-static')).toBeFalse()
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
    it('should fire cancel.coreui.dialog event on Escape for non-modal dialog', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          modal: false,
          keyboard: true
        })

        dialogEl.addEventListener('shown.coreui.dialog', () => {
          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Escape'
          dialogEl.dispatchEvent(keydownEvent)
        })

        dialogEl.addEventListener('cancel.coreui.dialog', () => {
          resolve()
        })

        dialog.show()
      })
    })

    it('should not close and not trigger backdrop transition for non-modal with keyboard = false on Escape', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

        const dialogEl = fixtureEl.querySelector('.dialog')
        const dialog = new Dialog(dialogEl, {
          modal: false,
          keyboard: false
        })

        const hideSpy = spyOn(dialog, 'hide')
        const backdropSpy = spyOn(dialog, '_triggerBackdropTransition')

        dialogEl.addEventListener('shown.coreui.dialog', () => {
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

  describe('layers', () => {
    it('should close the dropdown it opens from and hand the focus to the dropdown toggle after it hides', async () => {
      fixtureEl.innerHTML = [
        '<style>.dropdown-menu:not(.show) { display: none; }</style>',
        '<div class="dropdown"><button type="button" id="dd" data-coreui-toggle="dropdown" data-coreui-auto-close="outside">D</button>',
        '<div class="dropdown-menu"><button type="button" class="dropdown-item" id="item" data-coreui-toggle="dialog" data-coreui-target="#d">Open</button></div></div>',
        '<dialog class="dialog dialog-instant" id="d"></dialog>'
      ].join('')

      const dialogEl = fixtureEl.querySelector('#d')
      const dropdown = new Dropdown(fixtureEl.querySelector('#dd'))
      const once = type => new Promise(resolve => {
        dialogEl.addEventListener(type, resolve, { once: true })
      })

      dropdown.show()
      document.activeElement.blur()
      const shown = once('shown.coreui.dialog')
      fixtureEl.querySelector('#item').click()
      await shown

      expect(dropdown._isShown()).toBeFalse()

      const hidden = once('hidden.coreui.dialog')
      Dialog.getInstance(dialogEl).hide()
      await hidden

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#dd'))
    })

    it('should leave an open dropdown alone when it opens without being modal, and stay open on a click outside and when a dropdown opens beside it', async () => {
      fixtureEl.innerHTML = [
        '<div class="dropdown"><button type="button" id="dd" data-coreui-toggle="dropdown">D</button><div class="dropdown-menu"><button type="button" class="dropdown-item">I</button></div></div>',
        '<dialog class="dialog dialog-instant" id="d"><button type="button">Inside</button></dialog>',
        '<button type="button" id="outside">Outside</button>'
      ].join('')

      const dialogEl = fixtureEl.querySelector('#d')
      const dialog = new Dialog(dialogEl, { modal: false })
      const dropdown = new Dropdown(fixtureEl.querySelector('#dd'))
      dropdown.show()
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })
      dialog.show()
      await shown

      expect(dropdown._isShown()).toBeTrue()

      fixtureEl.querySelector('#outside').click()
      dropdown.show()

      expect(dialogEl.open).toBeTrue()
    })

    it('should hand the focus to the focus target of a layer it opened from, which closed on the way', async () => {
      fixtureEl.innerHTML = [
        '<div id="anchor"><input id="field"></div>',
        '<div id="panel"><button type="button" id="open" data-coreui-toggle="dialog" data-coreui-target="#d">Open</button></div>',
        '<dialog class="dialog dialog-instant" id="d"></dialog>'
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
      const dialogEl = fixtureEl.querySelector('#d')
      const shown = new Promise(resolve => {
        dialogEl.addEventListener('shown.coreui.dialog', resolve, { once: true })
      })
      fixtureEl.querySelector('#open').click()
      await shown

      expect(panel.hidden).toBeTrue()

      const hidden = new Promise(resolve => {
        dialogEl.addEventListener('hidden.coreui.dialog', resolve, { once: true })
      })
      Dialog.getInstance(dialogEl).hide()
      await hidden

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#field'))
    })
  })

  describe('jQueryInterface', () => {
    it('should create a dialog', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const el = fixtureEl.querySelector('.dialog')

      jQueryMock.fn.dialog = Dialog.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.dialog.call(jQueryMock)

      expect(Dialog.getInstance(el)).not.toBeNull()
    })

    it('should create a dialog with given config', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const el = fixtureEl.querySelector('.dialog')

      jQueryMock.fn.dialog = Dialog.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.dialog.call(jQueryMock, { keyboard: false })

      const instance = Dialog.getInstance(el)
      expect(instance).not.toBeNull()
      expect(instance._config.keyboard).toBeFalse()
    })

    it('should not re create a dialog', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const el = fixtureEl.querySelector('.dialog')
      const instance = new Dialog(el)

      jQueryMock.fn.dialog = Dialog.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.dialog.call(jQueryMock)

      expect(Dialog.getInstance(el)).toEqual(instance)
    })

    it('should throw error on undefined method', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const el = fixtureEl.querySelector('.dialog')
      const action = 'undefinedMethod'

      jQueryMock.fn.dialog = Dialog.jQueryInterface
      jQueryMock.elements = [el]

      expect(() => {
        jQueryMock.fn.dialog.call(jQueryMock, action)
      }).toThrowError(TypeError, `No method named "${action}"`)
    })

    it('should call show method', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const el = fixtureEl.querySelector('.dialog')
      const instance = new Dialog(el)

      jQueryMock.fn.dialog = Dialog.jQueryInterface
      jQueryMock.elements = [el]

      const spy = spyOn(instance, 'show')

      jQueryMock.fn.dialog.call(jQueryMock, 'show')

      expect(spy).toHaveBeenCalled()
    })
  })
})
