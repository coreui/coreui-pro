import Dropdown from '../../../src/dropdown.js'
import EventHandler from '../../../src/dom/event-handler.js'
import { noop } from '../../../src/util/index.js'
import Popup, { resolvePopupContainer } from '../../../src/util/popup.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('Popup', () => {
  let fixtureEl
  const popups = []

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    for (const popup of popups) {
      popup.dispose()
    }

    popups.length = 0
    clearFixture()
  })

  const buildPopup = (config = {}) => {
    fixtureEl.innerHTML = [
      '<div id="anchor"><button id="inside">toggle</button></div>',
      '<div id="content"><button id="option">option</button></div>',
      '<button id="outside">outside</button>'
    ].join('')

    const popup = new Popup({
      anchor: fixtureEl.querySelector('#anchor'),
      content: fixtureEl.querySelector('#content'),
      focusTrap: false,
      ...config
    })

    popups.push(popup)
    return popup
  }

  describe('show', () => {
    it('should set isShown, fire onShow at once and onShown after the transition', async () => {
      const calls = []
      let resolveShown
      const shown = new Promise(resolve => {
        resolveShown = resolve
      })
      const popup = buildPopup({
        onShow: () => calls.push('show'),
        onShown() {
          calls.push('shown')
          resolveShown()
        }
      })

      popup.show()

      expect(popup.isShown).toBeTrue()
      expect(calls).toEqual(['show'])

      await shown
      expect(calls).toEqual(['show', 'shown'])
    })

    it('should not scroll the page when the panel mounts away from the anchor', () => {
      const popup = buildPopup({ container: document.body, mobileBreakpoint: 0 })
      const spacer = document.createElement('div')
      spacer.style.height = '300vh'
      document.body.append(spacer)
      window.scrollTo(0, 0)

      popup.show()

      const { scrollY } = window
      spacer.remove()

      expect(document.activeElement).toBe(document.querySelector('#option'))
      expect(scrollY).toBe(0)
    })

    it('should skip onShown when the popup is hidden before the transition ends', async () => {
      const calls = []
      let resolveHidden
      const hidden = new Promise(resolve => {
        resolveHidden = resolve
      })
      const popup = buildPopup({
        onShown: () => calls.push('shown'),
        onHidden() {
          calls.push('hidden')
          resolveHidden()
        }
      })

      popup.show()
      popup.hide()
      await hidden
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(calls).toEqual(['hidden'])
    })

    it('should stay hidden when onBeforeShow returns false', () => {
      const onShow = jasmine.createSpy('onShow')
      const popup = buildPopup({ onBeforeShow: () => false, onShow })

      popup.show()

      expect(popup.isShown).toBeFalse()
      expect(onShow).not.toHaveBeenCalled()
    })

    it('should not fire callbacks when already shown', () => {
      const spy = jasmine.createSpy('onShow')
      const popup = buildPopup({ onShow: spy })

      popup.show()
      popup.show()

      expect(spy).toHaveBeenCalledTimes(1)
    })

    it('should teleport content into the container', () => {
      const container = document.createElement('div')
      document.body.append(container)
      const popup = buildPopup({ container })

      popup.show()

      expect(container.querySelector('#content')).not.toBeNull()
      popup.dispose()
      container.remove()
    })
  })

  describe('hide', () => {
    it('should stay shown when onBeforeHide returns false', () => {
      const onHide = jasmine.createSpy('onHide')
      const popup = buildPopup({ onBeforeHide: () => false, onHide })

      popup.show()
      popup.hide()

      expect(popup.isShown).toBeTrue()
      expect(onHide).not.toHaveBeenCalled()
    })

    it('should clear isShown, fire onHide at once and onHidden once the panel is gone', async () => {
      const calls = []
      let resolveHidden
      const hidden = new Promise(resolve => {
        resolveHidden = resolve
      })
      const popup = buildPopup({
        onHide: () => calls.push('hide'),
        onHidden() {
          calls.push(`hidden, connected: ${popup._content.isConnected}`)
          resolveHidden()
        }
      })

      popup.show()
      popup.hide()

      expect(popup.isShown).toBeFalse()
      expect(calls).toEqual(['hide'])

      await hidden
      expect(calls).toEqual(['hide', 'hidden, connected: false'])
    })

    it('should let a hide from the focus change of show win over it', async () => {
      const calls = []
      let resolveHidden
      const hidden = new Promise(resolve => {
        resolveHidden = resolve
      })
      const popup = buildPopup({
        onShown: () => calls.push('shown'),
        onHidden() {
          calls.push('hidden')
          resolveHidden()
        }
      })
      const content = fixtureEl.querySelector('#content')
      const inside = fixtureEl.querySelector('#inside')
      inside.focus()
      inside.addEventListener('blur', () => popup.hide(), { once: true })

      popup.show()
      await hidden
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(calls).toEqual(['hidden'])
      expect(content.isConnected).toBeFalse()
    })

    it('should still fire onHidden when disposed during the exit transition', async () => {
      const onHidden = jasmine.createSpy('onHidden')
      const popup = buildPopup({ onHidden })

      popup.show()
      popup.hide()
      popup.dispose()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(onHidden).toHaveBeenCalledTimes(1)
    })

    it('should stop waiting for the exit transition when disposed', () => {
      const popup = buildPopup()
      const content = fixtureEl.querySelector('#content')

      popup.show()
      popup.hide()
      const removed = spyOn(content, 'removeEventListener').and.callThrough()
      popup.dispose()

      expect(removed).toHaveBeenCalledWith('transitionend', jasmine.any(Function))
    })

    it('should skip onHidden when the popup reopens during the exit transition', async () => {
      const calls = []
      const popup = buildPopup({
        onShown: () => calls.push('shown'),
        onHidden: () => calls.push('hidden')
      })

      const content = fixtureEl.querySelector('#content')

      popup.show()
      popup.hide()
      popup.show()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(calls).toEqual(['shown'])
      expect(content.isConnected).toBeTrue()
    })

    it('should fire onHide and onHidden at once when disposed while shown', async () => {
      const calls = []
      const popup = buildPopup({
        onHide: () => calls.push('hide'),
        onHidden: () => calls.push('hidden')
      })

      popup.show()
      popup.dispose()

      expect(calls).toEqual(['hide', 'hidden'])

      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })
      expect(calls).toEqual(['hide', 'hidden'])
    })

    it('should be a no-op when not shown', () => {
      const spy = jasmine.createSpy('onHide')
      const popup = buildPopup({ onHide: spy })

      popup.hide()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should restore focus to the element of the anchor that had it before opening', () => {
      const popup = buildPopup()
      const inside = fixtureEl.querySelector('#inside')

      inside.focus()
      popup.show()
      fixtureEl.querySelector('#option').focus()
      popup.hide()

      expect(document.activeElement).toEqual(inside)
    })

    it('should restore focus to the element of the anchor that had it before opening inside a shadow root', () => {
      fixtureEl.innerHTML = '<div></div>'
      const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      root.innerHTML = [
        '<div id="anchor"><button id="first">first</button><button id="inside">toggle</button></div>',
        '<div id="content"><button id="option">option</button></div>'
      ].join('')
      const popup = new Popup({ anchor: root.querySelector('#anchor'), content: root.querySelector('#content'), focusTrap: false })
      popups.push(popup)
      const inside = root.querySelector('#inside')

      inside.focus()
      popup.show()
      root.querySelector('#option').focus()
      popup.hide()

      expect(root.activeElement).toEqual(inside)
    })

    it('should hand the focus to the anchor, not to an element outside it that had the focus before opening', () => {
      const popup = buildPopup()

      fixtureEl.querySelector('#outside').focus()
      popup.show()
      fixtureEl.querySelector('#option').focus()
      popup.hide()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#inside'))
    })

    it('should hand the focus back from the body', () => {
      const popup = buildPopup()

      fixtureEl.querySelector('#inside').focus()
      popup.show()
      document.activeElement.blur()
      popup.hide()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#inside'))
    })

    it('should leave the focus on another element of the anchor', () => {
      fixtureEl.innerHTML = [
        '<div id="anchor"><input id="field"><button id="toggle">toggle</button></div>',
        '<div id="content"><button id="option">option</button></div>'
      ].join('')
      const popup = new Popup({ anchor: fixtureEl.querySelector('#anchor'), content: fixtureEl.querySelector('#content'), focusTrap: false })
      popups.push(popup)

      fixtureEl.querySelector('#field').focus()
      popup.show()
      fixtureEl.querySelector('#toggle').focus()
      popup.hide()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#toggle'))
    })

    it('should skip a remembered element that is disabled and take the next one of the anchor', () => {
      fixtureEl.innerHTML = [
        '<div id="anchor"><input id="field"><button id="toggle">toggle</button></div>',
        '<div id="content"><button id="option">option</button></div>'
      ].join('')
      const popup = new Popup({ anchor: fixtureEl.querySelector('#anchor'), content: fixtureEl.querySelector('#content'), focusTrap: false })
      popups.push(popup)

      fixtureEl.querySelector('#field').focus()
      popup.show()
      fixtureEl.querySelector('#option').focus()
      fixtureEl.querySelector('#field').disabled = true
      popup.hide()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#toggle'))
    })

    it('should not move the focus when dispose() closes the panel', () => {
      const popup = buildPopup()

      fixtureEl.querySelector('#inside').focus()
      popup.show()
      fixtureEl.querySelector('#option').focus()
      popup.dispose()
      popups.splice(popups.indexOf(popup), 1)

      expect(document.activeElement).not.toEqual(fixtureEl.querySelector('#inside'))
    })

    it('should fall back to the anchor when the element it remembered is gone', () => {
      const popup = buildPopup()
      const anchor = fixtureEl.querySelector('#anchor')

      fixtureEl.querySelector('#inside').focus()
      popup.show()
      fixtureEl.querySelector('#option').focus()
      // The field rebuilds its markup as the value lands, taking the remembered
      // node with it.
      anchor.innerHTML = '<button id="rebuilt">toggle</button>'
      popup.hide()

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#rebuilt'))
    })

    it('should leave focus alone when it already moved outside the panel', () => {
      const popup = buildPopup()
      const outside = fixtureEl.querySelector('#outside')

      fixtureEl.querySelector('#inside').focus()
      popup.show()
      outside.focus()
      popup.hide()

      expect(document.activeElement).toEqual(outside)
    })

    it('should not restore focus when returnFocus is false', () => {
      const popup = buildPopup({ returnFocus: false })
      const outside = fixtureEl.querySelector('#outside')
      const option = fixtureEl.querySelector('#option')

      outside.focus()
      popup.show()
      option.focus()
      popup.hide()

      expect(document.activeElement).toEqual(option)
    })
  })

  // The panel is in the DOM only while a choice is being made, and where it
  // goes is decided on every open — these assert the contract that decision
  // follows, because it is what keeps a picker usable inside a modal and
  // unclipped inside a scroll container.
  // The native `<input type="date">` contract: the field's own arrows edit the
  // value, so the panel answers the platform's dropdown keys instead, and
  // opening moves focus into it — otherwise the calendar is unreachable
  // without a mouse.
  describe('opening from the field', () => {
    const buildField = (config = {}) => {
      fixtureEl.innerHTML = [
        '<div id="anchor"><button id="inside">field</button></div>',
        '<div id="content"><button id="first">first</button><button id="entry" tabindex="0">entry</button></div>'
      ].join('')

      const popup = new Popup({
        anchor: fixtureEl.querySelector('#anchor'),
        content: fixtureEl.querySelector('#content'),
        focusTrap: false,
        mobileBreakpoint: 0,
        returnFocus: false,
        ...config
      })

      popups.push(popup)
      return popup
    }

    const press = (key, options = {}) => {
      const event = new KeyboardEvent('keydown', {
        bubbles: true, cancelable: true, key, ...options
      })
      fixtureEl.querySelector('#anchor').dispatchEvent(event)
      return event
    }

    it('should open on Alt+ArrowDown and move focus into the panel', () => {
      const popup = buildField()

      const event = press('ArrowDown', { altKey: true })

      expect(event.defaultPrevented).toBeTrue()
      expect(popup.isShown).toBeTrue()
      expect(document.activeElement.id).toEqual('entry')
    })

    it('should start from the selected value, not from the first tab stop', () => {
      // A panel can hold several stops — one per grid, plus its own controls —
      // so the entry is picked by the ARIA markers rather than by position.
      fixtureEl.innerHTML = [
        '<div id="anchor"><button id="inside">field</button></div>',
        '<div id="content">',
        '  <button id="d1" tabindex="0">1</button>',
        '  <button id="d10" tabindex="0" aria-selected="true">10</button>',
        '  <button id="d31" tabindex="0">31</button>',
        '</div>'
      ].join('')

      const popup = new Popup({
        anchor: fixtureEl.querySelector('#anchor'),
        content: fixtureEl.querySelector('#content'),
        focusTrap: false,
        mobileBreakpoint: 0,
        returnFocus: false
      })

      popups.push(popup)
      popup.show()

      expect(document.activeElement.id).toEqual('d10')
    })

    it('should start a range from its end, and from today while no end is visible', () => {
      fixtureEl.innerHTML = [
        '<div id="anchor"><button id="inside">field</button></div>',
        '<div id="content"><table aria-multiselectable="true" role="grid"><tbody><tr>',
        '  <td id="d1" class="calendar-cell range" tabindex="0" aria-selected="true">1</td>',
        '  <td id="today" class="calendar-cell range" tabindex="-1" aria-selected="true" aria-current="date">15</td>',
        '  <td id="end" class="calendar-cell range selected" tabindex="-1" aria-selected="true">20</td>',
        '</tr></tbody></table></div>'
      ].join('')

      const popup = new Popup({
        anchor: fixtureEl.querySelector('#anchor'),
        content: fixtureEl.querySelector('#content'),
        focusTrap: false,
        mobileBreakpoint: 0,
        returnFocus: false
      })

      popups.push(popup)
      popup.show()

      expect(document.activeElement.id).toEqual('end')

      popup.hide()
      fixtureEl.querySelector('#end').remove()
      popup.show()

      expect(document.activeElement.id).toEqual('today')
    })

    it('should fall back to today, and then to the stop the grid parked', () => {
      fixtureEl.innerHTML = [
        '<div id="anchor"><button id="inside">field</button></div>',
        '<div id="content">',
        '  <button id="d1" tabindex="0">1</button>',
        '  <button id="today" tabindex="0" aria-current="date">15</button>',
        '  <button id="d31" tabindex="0">31</button>',
        '</div>'
      ].join('')

      const popup = new Popup({
        anchor: fixtureEl.querySelector('#anchor'),
        content: fixtureEl.querySelector('#content'),
        focusTrap: false,
        mobileBreakpoint: 0,
        returnFocus: false
      })

      popups.push(popup)
      popup.show()

      expect(document.activeElement.id).toEqual('today')

      popup.hide()

      // Today gone from the stops — a max date pushed it out of reach — and
      // the entry is then the stop the grid itself is holding.
      fixtureEl.querySelector('#today').removeAttribute('aria-current')
      fixtureEl.querySelector('#today').tabIndex = -1

      popup.show()

      expect(document.activeElement.id).toEqual('d1')
    })

    it('should move focus into the panel however it was opened', () => {
      // Opening with the mouse — the indicator button — has to land in the
      // panel too, or the user arrives at its first navigation button instead
      // of at a date.
      const popup = buildField()

      popup.show()

      expect(document.activeElement.id).toEqual('entry')
    })

    it('should open on F4', () => {
      const popup = buildField()

      press('F4')

      expect(popup.isShown).toBeTrue()
    })

    it('should leave F4 with a modifier to the browser', () => {
      for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
        const popup = buildField()

        press('F4', init)

        expect(popup.isShown).withContext(JSON.stringify(init)).toBeFalse()

        popup.dispose()
      }
    })

    it('should leave the opening key to the page when onBeforeShow declines', () => {
      const popup = buildField({ onBeforeShow: () => false })

      const event = press('F4')

      expect(event.defaultPrevented).toBeFalse()
      expect(popup.isShown).toBeFalse()
    })

    it('should take the opening key when the panel opens', () => {
      buildField()

      expect(press('F4').defaultPrevented).toBeTrue()
    })

    it('should leave a bare ArrowDown to the field, which spends it on the value', () => {
      const popup = buildField()

      const event = press('ArrowDown')

      expect(event.defaultPrevented).toBeFalse()
      expect(popup.isShown).toBeFalse()
    })

    it('should not reopen or steal focus while it is already open', () => {
      const popup = buildField()

      press('ArrowDown', { altKey: true })
      fixtureEl.querySelector('#inside').focus()

      press('ArrowDown', { altKey: true })

      expect(popup.isShown).toBeTrue()
      expect(document.activeElement.id).toEqual('inside')
    })
  })

  describe('mounting', () => {
    const buildIn = (markup, config = {}) => {
      fixtureEl.innerHTML = markup

      const popup = new Popup({
        anchor: fixtureEl.querySelector('#anchor'),
        content: fixtureEl.querySelector('#content'),
        focusTrap: false,
        mobileBreakpoint: 0,
        returnFocus: false,
        ...config
      })

      popups.push(popup)
      return popup
    }

    const PLAIN = [
      '<div id="anchor"><button id="inside">toggle</button></div>',
      '<div id="content">panel</div>'
    ].join('')

    it('should keep the panel out of the DOM until it is shown', () => {
      const popup = buildIn(PLAIN)
      const content = fixtureEl.querySelector('#content')
      content.remove()

      expect(content.isConnected).toBeFalse()

      popup.show()

      expect(content.isConnected).toBeTrue()
    })

    it('should mount next to the field, not inside it, when nothing clips', () => {
      const popup = buildIn(PLAIN)
      const anchor = fixtureEl.querySelector('#anchor')
      const content = fixtureEl.querySelector('#content')

      popup.show()

      expect(anchor.contains(content)).toBeFalse()
      expect(anchor.nextElementSibling).toEqual(content)
    })

    it('should escape to the body when an ancestor clips the panel', () => {
      const popup = buildIn([
        '<div style="overflow: hidden; position: relative;">',
        '  <div id="anchor"><button id="inside">toggle</button></div>',
        '</div>',
        '<div id="content">panel</div>'
      ].join(''))

      popup.show()

      expect(fixtureEl.querySelector('#content')).toBeNull()
      expect(document.body.lastElementChild.id).toEqual('content')
    })

    it('should stay inside an open dialog rather than escape to the body', () => {
      const popup = buildIn([
        '<dialog id="host">',
        '  <div style="overflow: hidden; position: relative;">',
        '    <div id="anchor"><button id="inside">toggle</button></div>',
        '  </div>',
        '</dialog>',
        '<div id="content">panel</div>'
      ].join(''))

      const dialog = fixtureEl.querySelector('#host')
      dialog.show()

      popup.show()

      // Outside the dialog's subtree the panel would be painted but inert.
      expect(dialog.contains(fixtureEl.querySelector('#content'))).toBeTrue()

      dialog.close()
    })

    it('should honour an explicit container over the automatic choice', () => {
      fixtureEl.innerHTML = [
        '<div id="target"></div>',
        '<div id="anchor"><button id="inside">toggle</button></div>',
        '<div id="content">panel</div>'
      ].join('')

      const popup = new Popup({
        anchor: fixtureEl.querySelector('#anchor'),
        container: fixtureEl.querySelector('#target'),
        content: fixtureEl.querySelector('#content'),
        focusTrap: false,
        mobileBreakpoint: 0,
        returnFocus: false
      })

      popups.push(popup)
      popup.show()

      expect(fixtureEl.querySelector('#target').firstElementChild.id).toEqual('content')
    })

    it('should move the panel into a modal dialog when the explicit container is outside it', () => {
      const popup = buildIn([
        '<dialog id="host">',
        '  <div><div id="anchor"><button id="inside">toggle</button></div></div>',
        '</dialog>',
        '<div id="content">panel</div>'
      ].join(''), { container: document.body })

      const dialog = fixtureEl.querySelector('#host')
      dialog.showModal()

      popup.show()

      expect(fixtureEl.querySelector('#content').parentElement).toEqual(dialog)

      dialog.close()
    })

    it('should return focus before it detaches the panel', () => {
      const popup = buildIn(PLAIN, { returnFocus: true })
      const trigger = fixtureEl.querySelector('#inside')

      trigger.focus()
      popup.show()

      const content = fixtureEl.querySelector('#content')
      content.tabIndex = -1
      content.focus()

      popup.hide()

      // Detaching with the focus still inside would drop it on <body>.
      expect(document.activeElement).toEqual(trigger)
    })
  })

  // The panel is the dialog: Tab belongs to it, and the field it was opened
  // from sits outside and stays out of the cycle.
  describe('the trapped panel', () => {
    it('should announce itself as a modal dialog', () => {
      const popup = buildPopup({ focusTrap: true })

      popup.show()

      const content = fixtureEl.querySelector('#content')
      expect(content.getAttribute('role')).toEqual('dialog')
      expect(content.getAttribute('aria-modal')).toEqual('true')
    })

    it('should leave an untrapped panel without a dialog role', () => {
      const popup = buildPopup()

      popup.show()

      expect(fixtureEl.querySelector('#content').getAttribute('role')).toBeNull()
    })

    it('should wrap Tab from the last element of the panel back into it', () => {
      const popup = buildPopup({ focusTrap: true })

      popup.show()
      fixtureEl.querySelector('#option').focus()
      fixtureEl.querySelector('#content').nextElementSibling.focus()

      expect(document.activeElement).toBe(fixtureEl.querySelector('#option'))
    })

    it('should leave a focus that code moves out of the panel where it went', () => {
      const popup = buildPopup({ focusTrap: true })

      popup.show()
      fixtureEl.querySelector('#outside').focus()

      expect(document.activeElement).toBe(fixtureEl.querySelector('#outside'))
    })
  })

  describe('a closing panel', () => {
    it('should be inert until it opens again', () => {
      const popup = buildPopup({ focusTrap: true })
      const content = fixtureEl.querySelector('#content')

      popup.show()
      popup.hide()

      expect(content.inert).toBeTrue()

      popup.show()

      expect(content.inert).toBeFalse()
    })
  })

  describe('dismissal', () => {
    const pointerdown = element => {
      element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    }

    const release = element => {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    }

    const press = element => {
      pointerdown(element)
      release(element)
    }

    it('should hide on an outside click', () => {
      const popup = buildPopup()
      popup.show()

      press(fixtureEl.querySelector('#outside'))

      expect(popup.isShown).toBeFalse()
    })

    it('should not hide on an outside pointerdown', () => {
      const popup = buildPopup()
      popup.show()

      pointerdown(fixtureEl.querySelector('#outside'))

      expect(popup.isShown).toBeTrue()
    })

    it('should hide on an outside click that no press of its own produced (keyboard, assistive technology, code)', () => {
      const popup = buildPopup()
      const outside = fixtureEl.querySelector('#outside')

      for (const before of [
        () => {},
        () => outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 2 })),
        () => outside.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, composed: true }))
      ]) {
        popup.show()
        before()
        outside.click()

        expect(popup.isShown).toBeFalse()
      }
    })

    it('should stay open when the page stops the outside click before it reaches the window', () => {
      const popup = buildPopup()
      const outside = fixtureEl.querySelector('#outside')
      outside.addEventListener('click', event => event.stopPropagation())
      popup.show()

      press(outside)

      expect(popup.isShown).toBeTrue()
    })

    it('should make the page clickable for touch while it is shown, with a listener of its own', () => {
      const defaultValueOnTouchStart = document.documentElement.ontouchstart
      document.documentElement.ontouchstart = noop
      const popup = buildPopup()
      const child = document.body.firstElementChild
      EventHandler.on(child, 'mouseover', noop)
      const add = spyOn(child, 'addEventListener').and.callThrough()
      const remove = spyOn(child, 'removeEventListener').and.callThrough()

      try {
        popup.show()
        const [, listener] = add.calls.allArgs().find(([type]) => type === 'mouseover')
        expect(listener).not.toBe(noop)

        popup.hide()
        expect(remove.calls.allArgs().filter(([type]) => type === 'mouseover').map(args => args[1])).toEqual([listener])
      } finally {
        EventHandler.off(child, 'mouseover', noop)
        document.documentElement.ontouchstart = defaultValueOnTouchStart
      }
    })

    it('should still hide on an outside click while a modifier key repeats', () => {
      const popup = buildPopup()
      const outside = fixtureEl.querySelector('#outside')
      popup.show()

      pointerdown(outside)
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', repeat: true, bubbles: true }))
      release(outside)

      expect(popup.isShown).toBeFalse()
    })

    it('should not hand the focus back on an outside click', () => {
      const popup = buildPopup()
      const inside = fixtureEl.querySelector('#inside')

      inside.focus()
      popup.show()
      fixtureEl.querySelector('#option').focus()
      const focusSpy = spyOn(inside, 'focus')
      press(fixtureEl.querySelector('#outside'))

      expect(popup.isShown).toBeFalse()
      expect(focusSpy).not.toHaveBeenCalled()
    })

    it('should stay open after a press inside that is released outside', () => {
      const popup = buildPopup()
      popup.show()

      pointerdown(fixtureEl.querySelector('#option'))
      release(fixtureEl)

      expect(popup.isShown).toBeTrue()

      press(fixtureEl.querySelector('#outside'))

      expect(popup.isShown).toBeFalse()
    })

    it('should ignore the click that opened the panel', () => {
      const popup = buildPopup()
      const outside = fixtureEl.querySelector('#outside')
      outside.addEventListener('click', () => popup.show())

      press(outside)

      expect(popup.isShown).toBeTrue()
    })

    it('should not close on an outside click that onBeforeHide refuses', () => {
      const popup = buildPopup({ onBeforeHide: () => false })
      popup.show()

      press(fixtureEl.querySelector('#outside'))

      expect(popup.isShown).toBeTrue()
    })

    it('should leave an Escape another panel already handled', () => {
      const popup = buildPopup()
      popup.show()

      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      event.preventDefault()
      document.dispatchEvent(event)

      expect(popup.isShown).toBeTrue()
    })

    it('should not hide on a press inside the anchor or content', () => {
      const popup = buildPopup()
      popup.show()

      press(fixtureEl.querySelector('#inside'))
      press(fixtureEl.querySelector('#option'))

      expect(popup.isShown).toBeTrue()
    })

    it('should stay open when a click re-renders and detaches its target inside the content', () => {
      const popup = buildPopup()
      popup.show()

      const content = fixtureEl.querySelector('#content')
      const button = document.createElement('button')
      button.addEventListener('click', () => button.remove())
      content.append(button)

      button.click()

      expect(popup.isShown).toBeTrue()
    })

    it('should consume Escape pressed inside the panel', () => {
      const popup = buildPopup()
      const reachedDocument = jasmine.createSpy('document keydown')
      document.addEventListener('keydown', reachedDocument)
      popup.show()

      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      fixtureEl.querySelector('#option').dispatchEvent(event)
      document.removeEventListener('keydown', reachedDocument)

      expect(popup.isShown).toBeFalse()
      expect(event.defaultPrevented).toBeTrue()
      expect(reachedDocument).not.toHaveBeenCalled()
    })

    it('should hide on Escape from the panel, and from the page when the focus is on no element', () => {
      const popup = buildPopup()
      popup.show()

      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

      expect(popup.isShown).toBeFalse()

      popup.show()
      document.activeElement.blur()
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

      expect(popup.isShown).toBeFalse()
    })

    it('should close an open popup when another one opens, and only the one Escape comes from', () => {
      const popupA = buildPopup()
      const contentB = document.createElement('div')
      const anchorB = document.createElement('div')
      contentB.innerHTML = '<button type="button">B</button>'
      document.body.append(contentB, anchorB)
      const popupB = new Popup({ anchor: anchorB, content: contentB, focusTrap: false })
      popups.push(popupB)

      popupA.show()
      popupB.show()

      expect(popupA.isShown).toBeFalse()
      expect(popupB.isShown).toBeTrue()

      contentB.querySelector('button').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

      expect(popupB.isShown).toBeFalse()
      contentB.remove()
      anchorB.remove()
    })
  })

  describe('layers', () => {
    it('should stay with a dropdown it opens from, and close with it', () => {
      fixtureEl.innerHTML = [
        '<div class="dropdown"><button type="button" id="dd-toggle" data-coreui-toggle="dropdown">D</button>',
        '<div class="dropdown-menu"><div id="anchor"><button id="inside">field</button></div></div></div>'
      ].join('')

      const content = document.createElement('div')
      content.innerHTML = '<button type="button" id="day">1</button>'
      document.body.append(content)
      const dropdown = new Dropdown(fixtureEl.querySelector('#dd-toggle'))
      const popup = new Popup({
        anchor: fixtureEl.querySelector('#anchor'), content, focusTrap: false, mobileBreakpoint: 0
      })
      popups.push(popup)

      dropdown.show()
      popup.show()
      content.querySelector('#day').click()

      expect(dropdown._isShown()).toBeTrue()
      expect(popup.isShown).toBeTrue()

      content.querySelector('#day').focus()
      dropdown.hide()

      expect(popup.isShown).toBeFalse()
      expect(document.activeElement).toEqual(fixtureEl.querySelector('#dd-toggle'))
      content.remove()
    })
  })

  describe('toggle', () => {
    it('should alternate between show and hide', () => {
      const popup = buildPopup()

      popup.toggle()
      expect(popup.isShown).toBeTrue()

      popup.toggle()
      expect(popup.isShown).toBeFalse()
    })
  })

  describe('dispose', () => {
    it('should hide and release references', () => {
      const popup = buildPopup()
      popup.show()

      popup.dispose()

      expect(popup.isShown).toBeFalse()
      expect(popup._anchor).toBeNull()
      expect(popup._content).toBeNull()
    })

    it('should stop opening from the anchor after a show, hide and dispose', () => {
      const popup = buildPopup()
      const anchor = fixtureEl.querySelector('#anchor')

      popup.show()
      popup.hide()
      popup.dispose()

      const showSpy = spyOn(popup, 'show')

      anchor.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'F4' }))

      expect(showSpy).not.toHaveBeenCalled()
      expect(popup.isShown).toBeFalse()
    })
  })

  describe('positioning', () => {
    it('should skip positioning in mobile mode', () => {
      // the karma iframe is narrower than the default breakpoint, so mobile
      // mode is what this environment exercises by default
      const popup = buildPopup({ mobileBreakpoint: 100000 })
      popup.show()

      expect(popup.isMobile).toBeTrue()
      expect(fixtureEl.querySelector('#content').style.position).toEqual('')
    })

    it('should scroll the entry it focused into view in mobile mode inside a shadow root', () => {
      fixtureEl.innerHTML = '<div></div>'
      const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      root.innerHTML = '<div id="anchor"><button id="inside">toggle</button></div><div id="content"><button id="option">option</button></div>'
      const popup = new Popup({
        anchor: root.querySelector('#anchor'),
        content: root.querySelector('#content'),
        focusTrap: false,
        mobileBreakpoint: 100000
      })
      popups.push(popup)
      const option = root.querySelector('#option')
      const spy = spyOn(option, 'scrollIntoView')

      popup.show()

      expect(root.activeElement).toEqual(option)
      expect(spy).toHaveBeenCalled()
    })

    it('should drop a position left from a desktop open when it opens in mobile mode', async () => {
      const popup = buildPopup({ mobileBreakpoint: 0 })
      const content = fixtureEl.querySelector('#content')
      popup.show()

      await new Promise((resolve, reject) => {
        const deadline = Date.now() + 2000
        const waitForPosition = () => {
          if (content.style.position === 'absolute') {
            resolve()
            return
          }

          if (Date.now() > deadline) {
            reject(new Error('content was never positioned'))
            return
          }

          setTimeout(waitForPosition, 25)
        }

        waitForPosition()
      })

      expect(content.style.left).not.toEqual('')
      expect(content.style.maxHeight).not.toEqual('')
      popup.hide()

      popup._config.mobileBreakpoint = 100000
      popup.show()

      expect(content.style.left).toEqual('')
      expect(content.style.top).toEqual('')
      expect(content.style.position).toEqual('')
      expect(content.style.maxHeight).toEqual('')
    })

    it('should keep a panel taller than the space on both sides of its field on screen, scrolling inside', async () => {
      const popup = buildPopup({ mobileBreakpoint: 0 })
      const anchor = fixtureEl.querySelector('#anchor')
      const content = fixtureEl.querySelector('#content')
      Object.assign(anchor.style, {
        height: '20px', left: '0', position: 'fixed', top: `${window.innerHeight / 2}px`
      })
      content.insertAdjacentHTML('beforeend', `<div style="height: ${window.innerHeight * 2}px"></div>`)
      popup.show()

      await new Promise((resolve, reject) => {
        const deadline = Date.now() + 2000
        const waitForPosition = () => {
          if (content.style.position === 'absolute' && content.style.maxHeight) {
            resolve()
            return
          }

          if (Date.now() > deadline) {
            reject(new Error('content was never positioned'))
            return
          }

          setTimeout(waitForPosition, 25)
        }

        waitForPosition()
      })

      const rect = content.getBoundingClientRect()

      expect(rect.top).toBeGreaterThanOrEqual(0)
      expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight)
      expect(content.scrollHeight).toBeGreaterThan(content.clientHeight)
      expect(getComputedStyle(content).overflowY).toEqual('auto')
    })

    it('should measure a panel capped on the previous open at its full height, so it opens on the side where it fits whole', async () => {
      const popup = buildPopup({ mobileBreakpoint: 0 })
      const anchor = fixtureEl.querySelector('#anchor')
      const content = fixtureEl.querySelector('#content')
      content.insertAdjacentHTML('beforeend', '<div style="height: 300px"></div>')
      Object.assign(anchor.style, {
        height: '20px', left: '0', position: 'fixed', top: `${window.innerHeight - 120}px`
      })
      content.style.maxHeight = '50px'
      popup.show()

      await new Promise((resolve, reject) => {
        const deadline = Date.now() + 2000
        const check = () => {
          if (content.style.position === 'absolute') {
            resolve()
            return
          }

          if (Date.now() > deadline) {
            reject(new Error('content was never positioned'))
            return
          }

          setTimeout(check, 25)
        }

        check()
      })
      const rect = content.getBoundingClientRect()

      expect(rect.bottom).toBeLessThanOrEqual(anchor.getBoundingClientRect().top + 1)
      expect(rect.height).toBeGreaterThan(300)
    })

    it('should position with physical offsets only, so RTL gets no competing inline-start', () => {
      return new Promise((resolve, reject) => {
        document.documentElement.dir = 'rtl'
        const popup = buildPopup({ mobileBreakpoint: 0 })
        const content = fixtureEl.querySelector('#content')
        popup.show()

        const waitForPosition = deadline => {
          if (content.style.position === 'absolute') {
            document.documentElement.dir = ''
            expect(content.style.left).not.toEqual('')
            expect(content.style.right).toEqual('')
            expect(content.style.insetInlineStart).toEqual('')
            resolve()
            return
          }

          if (Date.now() > deadline) {
            document.documentElement.dir = ''
            reject(new Error('content was never positioned'))
            return
          }

          setTimeout(() => waitForPosition(deadline), 25)
        }

        waitForPosition(Date.now() + 2000)
      })
    })

    it('should absolutely position the content after show', () => {
      return new Promise((resolve, reject) => {
        const popup = buildPopup({ mobileBreakpoint: 0 })
        const content = fixtureEl.querySelector('#content')
        popup.show()

        const waitForPosition = deadline => {
          if (content.style.position === 'absolute') {
            expect(content.style.position).toEqual('absolute')
            resolve()
            return
          }

          if (Date.now() > deadline) {
            reject(new Error(`content was never positioned (position="${content.style.position}", innerWidth=${window.innerWidth}, isMobile=${popup.isMobile})`))
            return
          }

          setTimeout(() => waitForPosition(deadline), 25)
        }

        waitForPosition(Date.now() + 2000)
      })
    })
  })

  describe('resolvePopupContainer', () => {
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
  })
})
