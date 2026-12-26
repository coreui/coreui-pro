import { vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import Dialog from '../../src/dialog.js'
import Modal from '../../src/modal.js'
import Toaster from '../../src/toaster.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

describe('Toaster', () => {
  let fixtureEl
  let toaster

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(async () => {
    if (toaster && toaster._element) {
      toaster.dispose()
    }

    toaster = null
    clearFixture()
    await Promise.resolve()

    for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
      announcer.remove()
    }
  })

  const hidden = element => new Promise(resolve => {
    element.addEventListener('hidden.coreui.toast', () => resolve(), { once: true })
  })

  const region = (priority = 'polite', host = document.body) => host.querySelector(`:scope > [data-coreui-live-announcer] > [aria-live="${priority}"]`)
  const messages = (priority, host) => [...(region(priority, host)?.children ?? [])].map(message => message.textContent)
  const announced = () => new Promise(resolve => {
    setTimeout(resolve, 150)
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Toaster.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Toaster.DATA_KEY).toEqual('coreui.toaster')
    })
  })

  describe('constructor', () => {
    it('should create a placed container in body when no element is given', () => {
      toaster = new Toaster()

      const container = document.body.querySelector('.toast-container')
      expect(container).toEqual(toaster._element)
      expect(container).toHaveClass('toast-container-top-end')
      expect(container.getAttribute('role')).toEqual('region')
      expect(container.getAttribute('aria-label')).toEqual('Notifications')
    })

    it('should place the created container by the placement option inside the container option', () => {
      toaster = new Toaster(null, { placement: 'bottom-center', container: fixtureEl })

      expect(fixtureEl.querySelector('.toast-container-bottom-center')).toEqual(toaster._element)
    })

    it('should use an existing element as the container without a placement class', () => {
      fixtureEl.innerHTML = '<div class="toast-container position-static"></div>'
      const containerEl = fixtureEl.querySelector('.toast-container')

      toaster = new Toaster(containerEl)

      expect(toaster._element).toEqual(containerEl)
      expect(containerEl.className).toEqual('toast-container position-static')
      expect(containerEl.getAttribute('role')).toEqual('region')
    })

    it('should throw on an unknown placement', () => {
      expect(() => {
        new Toaster(null, { placement: 'left' }) // eslint-disable-line no-new
      }).toThrowError(TypeError, /placement/)
    })
  })

  describe('enter and leave', () => {
    it('should leave the edges a container brings alone by default', () => {
      fixtureEl.innerHTML = '<div class="toast-container" style="--cui-toast-enter-translate: 0 10px"></div>'
      toaster = new Toaster(fixtureEl.querySelector('.toast-container'))

      expect(toaster._element.style.getPropertyValue('--cui-toast-enter-translate')).toBe('0 10px')
      expect(toaster._element.style.getPropertyValue('--cui-toast-leave-translate')).toBe('')
    })

    it('should set the edges on the container, with the inline ones left to the direction', () => {
      toaster = new Toaster(null, {
        container: fixtureEl, placement: 'top-end', enter: 'top', leave: 'end'
      })

      expect(toaster._element.style.getPropertyValue('--cui-toast-enter-translate')).toEqual('0 calc(-100% - var(--cui-toast-container-inset))')
      expect(toaster._element.style.getPropertyValue('--cui-toast-leave-translate')).toEqual('calc(var(--cui-toast-inline-sign) * (100% + var(--cui-toast-container-inset))) 0')
    })

    it('should send a toast back out the edge an explicit enter brought it in from', () => {
      toaster = new Toaster(null, { container: fixtureEl, placement: 'top-end', enter: 'top' })

      expect(toaster._element.style.getPropertyValue('--cui-toast-leave-translate')).toEqual('0 calc(-100% - var(--cui-toast-container-inset))')
    })

    it('should leave both to the placement by default and reject unknown values', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      expect(toaster._element.style.getPropertyValue('--cui-toast-enter-translate')).toEqual('')
      expect(toaster._element.style.getPropertyValue('--cui-toast-leave-translate')).toEqual('')

      expect(() => {
        new Toaster(null, { container: fixtureEl, enter: 'middle' }) // eslint-disable-line no-new
      }).toThrowError(TypeError, /enter/)
      expect(() => {
        new Toaster(null, { container: fixtureEl, leave: 'middle' }) // eslint-disable-line no-new
      }).toThrowError(TypeError, /leave/)
      expect(() => {
        new Toaster(null, { container: fixtureEl, enter: 'toString' }) // eslint-disable-line no-new
      }).toThrowError(TypeError, /enter/)
    })
  })

  describe('add', () => {
    it('should render a toast with title, description and a close button in the header', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      const id = toaster.add({ title: 'Saved', description: 'Your changes are live.', instant: true })
      const toastEl = fixtureEl.querySelector('.toast')

      expect(id).toEqual(jasmine.any(String))
      expect(toastEl.getAttribute('data-coreui-toast-id')).toEqual(id)
      expect(toastEl.querySelector('.toast-header .toast-title').textContent).toEqual('Saved')
      expect(toastEl.querySelector('.toast-header .btn-close')).not.toBeNull()
      expect(toastEl.querySelector('.toast-body .toast-description').textContent).toEqual('Your changes are live.')
      expect(toastEl.querySelector('.toast-body .btn-close')).toBeNull()
      expect(toastEl.querySelector('.toast-action')).toBeNull()
      expect(toastEl).toHaveClass('show')
      expect(toastEl).toHaveClass('toast-instant')
    })

    it('should render a description-only toast with the close button in the body', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      toaster.add({ description: 'Copied', instant: true })
      const toastEl = fixtureEl.querySelector('.toast')

      expect(toastEl.querySelector('.toast-header')).toBeNull()
      expect(toastEl.querySelector('.toast-body .btn-close')).not.toBeNull()
      expect(toastEl.querySelector('.toast-body')).toHaveClass('toast-row')
    })

    it('should drop the close button when dismissible is false', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      toaster.add({
        title: 'Saved', description: 'Done', dismissible: false, instant: true
      })

      expect(fixtureEl.querySelector('.btn-close')).toBeNull()
    })

    it('should name the close buttons with ariaCloseLabel', () => {
      toaster = new Toaster(null, { container: fixtureEl, ariaCloseLabel: 'Zamknij' })

      toaster.add({ title: 'Zapisano', description: 'Gotowe', instant: true })
      toaster.add({ description: 'Skopiowano', instant: true })

      const closeButtons = fixtureEl.querySelectorAll('.btn-close')
      expect(closeButtons).toHaveSize(2)
      expect([...closeButtons].map(button => button.getAttribute('aria-label'))).toEqual(['Zamknij', 'Zamknij'])
    })

    it('should announce the title and description through the live regions of the page by priority', async () => {
      toaster = new Toaster(null, { container: fixtureEl })

      toaster.add({ title: 'Saved', description: 'Done', instant: true })
      await announced()
      toaster.add({ description: 'Failed', priority: 'high', instant: true })
      await announced()

      expect(messages('polite')).toEqual(['Saved. Done'])
      expect(messages('assertive')).toEqual(['Failed'])
      expect(fixtureEl.querySelector('[aria-live]')).toBeNull()
      expect(fixtureEl.querySelector('.toast').hasAttribute('role')).toBeFalse()
    })

    it('should announce every toast added at once', async () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 0 })

      toaster.add({ description: 'Row 1 saved', instant: true })
      toaster.add({ description: 'Row 2 saved', instant: true })
      toaster.add({ description: 'Row 3 saved', instant: true })
      await announced()

      expect(messages('polite')).toEqual(['Row 1 saved', 'Row 2 saved', 'Row 3 saved'])
    })

    it('should give a toast the normal priority by default', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const onClose = jasmine.createSpy('onClose')

      toaster.add({ description: 'Saved', instant: true, onClose })
      fixtureEl.querySelector('.btn-close').click()

      expect(onClose).toHaveBeenCalledWith(jasmine.objectContaining({ priority: 'normal' }))
    })

    it('should replace the announcement of an updated toast and drop it on removal', async () => {
      toaster = new Toaster(null, { container: fixtureEl })

      const id = toaster.add({ description: 'Uploading', instant: true })
      await announced()
      toaster.update(id, { description: 'Uploaded' })
      await announced()

      expect(messages('polite')).toEqual(['Uploaded'])

      const removed = hidden(fixtureEl.querySelector('.toast'))
      toaster.close(id)
      await removed

      expect(messages('polite')).toEqual([])
    })

    it('should announce only the update of a toast updated before its message was read', async () => {
      toaster = new Toaster(null, { container: fixtureEl })

      const id = toaster.add({ description: 'Uploading', instant: true })
      toaster.update(id, { description: 'Uploaded' })
      await announced()

      expect(messages('polite')).toEqual(['Uploaded'])
    })

    it('should announce an update as a new message so a repeat is read again', async () => {
      toaster = new Toaster(null, { container: fixtureEl })

      const id = toaster.add({ description: 'Uploading', instant: true })
      await announced()
      const first = region().firstElementChild
      toaster.update(id, { description: 'Uploading' })
      await announced()

      expect(messages('polite')).toEqual(['Uploading\u00A0'])
      expect(region().firstElementChild).not.toBe(first)
    })

    it('should drop a message from the region seven seconds after it was announced', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
      toaster = new Toaster(null, { container: fixtureEl, timeout: 0 })

      try {
        toaster.add({ description: 'Saved', instant: true })
        vi.advanceTimersByTime(100)
        expect(messages('polite')).toEqual(['Saved'])

        vi.advanceTimersByTime(6999)
        expect(messages('polite')).toEqual(['Saved'])

        vi.advanceTimersByTime(1)
        expect(messages('polite')).toEqual([])
        expect(fixtureEl.querySelectorAll('.toast')).toHaveSize(1)
      } finally {
        vi.useRealTimers()
      }
    })

    it('should announce a toast once, even when the toaster is disposed right after adding it', async () => {
      toaster = new Toaster(null, { container: fixtureEl })

      toaster.add({ description: 'Saved', instant: true })
      toaster.dispose()
      toaster = new Toaster(null, { container: fixtureEl })
      await announced()

      expect(messages('polite')).toEqual(['Saved'])
    })

    it('should announce in the dialog that holds the toaster when it opens right after the toast', async () => {
      fixtureEl.innerHTML = '<dialog><button type="button">Close</button><div class="toaster-host"></div></dialog>'
      const dialog = fixtureEl.querySelector('dialog')
      toaster = new Toaster(dialog.querySelector('.toaster-host'))

      try {
        toaster.add({ description: 'Loaded', instant: true })
        dialog.showModal()
        await new Promise(resolve => {
          setTimeout(resolve, 250)
        })

        expect(messages('polite', dialog)).toEqual(['Loaded'])
      } finally {
        dialog.close()
      }
    })

    it('should announce a toast added once a modal has hidden, after focus has settled', async () => {
      fixtureEl.innerHTML = '<dialog class="modal"><div class="modal-dialog"><div class="modal-content"><button type="button">Close</button></div></div></dialog>'
      const modalEl = fixtureEl.querySelector('.modal')
      const modal = new Modal(modalEl)
      toaster = new Toaster()
      toaster.add({ description: 'Before', instant: true })
      await vi.waitFor(() => {
        expect(messages('polite')).toEqual(['Before'])
      })
      await modal.show()

      modalEl.addEventListener('hidden.coreui.modal', () => {
        toaster.add({ description: 'Saved', instant: true })
      }, { once: true })
      await modal.hide()
      await new Promise(resolve => {
        setTimeout(resolve, 400)
      })
      expect(messages('polite')).toEqual(['Before'])

      await new Promise(resolve => {
        setTimeout(resolve, 200)
      })
      expect(messages('polite')).toEqual(['Before', 'Saved'])
      modal.dispose()
    })

    it('should announce inside an open modal dialog, which leaves the toaster inert', async () => {
      const dialog = document.createElement('dialog')
      dialog.innerHTML = '<button type="button">Close</button>'
      fixtureEl.append(dialog)
      toaster = new Toaster()
      dialog.showModal()

      try {
        toaster.add({ description: 'Saved', instant: true })
        await announced()

        expect(messages('polite', dialog)).toEqual(['Saved'])
        expect(messages('polite')).toEqual([])
      } finally {
        dialog.close()
      }
    })

    it('should add the theme, translucent and custom classes', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      toaster.add({
        description: 'Done', theme: 'success', translucent: true, class: 'my-toast wide', instant: true
      })
      const toastEl = fixtureEl.querySelector('.toast')

      expect(toastEl).toHaveClass('theme-success')
      expect(toastEl).toHaveClass('toast-translucent')
      expect(toastEl).toHaveClass('my-toast')
      expect(toastEl).toHaveClass('wide')
    })

    it('should ignore extra whitespace in the class option', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      expect(() => toaster.add({ description: 'Done', class: ' my-toast  wide ', instant: true })).not.toThrow()

      const toastEl = fixtureEl.querySelector('.toast')
      expect(toastEl).toHaveClass('my-toast')
      expect(toastEl).toHaveClass('wide')
    })

    it('should prepend in top placements and append in the others', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      toaster.add({ description: 'first', instant: true })
      toaster.add({ description: 'second', instant: true })
      expect(toaster._element.querySelector('.toast').textContent.trim()).toEqual('second')
      toaster.dispose()

      toaster = new Toaster(null, { container: fixtureEl, placement: 'bottom-end' })
      toaster.add({ description: 'first', instant: true })
      toaster.add({ description: 'second', instant: true })
      expect([...toaster._element.querySelectorAll('.toast')].at(-1).textContent.trim()).toEqual('second')
    })

    it('should fire add.coreui.toaster with the id', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const spy = jasmine.createSpy('add')
      toaster._element.addEventListener('add.coreui.toaster', spy)

      const id = toaster.add({ description: 'Done', instant: true })

      expect(spy).toHaveBeenCalledTimes(1)
      expect(spy.calls.mostRecent().args[0].id).toEqual(id)
    })

    it('should not autohide when timeout is 0', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      const id = toaster.add({ description: 'Sticky', timeout: 0, instant: true })

      expect(toaster._entries.get(id).instance._config.autohide).toBeFalse()
    })

    it('should replace a toast from its own onClose', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const rejections = []
      const onRejection = event => {
        rejections.push(event.reason)
        event.preventDefault()
      }

      window.addEventListener('unhandledrejection', onRejection)
      toaster.add({
        id: 'sync',
        description: 'Syncing',
        onClose: () => toaster.add({ id: 'sync', description: 'Synced', instant: true })
      })
      fixtureEl.querySelector('.btn-close').click()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })
      window.removeEventListener('unhandledrejection', onRejection)

      expect(rejections).toEqual([])
      expect(fixtureEl.querySelectorAll('.toast')).toHaveSize(1)
      expect(fixtureEl.querySelector('.toast-description').textContent).toEqual('Synced')
    })

    it('should replace an instant toast from its own onClose', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const onRemove = jasmine.createSpy('onRemove')
      const errors = []
      const onError = event => {
        errors.push(event.error ?? event.reason)
        event.preventDefault()
      }

      window.addEventListener('error', onError)
      window.addEventListener('unhandledrejection', onError)
      toaster.add({
        id: 'sync',
        description: 'Syncing',
        instant: true,
        onRemove,
        onClose: () => toaster.add({ id: 'sync', description: 'Synced', instant: true })
      })
      fixtureEl.querySelector('.btn-close').click()
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onError)

      expect(errors).toEqual([])
      expect(onRemove).toHaveBeenCalledTimes(1)
      expect(toaster.getToasts().map(toast => toast.id)).toEqual(['sync'])
      expect(toaster.getToasts()[0].element).toBe(fixtureEl.querySelector('.toast'))
    })

    it('should keep one toast when the replaced toast adds its id again from onRemove', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      toaster.add({
        id: 'x',
        description: 'one',
        onRemove: () => toaster.add({ id: 'x', description: 'from onRemove', instant: true })
      })
      toaster.close('x')
      toaster.add({ id: 'x', description: 'two', instant: true })

      expect(fixtureEl.querySelectorAll('.toast')).toHaveSize(1)
      expect(toaster.getToasts()).toHaveSize(1)
      expect(fixtureEl.querySelector('.toast-description').textContent).toEqual('two')
    })

    it('should update in place when the id already exists', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      toaster.add({ id: 'save', description: 'Saving', instant: true })
      toaster.add({ id: 'save', description: 'Saved', instant: true })

      const toasts = fixtureEl.querySelectorAll('.toast')
      expect(toasts).toHaveSize(1)
      expect(toasts[0].querySelector('.toast-description').textContent).toEqual('Saved')
      expect(toasts[0].getAttribute('data-coreui-update-key')).toEqual('1')
      expect(toaster.getToasts()[0].updateKey).toEqual(1)
    })

    it('should replace a closing toast when its id is added again', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const onRemove = jasmine.createSpy('onRemove')

      toaster.add({
        id: 'draft', description: 'Draft saved', action: { label: 'Undo' }, onRemove
      })
      const leavingEl = fixtureEl.querySelector('.toast')
      toaster.close('draft')

      toaster.add({ id: 'draft', description: 'Draft saved again', instant: true })

      const toasts = fixtureEl.querySelectorAll('.toast')
      expect(leavingEl.isConnected).toBeFalse()
      expect(onRemove).toHaveBeenCalledTimes(1)
      expect(toasts).toHaveSize(1)
      expect(toasts[0].querySelector('.toast-description').textContent).toEqual('Draft saved again')
      expect(toasts[0].querySelector('.toast-action')).toBeNull()
      expect(toaster.getToasts().map(toast => toast.id)).toEqual(['draft'])
      expect(toaster.getToasts()[0].element).toBe(toasts[0])
    })

    it('should render an action button and call its handler', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const onClick = jasmine.createSpy('onClick')

      const id = toaster.add({ description: 'Deleted', action: { label: 'Undo', onClick }, instant: true })
      const actionEl = fixtureEl.querySelector('.toast-action')
      expect(actionEl.textContent).toEqual('Undo')

      actionEl.click()

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onClick.calls.mostRecent().args[1].id).toEqual(id)
    })

    it('should write text, not markup, unless html is enabled', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      toaster.add({ description: '<b>bold</b>', instant: true })
      expect(fixtureEl.querySelector('.toast-description b')).toBeNull()
      toaster.dispose()

      toaster = new Toaster(null, { container: fixtureEl, html: true })
      toaster.add({ description: '<b>bold</b><script>window.__toasterXss = true</script>', instant: true })
      expect(fixtureEl.querySelector('.toast-description b')).not.toBeNull()
      expect(fixtureEl.querySelector('.toast-description script')).toBeNull()
    })
  })

  describe('update', () => {
    it('should replace content, theme and update key', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({ title: 'Upload', description: '0%', instant: true })

      toaster.update(id, { description: '100%', theme: 'success' })
      const toastEl = fixtureEl.querySelector('.toast')

      expect(toastEl.querySelector('.toast-title').textContent).toEqual('Upload')
      expect(toastEl.querySelector('.toast-description').textContent).toEqual('100%')
      expect(toastEl).toHaveClass('theme-success')
      expect(toastEl).toHaveClass('show')
      expect(toastEl.getAttribute('data-coreui-update-key')).toEqual('1')
    })

    it('should derive the update from the previous toast when given a function', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({ description: 'one', data: { count: 1 }, instant: true })

      toaster.update(id, previous => ({ description: `count ${previous.data.count + 1}` }))

      expect(fixtureEl.querySelector('.toast-description').textContent).toEqual('count 2')
    })

    it('should ignore an unknown id', () => {
      toaster = new Toaster(null, { container: fixtureEl })

      expect(() => toaster.update('missing', { description: 'x' })).not.toThrow()
    })
  })

  describe('limit', () => {
    it('should keep the newest toasts visible and mark the oldest as limited', () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 2 })

      const first = toaster.add({ description: 'first', instant: true })
      toaster.add({ description: 'second', instant: true })
      toaster.add({ description: 'third', instant: true })

      const firstEl = fixtureEl.querySelector(`[data-coreui-toast-id="${first}"]`)
      expect(firstEl.hasAttribute('data-coreui-limited')).toBeTrue()
      expect(firstEl.inert).toBeTrue()
      expect(fixtureEl.querySelectorAll('.toast:not([data-coreui-limited])')).toHaveSize(2)
      expect(toaster.getToasts().map(toast => toast.limited)).toEqual([true, false, false])
    })

    it('should release the oldest limited toast when a visible one goes away', async () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 2 })

      const first = toaster.add({ description: 'first', instant: true })
      const second = toaster.add({ description: 'second', instant: true })
      toaster.add({ description: 'third', instant: true })

      const secondEl = fixtureEl.querySelector(`[data-coreui-toast-id="${second}"]`)
      const removed = hidden(secondEl)
      toaster.close(second)
      await removed

      const firstEl = fixtureEl.querySelector(`[data-coreui-toast-id="${first}"]`)
      expect(firstEl.hasAttribute('data-coreui-limited')).toBeFalse()
      expect(firstEl.inert).toBeFalse()
    })

    it('should stop waiting for the fade of a limited toast that a toast with the same id replaces', async () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 1 })

      toaster.add({ description: 'first', id: 'x', instant: true })
      toaster.add({ description: 'second', instant: true })
      const firstEl = fixtureEl.querySelector('[data-coreui-toast-id="x"]')

      toaster.close('x')
      toaster.add({ description: 'again', id: 'x', instant: true })
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(firstEl.isConnected).toBeFalse()
      expect(firstEl.style.display).not.toEqual('none')
    })

    it('should keep limited toasts hidden while every toast closes', async () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 1 })

      toaster.add({ description: 'first' })
      toaster.add({ description: 'second' })
      toaster.add({ description: 'third' })
      for (const element of fixtureEl.querySelectorAll('.toast')) {
        element.style.transitionDuration = '20ms'
      }

      await new Promise(resolve => {
        setTimeout(resolve, 40)
      })

      const limited = [...fixtureEl.querySelectorAll('[data-coreui-limited]')]
      expect(limited).toHaveSize(2)
      expect(limited.every(element => element.style.display === 'none')).toBeTrue()

      const shown = []
      const observer = new MutationObserver(() => {
        shown.push(...limited.filter(element => element.style.display !== 'none'))
      })
      for (const element of limited) {
        observer.observe(element, { attributes: true, attributeFilter: ['style'] })
      }

      const removals = [...fixtureEl.querySelectorAll('.toast')].map(element => hidden(element))
      toaster.close()
      await Promise.all(removals)
      observer.disconnect()

      expect(shown).toHaveSize(0)
      expect(fixtureEl.querySelectorAll('.toast')).toHaveSize(0)
    })

    it('should not release a closing limited toast when a sibling is removed', () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 1 })
      const first = toaster.add({ description: 'first' })
      toaster.add({ description: 'second', instant: true })
      const firstEl = fixtureEl.querySelector(`[data-coreui-toast-id="${first}"]`)

      toaster.close()

      expect(firstEl.hasAttribute('data-coreui-limited')).toBeTrue()
      expect(firstEl.inert).toBeTrue()
    })

    it('should leave a limited toast hidden when a closing toast is replaced', async () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 1 })

      toaster.add({ description: 'first' })
      toaster.add({ id: 'b', description: 'second' })
      for (const element of fixtureEl.querySelectorAll('.toast')) {
        element.style.transitionDuration = '20ms'
      }

      await new Promise(resolve => {
        setTimeout(resolve, 40)
      })

      const limited = fixtureEl.querySelector('[data-coreui-limited]')
      const records = []
      const observer = new MutationObserver(list => records.push(...list))
      observer.observe(limited, { attributes: true, attributeFilter: ['data-coreui-limited'] })

      toaster.close('b')
      toaster.add({ id: 'b', description: 'second again', instant: true })
      const { display } = limited.style
      await Promise.resolve()
      observer.disconnect()

      expect(display).toEqual('none')
      expect(records).toHaveSize(0)
    })

    it('should not limit anything when limit is 0', () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 0 })

      for (let index = 0; index < 5; index++) {
        toaster.add({ description: `toast ${index}`, instant: true })
      }

      expect(fixtureEl.querySelectorAll('[data-coreui-limited]')).toHaveSize(0)
    })
  })

  describe('close', () => {
    it('should hide one toast, remove it and call onClose and onRemove', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const onClose = jasmine.createSpy('onClose')
      const onRemove = jasmine.createSpy('onRemove')
      const removeSpy = jasmine.createSpy('remove')
      toaster._element.addEventListener('remove.coreui.toaster', removeSpy)

      const id = toaster.add({
        description: 'Done', onClose, onRemove, instant: true
      })
      toaster.add({ description: 'Other', instant: true })
      const toastEl = fixtureEl.querySelector(`[data-coreui-toast-id="${id}"]`)
      const removed = hidden(toastEl)

      toaster.close(id)
      await removed

      expect(onClose).toHaveBeenCalledTimes(1)
      expect(onRemove).toHaveBeenCalledTimes(1)
      expect(onRemove.calls.mostRecent().args[0].id).toEqual(id)
      expect(removeSpy.calls.mostRecent().args[0].id).toEqual(id)
      expect(fixtureEl.querySelector(`[data-coreui-toast-id="${id}"]`)).toBeNull()
      expect(fixtureEl.querySelectorAll('.toast')).toHaveSize(1)
      expect(toaster.getToasts()).toHaveSize(1)
    })

    it('should close every toast without an id', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      toaster.add({ description: 'one', instant: true })
      toaster.add({ description: 'two', instant: true })
      const removals = [...fixtureEl.querySelectorAll('.toast')].map(element => hidden(element))

      toaster.close()
      await Promise.all(removals)

      expect(fixtureEl.querySelectorAll('.toast')).toHaveSize(0)
      expect(toaster.getToasts()).toHaveSize(0)
    })

    it('should remove a toast dismissed through its close button', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({ description: 'Done', instant: true })
      const toastEl = fixtureEl.querySelector('.toast')
      const removed = hidden(toastEl)

      toastEl.querySelector('.btn-close').click()
      await removed

      expect(fixtureEl.querySelector('.toast')).toBeNull()
      expect(toaster.getToasts().some(toast => toast.id === id)).toBeFalse()
    })

    it('should stop listening on a toast once it is removed', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const onClick = jasmine.createSpy('onClick')

      const id = toaster.add({ description: 'Deleted', action: { label: 'Undo', onClick }, instant: true })
      const toastEl = fixtureEl.querySelector('.toast')
      const actionEl = toastEl.querySelector('.toast-action')
      const removed = hidden(toastEl)
      toaster.close(id)
      await removed

      actionEl.click()

      expect(onClick).not.toHaveBeenCalled()
    })
  })

  describe('motion', () => {
    it('should slide the remaining toasts into place when one is removed', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const animate = spyOn(Element.prototype, 'animate').and.callThrough()
      spyOn(window, 'matchMedia').and.returnValue({ matches: false })

      toaster.add({ description: 'first' })
      const second = toaster.add({ description: 'second' })
      for (const element of fixtureEl.querySelectorAll('.toast')) {
        element.style.transition = 'opacity 20ms'
      }

      animate.calls.reset()

      const secondEl = fixtureEl.querySelector(`[data-coreui-toast-id="${second}"]`)
      const removed = hidden(secondEl)
      toaster.close(second)
      await removed

      const [[from, to], { fill }] = animate.calls.allArgs()[0]
      expect(from.transform).toBe('translateY(0px)')
      expect(to.transform).toMatch(/^translateY\(-?[1-9]/)
      expect(fill).toBe('forwards')
    })

    for (const [name, stack, closed] of [['a toast that keeps its place', false, 'first'], ['the toasts of a stack', true, 'second']]) {
      it(`should not glide ${name} when another one is removed`, async () => {
        toaster = new Toaster(null, { container: fixtureEl, stack })
        const animate = spyOn(Element.prototype, 'animate').and.callThrough()
        spyOn(window, 'matchMedia').and.returnValue({ matches: false })
        toaster._element.style.margin = '0'
        const ids = { first: toaster.add({ description: 'first' }), second: toaster.add({ description: 'second' }) }
        for (const element of fixtureEl.querySelectorAll('.toast')) {
          element.style.transition = 'opacity 20ms'
        }

        animate.calls.reset()
        const removed = hidden(toaster._entries.get(ids[closed]).toast.element)
        toaster.close(ids[closed])
        await removed

        expect(animate).not.toHaveBeenCalled()
      })
    }

    it('should leave out a toast hidden by the limit, also while it fades', async () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 2 })
      spyOn(window, 'matchMedia').and.returnValue({ matches: false })
      const glide = vi.spyOn(toaster, '_glide')
      const limited = toaster._entries.get(toaster.add({ description: 'first' })).toast.element
      toaster.add({ description: 'second' })
      const third = toaster.add({ description: 'third' })
      expect(limited.style.display).toBe('block')

      toaster.close(third)

      const collapsing = glide.mock.calls.filter(call => call[4] === 'forwards').map(([element]) => element)
      expect(collapsing.length).toBeGreaterThan(0)
      expect(collapsing).not.toContain(limited)

      limited.style.display = 'none'
      expect(toaster._layout().has(limited)).toBeFalse()
    })

    it('should not glide the neighbours of an instant toast', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const animate = spyOn(Element.prototype, 'animate').and.callThrough()
      spyOn(window, 'matchMedia').and.returnValue({ matches: false })

      toaster.add({ description: 'first', instant: true })
      const second = toaster.add({ description: 'second', instant: true })
      animate.calls.reset()

      const secondEl = fixtureEl.querySelector(`[data-coreui-toast-id="${second}"]`)
      const removed = hidden(secondEl)
      toaster.close(second)
      await removed

      expect(animate).not.toHaveBeenCalled()
    })

    it('should not animate positions when reduced motion is preferred', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const animate = spyOn(Element.prototype, 'animate').and.callThrough()
      spyOn(window, 'matchMedia').and.returnValue({ matches: true })

      const first = toaster.add({ description: 'first', instant: true })
      toaster.add({ description: 'second', instant: true })
      const firstEl = fixtureEl.querySelector(`[data-coreui-toast-id="${first}"]`)
      const removed = hidden(firstEl)
      toaster.close(first)
      await removed

      expect(animate).not.toHaveBeenCalled()
    })
  })

  describe('stack', () => {
    it('should index the toasts from the newest and fold those behind the third', () => {
      toaster = new Toaster(null, { container: fixtureEl, stack: true, limit: 0 })
      const ids = ['one', 'two', 'three', 'four'].map(description => toaster.add({ description, instant: true }))
      const byId = id => fixtureEl.querySelector(`[data-coreui-toast-id="${id}"]`)

      expect(toaster._element).toHaveClass('toast-container-stack')
      expect(byId(ids[3]).getAttribute('data-coreui-stack-index')).toEqual('0')
      expect(byId(ids[0]).getAttribute('data-coreui-stack-index')).toEqual('3')
      expect(byId(ids[0]).hasAttribute('data-coreui-stack-hidden')).toBeTrue()
      expect(byId(ids[1]).hasAttribute('data-coreui-stack-hidden')).toBeFalse()
      expect(byId(ids[3]).style.getPropertyValue('--cui-toast-stack-before')).toEqual('0px')
      expect(Number.parseFloat(byId(ids[2]).style.getPropertyValue('--cui-toast-stack-before'))).toBeGreaterThan(0)
      expect(toaster._element.style.getPropertyValue('--cui-toast-stack-count')).toEqual('4')
    })

    it('should run the timer of the front toast only', () => {
      toaster = new Toaster(null, { container: fixtureEl, stack: true, limit: 0 })
      const first = toaster.add({ description: 'first', instant: true })
      const second = toaster.add({ description: 'second', instant: true })

      expect(toaster._entries.get(first).instance._timeout).toBeNull()
      expect(toaster._entries.get(second).instance._timeout).not.toBeNull()
    })

    it('should not let a toast behind restart its own timer', () => {
      toaster = new Toaster(null, { container: fixtureEl, stack: true, limit: 0 })
      const first = toaster.add({ description: 'first', instant: true })
      toaster.add({ description: 'second', instant: true })
      const behind = toaster._entries.get(first)

      behind.toast.element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      behind.toast.element.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }))
      behind.instance._maybeScheduleHide()

      expect(behind.instance._timeout).toBeNull()
    })

    it('should count from the last toast in a bottom placement', () => {
      toaster = new Toaster(null, { container: fixtureEl, stack: true, placement: 'bottom-end' })
      toaster.add({ description: 'first', instant: true })
      toaster.add({ description: 'second', instant: true })

      const toasts = toaster._element.querySelectorAll('.toast')
      expect(toasts[1].getAttribute('data-coreui-stack-index')).toEqual('0')
      expect(toasts[0].getAttribute('data-coreui-stack-index')).toEqual('1')
    })

    it('should bring the next toast to the front while the front one closes', () => {
      toaster = new Toaster(null, { container: fixtureEl, stack: true })
      const first = toaster._entries.get(toaster.add({ description: 'first', instant: true }))
      const second = toaster.add({ description: 'second' })
      expect(first.instance._timeout).toBeNull()

      toaster.close(second)

      expect(first.toast.element.getAttribute('data-coreui-stack-index')).toEqual('0')
      expect(first.instance._timeout).not.toBeNull()
    })

    it('should not keep a limited toast hidden behind the stack', () => {
      toaster = new Toaster(null, { container: fixtureEl, stack: true, limit: 4 })
      const { element } = toaster._entries.get(toaster.add({ description: 'first', instant: true })).toast
      for (const description of ['second', 'third', 'fourth']) {
        toaster.add({ description, instant: true })
      }

      expect(element.hasAttribute('data-coreui-stack-hidden')).toBeTrue()

      toaster.add({ description: 'fifth', instant: true })

      expect(element.hasAttribute('data-coreui-limited')).toBeTrue()
      expect(element.hasAttribute('data-coreui-stack-hidden')).toBeFalse()
    })

    it('should leave limited toasts out of the stack', () => {
      toaster = new Toaster(null, { container: fixtureEl, stack: true, limit: 1 })
      const first = toaster.add({ description: 'first', instant: true })
      toaster.add({ description: 'second', instant: true })

      expect(fixtureEl.querySelector(`[data-coreui-toast-id="${first}"]`).hasAttribute('data-coreui-stack-index')).toBeFalse()
      expect(toaster._element.style.getPropertyValue('--cui-toast-stack-count')).toEqual('1')
    })
  })

  describe('timers', () => {
    it('should keep the running timer when the stack is laid out again', () => {
      toaster = new Toaster(null, { container: fixtureEl, stack: true })
      const { instance } = toaster._entries.get(toaster.add({ description: 'first', instant: true }))
      const timer = instance._timeout
      expect(timer).not.toBeNull()

      toaster._layoutStack()

      expect(instance._timeout).toBe(timer)
    })

    it('should pause every toast while the pointer is over the container and resume on leave', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const first = toaster.add({ description: 'first', instant: true })
      const second = toaster.add({ description: 'second', instant: true })
      const entries = [first, second].map(id => toaster._entries.get(id))
      expect(entries.every(entry => entry.instance._timeout !== null)).toBeTrue()

      toaster._element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      expect(entries.every(entry => entry.instance._timeout === null)).toBeTrue()

      toaster._element.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }))
      expect(entries.every(entry => entry.instance._timeout !== null)).toBeTrue()
    })

    for (const [name, enter, leave] of [['pointer', 'mouseover', 'mouseout'], ['focus', 'focusin', 'focusout']]) {
      it(`should hold a toast added while the ${name} is in the container until it leaves`, () => {
        toaster = new Toaster(null, { container: fixtureEl })
        toaster.add({ description: 'Uploading', instant: true, timeout: 0 })
        const send = type => fixtureEl.querySelector('.btn-close').dispatchEvent(new FocusEvent(type, { bubbles: true, relatedTarget: document.body }))

        send(enter)
        const { instance } = toaster._entries.get(toaster.add({ description: 'Saved', instant: true }))
        expect(instance._timeout).toBeNull()

        send(leave)
        expect(instance._timeout).not.toBeNull()
      })
    }

    for (const stack of [false, true]) {
      it(`should hold a toast updated while the container is paused with stack ${stack}`, () => {
        toaster = new Toaster(null, { container: fixtureEl, stack })
        const id = toaster.add({ description: 'Uploading', instant: true, timeout: 0 })
        const { instance } = toaster._entries.get(id)

        toaster.pause()
        toaster.update(id, { description: 'Uploaded', timeout: 5000 })
        toaster.update(id, { description: 'Done' })
        expect(instance._timeout).toBeNull()

        toaster.resume()
        expect(instance._timeout).not.toBeNull()
      })
    }

    it('should stop the running timer when an update turns autohide off', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({ description: 'Saving', instant: true })
      const { instance } = toaster._entries.get(id)
      expect(instance._timeout).not.toBeNull()

      toaster.update(id, { timeout: 0 })

      expect(instance._timeout).toBeNull()
    })

    it('should count a new timeout from the update', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({ description: 'Saving', instant: true })
      const { instance } = toaster._entries.get(id)
      const timer = instance._timeout

      toaster.update(id, { timeout: 2000 })

      expect(instance._timeout).not.toBeNull()
      expect(instance._timeout).not.toBe(timer)
    })

    it('should start the timer of a limited toast once it is shown', async () => {
      toaster = new Toaster(null, { container: fixtureEl, limit: 1 })
      const id = toaster.add({ description: 'Uploading', instant: true, timeout: 0 })
      const newest = toaster.add({ description: 'Offline', instant: true, timeout: 0 })
      const { instance } = toaster._entries.get(id)

      toaster.update(id, { description: 'Uploaded', timeout: 5000 })
      expect(instance._timeout).toBeNull()

      const gone = hidden(toaster._entries.get(newest).toast.element)
      toaster.close(newest)
      await gone

      expect(instance._timeout).not.toBeNull()
    })

    it('should resume when a closing toast takes the focus with it', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const first = toaster._entries.get(toaster.add({ description: 'first', instant: true }))
      const second = toaster._entries.get(toaster.add({ description: 'second', timeout: 0 }))
      const close = second.toast.element.querySelector('.btn-close')
      toaster.close(second.toast.id)
      close.focus()
      expect(first.instance._timeout).toBeNull()

      const blurred = vi.spyOn(close, 'blur')
      toaster._remove(second)

      expect(blurred).toHaveBeenCalled()
      expect(first.instance._timeout).not.toBeNull()
    })

    const over = target => target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))

    it('should resume once the pointer is elsewhere after the toast under it is removed', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const first = toaster._entries.get(toaster.add({ description: 'first', instant: true }))
      const second = toaster.add({ description: 'second', instant: true, timeout: 0 })
      over(toaster._entries.get(second).toast.element.querySelector('.btn-close'))
      toaster.close(second)
      expect(first.instance._timeout).toBeNull()

      over(document.body)

      expect(first.instance._timeout).not.toBeNull()
    })

    for (const pauseOnHover of [true, false]) {
      it(`should hold an updated toast until the pointer is elsewhere, with pauseOnHover ${pauseOnHover}`, () => {
        toaster = new Toaster(null, { container: fixtureEl, pauseOnHover })
        const { instance, toast } = toaster._entries.get(toaster.add({ action: { label: 'Undo' }, description: 'Archived', instant: true }))
        over(toast.element.querySelector('.toast-action'))

        toaster.update(toast.id, { action: null, description: 'Restored' })
        expect(instance._timeout).toBeNull()

        over(document.body)
        expect(instance._timeout).not.toBeNull()
      })
    }

    it('should leave a toaster the page paused with pauseOnHover off when the toast under the pointer is removed', () => {
      toaster = new Toaster(null, { container: fixtureEl, pauseOnHover: false })
      const first = toaster._entries.get(toaster.add({ description: 'first', instant: true }))
      const second = toaster.add({ description: 'second', instant: true })
      over(toaster._entries.get(second).toast.element)
      toaster.pause()
      toaster.close(second)

      over(document.body)

      expect(first.instance._timeout).toBeNull()
    })

    it('should stop watching the pointer when it is disposed', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const { toast } = toaster._entries.get(toaster.add({ description: 'first', instant: true }))
      over(toast.element)
      const left = vi.fn()
      document.addEventListener('mouseout', left)

      toaster.dispose()
      over(document.body)

      expect(left).not.toHaveBeenCalled()
      document.removeEventListener('mouseout', left)
      toaster = null
    })

    it('should not resume when the pointer moves between toasts', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({ description: 'first', instant: true })
      toaster.add({ description: 'second', instant: true })
      const entry = toaster._entries.get(id)

      toaster._element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
      toaster._element.querySelector('.toast').dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: [...toaster._element.querySelectorAll('.toast')].at(-1) }))

      expect(entry.instance._timeout).toBeNull()
    })

    for (const [name, enter, leave] of [['pointer', 'mouseover', 'mouseout'], ['focus', 'focusin', 'focusout']]) {
      it(`should stay open when the ${name} leaves the toast and comes back`, () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

        try {
          toaster = new Toaster(null, { container: fixtureEl, timeout: 200 })
          const { toast } = toaster._entries.get(toaster.add({ description: 'Saved', instant: true }))
          const close = fixtureEl.querySelector('.btn-close')
          const send = (type, relatedTarget) => close.dispatchEvent(new FocusEvent(type, { bubbles: true, relatedTarget }))

          send(enter, document.body)
          send(leave, document.body)
          send(enter, document.body)
          vi.advanceTimersByTime(400)

          expect(toast.element).toHaveClass('show')
        } finally {
          vi.useRealTimers()
        }
      })
    }

    it('should hide a toast whose focused action an update removes from the keyboard', async () => {
      toaster = new Toaster(null, { container: fixtureEl, timeout: 200 })
      toaster.add({
        description: 'Archived',
        dismissible: false,
        instant: true,
        action: { label: 'Undo', onClick: (_event, toast) => toaster.update(toast.id, { action: null, description: 'Restored' }) }
      })
      fixtureEl.querySelector('.toast-action').focus()

      await userEvent.keyboard('{Enter}')
      expect(fixtureEl.querySelector('.toast-action')).toBeNull()
      await new Promise(resolve => {
        setTimeout(resolve, 500)
      })

      expect(toaster.getToasts()).toHaveSize(0)
    })
  })

  describe('promise', () => {
    it('should show the loading state and switch to success', async () => {
      toaster = new Toaster(null, { container: fixtureEl, timeout: 0 })
      const promise = Promise.resolve('world')

      const result = toaster.promise(promise, {
        loading: { description: 'Loading…', instant: true },
        success: value => `Hello ${value}`,
        error: 'Failed'
      })

      expect(fixtureEl.querySelector('.toast-description').textContent).toEqual('Loading…')
      expect(toaster.getToasts()[0].timeout).toEqual(0)

      await result
      await Promise.resolve()

      const toastEl = fixtureEl.querySelector('.toast')
      expect(toastEl.querySelector('.toast-description').textContent).toEqual('Hello world')
      expect(toastEl).toHaveClass('theme-success')
    })

    it('should switch to the error state when the promise rejects', async () => {
      toaster = new Toaster(null, { container: fixtureEl, timeout: 0 })
      const promise = Promise.reject(new Error('boom'))

      const result = toaster.promise(promise, {
        loading: 'Loading…',
        success: 'Done',
        error: error => ({ title: 'Failed', description: error.message })
      })

      await result.catch(() => {})
      await Promise.resolve()

      const toastEl = fixtureEl.querySelector('.toast')
      expect(toastEl.querySelector('.toast-title').textContent).toEqual('Failed')
      expect(toastEl.querySelector('.toast-description').textContent).toEqual('boom')
      expect(toastEl).toHaveClass('theme-danger')
    })

    it('should leave a disposed toaster alone when the promise settles', async () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const rejections = []
      const onRejection = event => {
        rejections.push(event.reason)
        event.preventDefault()
      }

      window.addEventListener('unhandledrejection', onRejection)
      let resolve
      let reject
      const resolving = new Promise(resolver => {
        resolve = resolver
      })
      const rejecting = new Promise((resolver, rejecter) => {
        reject = rejecter
      })
      toaster.promise(resolving, { loading: 'Loading…', success: 'Done', error: 'Failed' })
      toaster.promise(rejecting, { loading: 'Loading…', success: 'Done', error: 'Failed' }).catch(() => {})

      toaster.dispose()
      resolve('value')
      reject(new Error('boom'))
      await new Promise(resolver => {
        setTimeout(resolver, 20)
      })
      window.removeEventListener('unhandledrejection', onRejection)

      expect(rejections).toEqual([])
    })
  })

  describe('modal', () => {
    const MODAL = '<dialog class="modal" id="m1"><div class="modal-dialog"><div class="modal-content"><input id="field"><button type="button" id="save">Save</button></div></div></dialog>'
    const frame = () => new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    })
    const closeButton = () => toaster._element.querySelector('.btn-close')
    const hits = element => {
      const rect = element.getBoundingClientRect()
      return document.elementFromPoint(rect.x + (rect.width / 2), rect.y + (rect.height / 2)) === element
    }

    let modals

    beforeEach(() => {
      modals = []
    })

    afterEach(() => {
      for (const modal of modals) {
        modal.dispose()
      }
    })

    const openModal = async (html = MODAL, selector = '#m1') => {
      fixtureEl.insertAdjacentHTML('beforeend', html)
      const modal = new Modal(fixtureEl.querySelector(selector))
      modals.push(modal)
      const shown = new Promise(resolve => {
        modal._element.addEventListener('shown.coreui.modal', resolve, { once: true })
      })
      modal.show()
      await shown
      return modal
    }

    it('should place the container on its base as an open popover', () => {
      toaster = new Toaster()

      expect(toaster._element.parentNode).toBe(document.body)
      expect(toaster._element.popover).toBe('manual')
      expect(toaster._element.matches(':popover-open')).toBeTrue()
    })

    it('should place the container in the open modal when it starts inside one', async () => {
      const modal = await openModal()
      toaster = new Toaster()

      expect(toaster._element.parentNode).toBe(modal._element)
      expect(toaster._element.matches(':popover-open')).toBeTrue()
    })

    it('should move the container into a modal that opens above the backdrop', async () => {
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      const modal = await openModal()

      expect(toaster._element.parentNode).toBe(modal._element)
      expect(hits(closeButton())).toBeTrue()

      await userEvent.click(closeButton())
      expect(modal._element.open).toBeTrue()
      expect(toaster.getToasts()).toHaveSize(0)
    })

    it('should follow the topmost of stacked modals', async () => {
      toaster = new Toaster()
      const first = await openModal()
      const second = await openModal(MODAL.replace('m1', 'm2'), '#m2')

      expect(toaster._element.parentNode).toBe(second._element)

      second.hide()
      expect(toaster._element.parentNode).toBe(first._element)
    })

    it('should keep the toasts of a modal that starts closing', async () => {
      toaster = new Toaster()
      const modal = await openModal()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })

      modal.hide()

      expect(toaster._element.parentNode).toBe(document.body)
      expect(toaster.getToasts()).toHaveSize(1)
      expect(toaster._element.querySelector('.toast')).toHaveClass('show')
      expect(toaster._element.matches(':popover-open')).toBeTrue()
    })

    it('should move the container out before the modal hides its own toasts', async () => {
      toaster = new Toaster()
      const modal = await openModal()
      const parents = []
      const hideChildComponents = modal._hideChildComponents.bind(modal)
      modal._hideChildComponents = () => {
        parents.push(toaster._element.parentNode)
        hideChildComponents()
      }

      modal.hide()

      expect(parents).toEqual([document.body])
    })

    it('should keep the toasts of a modal closed natively', async () => {
      toaster = new Toaster()
      const modal = await openModal()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })

      modal._element.close()

      await vi.waitFor(() => {
        expect(toaster._element.parentNode).toBe(document.body)
      })
      expect(toaster.getToasts()).toHaveSize(1)
    })

    it('should stay in the new modal when one modal replaces another', async () => {
      toaster = new Toaster()
      await openModal(MODAL.replace('</div></div></dialog>', '<button type="button" id="swap" data-coreui-toggle="modal" data-coreui-target="#m2">Next</button></div></div></dialog>'))
      fixtureEl.insertAdjacentHTML('beforeend', MODAL.replace('m1', 'm2'))

      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      fixtureEl.querySelector('#swap').click()
      await Promise.resolve()

      expect(toaster._element.parentNode).toBe(fixtureEl.querySelector('#m2'))
      expect(toaster.getToasts()).toHaveSize(1)
      expect(toaster._element.querySelector('.toast')).toHaveClass('show')
      modals.push(Modal.getInstance(fixtureEl.querySelector('#m2')))
    })

    it('should leave the container where it is for a non-modal dialog', async () => {
      toaster = new Toaster()
      fixtureEl.innerHTML = '<dialog class="dialog" id="d1"><button type="button">Close</button></dialog>'
      const dialog = new Dialog(fixtureEl.querySelector('#d1'), { modal: false })
      dialog.show()
      await Promise.resolve()

      expect(toaster._element.parentNode).toBe(document.body)
      dialog.dispose()
    })

    it('should never move a container the page provides', async () => {
      fixtureEl.innerHTML = '<div id="own" class="toast-container"></div>'
      toaster = new Toaster('#own')
      await openModal()

      expect(toaster._element.parentNode).toBe(fixtureEl)
      expect(toaster._element.hasAttribute('popover')).toBeFalse()
    })

    it('should stop following the modals once disposed', async () => {
      toaster = new Toaster()
      const element = toaster._element
      toaster.dispose()
      toaster = null
      await openModal()

      expect(element.isConnected).toBeFalse()
    })

    it('should remember where the focus came from', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      const save = modal._element.querySelector('#save')
      save.focus()

      closeButton().focus()

      expect(toaster._focusOrigin).toBe(save)
    })

    it('should remember a scripted focus that comes from outside', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      const field = modal._element.querySelector('#field')
      field.focus()

      closeButton().focus()
      closeButton().dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: modal._element.querySelector('#save') }))

      expect(toaster._focusOrigin).toBe(modal._element.querySelector('#save'))
    })

    it('should leave the focus to the closing modal', async () => {
      fixtureEl.innerHTML = '<button type="button" id="opener">Open</button>'
      const opener = fixtureEl.querySelector('#opener')
      opener.focus()
      const modal = await openModal()
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      closeButton().focus()

      modal.hide()
      await new Promise(resolve => {
        modal._element.addEventListener('hidden.coreui.modal', resolve, { once: true })
      })

      expect(document.activeElement).toBe(opener)
    })

    it('should resume the toasts when the modal holding the focused one closes', async () => {
      const modal = await openModal()
      toaster = new Toaster(null, { timeout: 300 })
      toaster._element.style.pointerEvents = 'none'
      toaster.add({ description: 'Saved', instant: true })
      closeButton().focus()

      modal.hide()
      await new Promise(resolve => {
        setTimeout(resolve, 700)
      })

      expect(toaster.getToasts()).toHaveSize(0)
    })

    it('should not bring back a container the page removed', async () => {
      toaster = new Toaster()
      toaster._element.remove()
      await openModal()

      expect(toaster._element.isConnected).toBeFalse()
    })

    it('should give the focus back to where it came from when the focused toast goes', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      const field = modal._element.querySelector('#field')
      field.focus()
      closeButton().focus()

      closeButton().click()

      expect(document.activeElement).toBe(field)
    })

    it('should keep the focus in the modal when the element it came from is gone', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      const field = modal._element.querySelector('#field')
      field.focus()
      closeButton().focus()
      field.remove()

      closeButton().click()

      expect(document.activeElement).toBe(modal._element.querySelector('#save'))
    })

    it('should forget where the focus came from once it leaves for no element', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      const save = modal._element.querySelector('#save')
      save.focus()
      closeButton().focus()
      closeButton().blur()
      closeButton().focus()

      closeButton().click()

      expect(document.activeElement).not.toBe(save)
    })

    it('should keep where the focus came from across a window switch', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      const save = modal._element.querySelector('#save')
      save.focus()
      closeButton().focus()
      closeButton().dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
      closeButton().dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: null }))

      closeButton().click()

      expect(document.activeElement).toBe(save)
    })

    it('should give the focus back after a pointer close', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      const field = modal._element.querySelector('#field')
      field.focus()
      closeButton().focus()

      await userEvent.click(closeButton())

      expect(document.activeElement).toBe(field)
    })

    it('should bounce an Escape from a toast in a dialog that ignores the keyboard', async () => {
      fixtureEl.insertAdjacentHTML('beforeend', MODAL)
      const modal = new Modal(fixtureEl.querySelector('#m1'), { keyboard: false })
      modals.push(modal)
      const shown = new Promise(resolve => {
        modal._element.addEventListener('shown.coreui.modal', resolve, { once: true })
      })
      modal.show()
      await shown
      toaster = new Toaster()
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      closeButton().focus()

      await userEvent.keyboard('{Escape}')
      await userEvent.keyboard('{Escape}')

      expect(modal._element.open).toBeTrue()
    })

    it('should give the focus back when the focused toast is limited', async () => {
      const modal = await openModal()
      toaster = new Toaster(null, { limit: 1 })
      toaster.add({ description: 'First', timeout: 0, instant: true })
      const field = modal._element.querySelector('#field')
      field.focus()
      closeButton().focus()

      toaster.add({ description: 'Second', timeout: 0, instant: true })

      expect(document.activeElement).toBe(field)
      await new Promise(resolve => {
        setTimeout(resolve)
      })
    })

    it('should keep the focus on an action that survives an update', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({
        description: 'Uploading', timeout: 0, instant: true, action: { label: 'Cancel' }
      })
      fixtureEl.querySelector('.toast-action').focus()

      toaster.update(id, { description: 'Uploading 50%' })

      expect(document.activeElement).toBe(fixtureEl.querySelector('.toast-action'))
    })

    it('should keep the focus in a toast whose action is replaced by an update', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({
        description: 'Archived', timeout: 0, instant: true, action: { label: 'Undo' }
      })
      fixtureEl.querySelector('.toast-action').focus()

      toaster.update(id, { description: 'Restored', action: null })

      expect(document.activeElement).toBe(fixtureEl.querySelector('.btn-close'))
    })

    it('should take the focus off an action before an update removes it', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({
        description: 'Archived', timeout: 0, instant: true, action: { label: 'Undo' }
      })
      fixtureEl.querySelector('.toast-action').focus()
      const toastEl = fixtureEl.querySelector('.toast')
      const replaceChildren = toastEl.replaceChildren.bind(toastEl)
      let active
      vi.spyOn(toastEl, 'replaceChildren').mockImplementation((...children) => {
        active = document.activeElement
        replaceChildren(...children)
      })

      toaster.update(id, { action: null })

      expect(active).toBe(document.body)
    })

    it('should take the focus off a content element before an update moves it', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const link = document.createElement('a')
      link.href = '#'
      link.textContent = 'View'
      const id = toaster.add({ description: link, dismissible: false, timeout: 0, instant: true })
      link.focus()
      const left = vi.fn()
      fixtureEl.querySelector('.toast').addEventListener('focusout', left)
      const render = vi.spyOn(toaster, '_render')

      toaster.update(id, { theme: 'success' })

      expect(left.mock.invocationCallOrder[0]).toBeLessThan(render.mock.invocationCallOrder[0])
    })

    it('should take the focus off a closing toast when there is nowhere to give it back', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({ description: 'Saved', timeout: 0 })
      fixtureEl.querySelector('.btn-close').focus()

      toaster.close(id)

      expect(fixtureEl.querySelector('.toast')).not.toBeNull()
      expect(document.activeElement).toBe(document.body)
    })

    it('should give the focus back to where it came from when an update leaves nothing to focus', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      const id = toaster.add({
        description: 'Archived', dismissible: false, timeout: 0, instant: true, action: { label: 'Undo' }
      })
      const save = modal._element.querySelector('#save')
      save.focus()
      toaster._element.querySelector('.toast-action').focus()

      toaster.update(id, { action: null })

      expect(document.activeElement).toBe(save)
    })

    it('should give the focus back to where it came from after an update replaced the focused action', async () => {
      const modal = await openModal()
      toaster = new Toaster()
      const id = toaster.add({
        description: 'Archived', timeout: 0, instant: true, action: { label: 'Undo' }
      })
      const save = modal._element.querySelector('#save')
      save.focus()
      toaster._element.querySelector('.toast-action').focus()
      toaster.update(id, { action: null })

      toaster.close(id)

      expect(document.activeElement).toBe(save)
    })

    it('should keep the focus on the close button of a toast updated in place', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const id = toaster.add({
        description: 'Loading', timeout: 0, instant: true, action: { label: 'Cancel' }
      })
      fixtureEl.querySelector('.btn-close').focus()

      toaster.update(id, { description: 'Done' })

      expect(document.activeElement).toBe(fixtureEl.querySelector('.btn-close'))
    })

    it('should keep the focus in a toast whose content element is kept by an update', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      const link = document.createElement('a')
      link.href = '#'
      link.textContent = 'View'
      const id = toaster.add({ description: link, timeout: 0, instant: true })
      link.focus()

      toaster.update(id, { theme: 'success' })

      expect(document.activeElement).toBe(fixtureEl.querySelector('.btn-close'))
    })

    it('should take the page direction and theme inside a modal', async () => {
      document.documentElement.dir = 'ltr'
      toaster = new Toaster()
      await openModal(MODAL.replace('id="m1"', 'id="m1" dir="rtl" data-coreui-theme="dark"'))

      expect(toaster._element.getAttribute('dir')).toBe('ltr')
      expect(toaster._element.getAttribute('data-coreui-theme')).toBe(document.documentElement.getAttribute('data-coreui-theme') ?? 'light')
      document.documentElement.removeAttribute('dir')
    })

    it('should mark the container while it moves', async () => {
      toaster = new Toaster()
      await openModal()

      expect(toaster._element.hasAttribute('data-coreui-moving')).toBeTrue()
      await frame()
      await frame()
      expect(toaster._element.hasAttribute('data-coreui-moving')).toBeFalse()
    })
  })

  describe('dispose', () => {
    it('should remove every toast and the container it created', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      toaster.add({ description: 'one', instant: true })
      toaster.add({ description: 'two', instant: true })

      toaster.dispose()

      expect(fixtureEl.querySelector('.toast-container')).toBeNull()
      expect(fixtureEl.querySelector('.toast')).toBeNull()
      toaster = null
    })

    it('should leave a user-provided container in place', () => {
      fixtureEl.innerHTML = '<div class="toast-container"></div>'
      const containerEl = fixtureEl.querySelector('.toast-container')
      toaster = new Toaster(containerEl)
      toaster.add({ description: 'one', instant: true })

      toaster.dispose()

      expect(fixtureEl.querySelector('.toast-container')).toEqual(containerEl)
      expect(containerEl.querySelector('.toast')).toBeNull()
      toaster = null
    })

    it('should dispose with the focus inside a toast', () => {
      toaster = new Toaster(null, { container: fixtureEl })
      toaster.add({ description: 'Saved', timeout: 0, instant: true })
      fixtureEl.querySelector('.btn-close').focus()
      const errors = []
      const onError = event => {
        errors.push(event.error)
        event.preventDefault()
      }

      window.addEventListener('error', onError)
      toaster.dispose()
      window.removeEventListener('error', onError)
      toaster = null

      expect(errors).toEqual([])
    })
  })

  describe('jQueryInterface', () => {
    it('should register the plugin', () => {
      expect(Toaster.jQueryInterface).toEqual(jasmine.any(Function))
    })

    it('should close every toast when the method takes no arguments', () => {
      fixtureEl.innerHTML = '<div class="toast-container"></div>'
      const containerEl = fixtureEl.querySelector('.toast-container')
      const toaster = new Toaster(containerEl)

      toaster.add({ content: 'one' })
      toaster.add({ content: 'two' })

      jQueryMock.fn.toaster = Toaster.jQueryInterface
      jQueryMock.elements = [containerEl]
      jQueryMock.fn.toaster.call(jQueryMock, 'close')

      expect(toaster.getToasts().every(toast => !toast.element.classList.contains('show'))).toBeTrue()
      toaster.dispose()
    })

    it('should pass the arguments to the method', () => {
      fixtureEl.innerHTML = '<div class="toast-container"></div>'
      const containerEl = fixtureEl.querySelector('.toast-container')
      const toaster = new Toaster(containerEl)
      const spy = spyOn(toaster, 'close')

      jQueryMock.fn.toaster = Toaster.jQueryInterface
      jQueryMock.elements = [containerEl]
      jQueryMock.fn.toaster.call(jQueryMock, 'close', 'toast-1')

      expect(spy).toHaveBeenCalledWith('toast-1')
      toaster.dispose()
    })
  })
})
