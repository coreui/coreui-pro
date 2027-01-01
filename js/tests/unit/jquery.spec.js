import Alert from '../../src/alert.js'
import Button from '../../src/button.js'
import Carousel from '../../src/carousel.js'
import ChipInput from '../../src/chip-input.js'
import Collapse from '../../src/collapse.js'
import DatePicker from '../../src/date-picker.js'
import DateRangePicker from '../../src/date-range-picker.js'
import Dialog from '../../src/dialog.js'
import EventHandler from '../../src/dom/event-handler.js'
import Dropdown from '../../src/dropdown.js'
import Modal from '../../src/modal.js'
import Offcanvas from '../../src/offcanvas.js'
import Popover from '../../src/popover.js'
import ScrollSpy from '../../src/scrollspy.js'
import Tab from '../../src/tab.js'
import TimePicker from '../../src/time-picker.js'
import Toast from '../../src/toast.js'
import Toaster from '../../src/toaster.js'
import Tooltip from '../../src/tooltip.js'
import { clearFixture, getFixture } from '../helpers/fixture.js'

describe('jQuery', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  it('should add all plugins in jQuery', () => {
    expect(Alert.jQueryInterface).toEqual(jQuery.fn.alert)
    expect(Button.jQueryInterface).toEqual(jQuery.fn.button)
    expect(Carousel.jQueryInterface).toEqual(jQuery.fn.carousel)
    expect(Collapse.jQueryInterface).toEqual(jQuery.fn.collapse)
    expect(DatePicker.jQueryInterface).toEqual(jQuery.fn['date-picker'])
    expect(DateRangePicker.jQueryInterface).toEqual(jQuery.fn['date-range-picker'])
    expect(Dropdown.jQueryInterface).toEqual(jQuery.fn.dropdown)
    expect(Modal.jQueryInterface).toEqual(jQuery.fn.modal)
    expect(Offcanvas.jQueryInterface).toEqual(jQuery.fn.offcanvas)
    expect(Popover.jQueryInterface).toEqual(jQuery.fn.popover)
    expect(ScrollSpy.jQueryInterface).toEqual(jQuery.fn.scrollspy)
    expect(Tab.jQueryInterface).toEqual(jQuery.fn.tab)
    expect(TimePicker.jQueryInterface).toEqual(jQuery.fn['time-picker'])
    expect(Toast.jQueryInterface).toEqual(jQuery.fn.toast)
    expect(Tooltip.jQueryInterface).toEqual(jQuery.fn.tooltip)
  })

  it('should use jQuery event system', () => {
    return new Promise(resolve => {
      fixtureEl.innerHTML = [
        '<div class="alert">',
        '  <button type="button" data-coreui-dismiss="alert">x</button>',
        '</div>'
      ].join('')

      $(fixtureEl).find('.alert')
        .one('closed.coreui.alert', () => {
          expect($(fixtureEl).find('.alert')).toHaveSize(0)
          resolve()
        })

      $(fixtureEl).find('button').trigger('click')
    })
  })

  describe('event bridge', () => {
    it('should open a dialog as modal', () => {
      fixtureEl.innerHTML = '<dialog class="dialog"></dialog>'

      const dialogEl = fixtureEl.querySelector('dialog')
      const dialog = new Dialog(dialogEl)

      dialog.show()

      expect(dialogEl.matches(':modal')).toBeTrue()

      dialog.dispose()
      dialogEl.close()
    })

    it('should take the value of a removed chip out of the form', () => {
      fixtureEl.innerHTML = [
        '<form>',
        '  <div class="chip-input">',
        '    <span class="chip">JavaScript</span>',
        '    <span class="chip">TypeScript</span>',
        '  </div>',
        '</form>'
      ].join('')

      const form = fixtureEl.querySelector('form')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { name: 'skills' })

      fixtureEl.querySelector('.chip button').click()

      expect(new FormData(form).getAll('skills')).toEqual(['TypeScript'])

      chipInput.dispose()
    })

    it('should keep the toaster in the page after a toast is closed', () => {
      return new Promise(resolve => {
        const toaster = new Toaster(null, { container: fixtureEl })
        const toasterEl = fixtureEl.querySelector('.toast-container')

        toasterEl.addEventListener('remove.coreui.toaster', () => {
          expect(toasterEl.isConnected).toBeTrue()
          resolve()
        })

        toaster.close(toaster.add({ title: 'Saved' }))
      })
    })

    it('should not call the method of the element named like the event', () => {
      fixtureEl.innerHTML = '<div></div>'

      const element = fixtureEl.querySelector('div')
      const spy = spyOn(element, 'remove')

      EventHandler.trigger(element, 'remove.coreui.test')

      expect(spy).not.toHaveBeenCalled()
    })

    it('should not call the native handler properties named like the event', () => {
      fixtureEl.innerHTML = '<form><div></div></form>'

      const form = fixtureEl.querySelector('form')
      form.onchange = jasmine.createSpy('onchange')

      EventHandler.trigger(form.firstElementChild, 'change.coreui.test')

      expect(form.onchange).not.toHaveBeenCalled()
    })

    it('should run direct, delegated, document and window handlers from the element up', () => {
      fixtureEl.innerHTML = '<div><span></span></div>'

      const target = fixtureEl.querySelector('span')
      const calls = []
      const log = name => event => calls.push([name, event.type, event.target === target, event.detail])

      $(target).on('show.coreui.test', log('direct'))
      $(fixtureEl).on('show.coreui.test', 'span', log('delegated'))
      $(document).on('show.coreui.test', log('document'))
      $(globalThis).on('show.coreui.test', log('window'))

      EventHandler.trigger(target, 'show.coreui.test', { detail: 1 })
      $(document).add(globalThis).off('.test')
      $(fixtureEl).off('.test')

      expect(calls).toEqual([
        ['direct', 'show', true, 1],
        ['delegated', 'show', true, 1],
        ['document', 'show', true, 1],
        ['window', 'show', true, 1]
      ])
    })

    it('should run only the handlers in the namespace of the event', () => {
      fixtureEl.innerHTML = '<div></div>'

      const element = fixtureEl.querySelector('div')
      const spy = jasmine.createSpy('handler')
      const other = jasmine.createSpy('other')

      $(element).on('show.coreui.test', spy)
      $(element).on('show.coreui.other', other)
      $(element).on('show', other)

      EventHandler.trigger(element, 'show.coreui.test')

      expect(spy).toHaveBeenCalledTimes(1)
      expect(other).not.toHaveBeenCalled()
    })

    it('should run the handlers of the ancestors when a handler removes the element', () => {
      fixtureEl.innerHTML = '<div></div>'

      const element = fixtureEl.querySelector('div')
      const spy = jasmine.createSpy('handler')

      $(element).on('closed.coreui.test', () => element.remove())
      $(fixtureEl).one('closed.coreui.test', spy)

      EventHandler.trigger(element, 'closed.coreui.test')

      expect(spy).toHaveBeenCalledTimes(1)
    })

    it('should carry preventDefault in both directions', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [first, second] = fixtureEl.children
      let jQueryEvent

      $(first).on('hide.coreui.test', event => event.preventDefault())
      $(second).on('hide.coreui.test', event => {
        jQueryEvent = event
      })
      second.addEventListener('hide.coreui.test', event => event.preventDefault())

      expect(EventHandler.trigger(first, 'hide.coreui.test').defaultPrevented).toBeTrue()
      expect(EventHandler.trigger(second, 'hide.coreui.test').defaultPrevented).toBeTrue()
      expect(jQueryEvent.isDefaultPrevented()).toBeTrue()
    })

    it('should stop the native event where a jQuery handler stops it', () => {
      fixtureEl.innerHTML = '<div></div><div></div>'

      const [first, second] = fixtureEl.children
      const parent = jasmine.createSpy('parent')
      const own = jasmine.createSpy('own')

      $(first).on('hide.coreui.test', event => event.stopPropagation())
      $(second).on('hide.coreui.test', event => event.stopImmediatePropagation())
      first.addEventListener('hide.coreui.test', own)
      second.addEventListener('hide.coreui.test', own)
      fixtureEl.addEventListener('hide.coreui.test', parent)

      EventHandler.trigger(first, 'hide.coreui.test')
      EventHandler.trigger(second, 'hide.coreui.test')
      fixtureEl.removeEventListener('hide.coreui.test', parent)

      expect(own).toHaveBeenCalledTimes(1)
      expect(parent).not.toHaveBeenCalled()
    })

    it('should leave the type of the event readable after the handlers ran', () => {
      fixtureEl.innerHTML = '<div></div>'

      const element = fixtureEl.querySelector('div')
      let jQueryEvent

      $(element).on('show.coreui.test', event => {
        jQueryEvent = event
      })

      EventHandler.trigger(element, 'show.coreui.test')

      expect(jQueryEvent.type).toEqual('show')
    })
  })
})
