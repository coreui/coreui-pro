import { resolveDialogElement, unwrapLegacyShell } from '../../../src/util/legacy-markup.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('Legacy markup utilities', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  beforeEach(() => {
    spyOn(console, 'warn')
  })

  afterEach(() => {
    clearFixture()
  })

  describe('resolveDialogElement', () => {
    it('should return a <dialog> untouched', () => {
      fixtureEl.innerHTML = '<dialog class="modal"></dialog>'
      const dialog = fixtureEl.querySelector('dialog')

      expect(resolveDialogElement(dialog, 'modal')).toBe(dialog)
      expect(console.warn).not.toHaveBeenCalled()
    })

    it('should return an element that is not the component untouched', () => {
      fixtureEl.innerHTML = '<div class="card"></div>'
      const element = fixtureEl.querySelector('div')

      expect(resolveDialogElement(element, 'modal')).toBe(element)
    })

    it('should rebuild a legacy offcanvas inside a display: contents shell', () => {
      fixtureEl.innerHTML = '<div class="offcanvas offcanvas-end show" id="legacy" style="visibility: visible" tabindex="-1"><p>Body</p></div>'
      const element = fixtureEl.querySelector('#legacy')

      const dialog = resolveDialogElement(element, 'offcanvas')

      expect(dialog.tagName).toBe('DIALOG')
      expect(dialog.parentElement).toBe(element)
      expect(element.getAttribute('data-coreui-legacy-shell')).toBe('offcanvas')
      expect(element.style.display).toBe('contents')
      expect(dialog.id).toBe('legacy')
      expect(dialog.classList.contains('offcanvas-end')).toBeTrue()
      expect(dialog.classList.contains('show')).toBeFalse()
      expect(dialog.hasAttribute('style')).toBeFalse()
      expect(dialog.hasAttribute('tabindex')).toBeFalse()
      expect(dialog.querySelector('p')).not.toBeNull()
      expect(console.warn).toHaveBeenCalledTimes(1)
    })

    it('should return the <dialog> of a shell migrated before', () => {
      fixtureEl.innerHTML = '<div class="offcanvas"></div>'
      const element = fixtureEl.querySelector('div')
      const dialog = resolveDialogElement(element, 'offcanvas')

      expect(resolveDialogElement(element, 'offcanvas')).toBe(dialog)
      expect(console.warn).toHaveBeenCalledTimes(1)
    })

    it('should replace a legacy sidebar with a <dialog> that keeps its inline style', () => {
      fixtureEl.innerHTML = '<div class="sidebar sidebar-dark show" id="legacySidebar" style="--cui-sidebar-width: 13rem" data-coreui-foo="bar"><ul class="sidebar-nav"></ul></div>'
      const element = fixtureEl.querySelector('#legacySidebar')

      const dialog = resolveDialogElement(element, 'sidebar')

      expect(dialog.tagName).toBe('DIALOG')
      expect(element.isConnected).toBeFalse()
      expect(dialog.parentElement).toBe(fixtureEl)
      expect(dialog.hasAttribute('data-coreui-legacy-shell')).toBeFalse()
      expect(dialog.id).toBe('legacySidebar')
      expect(dialog.classList.contains('sidebar-dark')).toBeTrue()
      expect(dialog.classList.contains('show')).toBeFalse()
      expect(dialog.style.getPropertyValue('--cui-sidebar-width').trim()).toBe('13rem')
      expect(dialog.getAttribute('data-coreui-foo')).toBe('bar')
      expect(dialog.querySelector('.sidebar-nav')).not.toBeNull()
      expect(console.warn).toHaveBeenCalledTimes(1)
    })
  })

  describe('focus', () => {
    it('should keep the focus on an element moved into the <dialog>', () => {
      fixtureEl.innerHTML = '<style>dialog.sidebar { display: block; }</style><div class="sidebar"><a class="nav-link" href="#">Link</a></div>'
      const link = fixtureEl.querySelector('a')
      link.focus()

      resolveDialogElement(fixtureEl.querySelector('.sidebar'), 'sidebar')

      expect(document.activeElement).toBe(link)
    })
  })

  describe('replaced sidebar', () => {
    it('should resolve the old element to the <dialog> without a second migration', () => {
      fixtureEl.innerHTML = '<div class="sidebar"></div>'
      const element = fixtureEl.querySelector('div')
      const dialog = resolveDialogElement(element, 'sidebar')

      expect(resolveDialogElement(element, 'sidebar')).toBe(dialog)
      expect(unwrapLegacyShell(element, 'sidebar')).toBe(dialog)
      expect(console.warn).toHaveBeenCalledTimes(1)
    })
  })

  describe('unwrapLegacyShell', () => {
    it('should return the <dialog> inside a shell of the same component', () => {
      fixtureEl.innerHTML = '<div class="modal"><div class="modal-dialog"><div class="modal-content">Body</div></div></div>'
      const element = fixtureEl.querySelector('.modal')
      const dialog = resolveDialogElement(element, 'modal')

      expect(unwrapLegacyShell(element, 'modal')).toBe(dialog)
    })

    it('should return the element when it is not a shell of that component', () => {
      fixtureEl.innerHTML = '<div class="offcanvas"></div>'
      const element = fixtureEl.querySelector('div')
      resolveDialogElement(element, 'offcanvas')

      expect(unwrapLegacyShell(element, 'modal')).toBe(element)
    })

    it('should not migrate legacy markup', () => {
      fixtureEl.innerHTML = '<div class="modal"></div>'
      const element = fixtureEl.querySelector('div')

      expect(unwrapLegacyShell(element, 'modal')).toBe(element)
      expect(element.querySelector('dialog')).toBeNull()
      expect(console.warn).not.toHaveBeenCalled()
    })
  })
})
