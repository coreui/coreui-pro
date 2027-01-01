import {
  activeOrClickedElement, forgetPress, isBackdropClick, isPressOn, lastPressedElement, pressPathOf, trackHeldFocus, trackPress
} from '../../../src/util/press.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('Press utilities', () => {
  let fixtureEl

  const press = (element, init = {}) => {
    element.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, composed: true, button: 0, ...init
    }))
  }

  const click = element => {
    const event = new MouseEvent('click', { bubbles: true, composed: true })
    element.dispatchEvent(event)
    return event
  }

  beforeAll(() => {
    fixtureEl = getFixture()
    trackPress()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('pressPathOf', () => {
    it('should return the path of the press that produced the click', () => {
      fixtureEl.innerHTML = '<div id="panel"><button id="inside"></button></div><button id="outside"></button>'

      const panel = fixtureEl.querySelector('#panel')
      press(fixtureEl.querySelector('#inside'))
      const event = click(fixtureEl.querySelector('#outside'))

      expect(pressPathOf(event)).toContain(panel)
    })

    it('should return null for a click with no press of its own', () => {
      fixtureEl.innerHTML = '<button></button>'

      expect(pressPathOf(click(fixtureEl.querySelector('button')))).toBeNull()
    })

    it('should give the press to the first click after it only', () => {
      fixtureEl.innerHTML = '<button></button>'

      const button = fixtureEl.querySelector('button')
      press(button)
      click(button)

      expect(pressPathOf(click(button))).toBeNull()
    })

    it('should ignore a press with another button than the left one', () => {
      fixtureEl.innerHTML = '<button></button>'

      const button = fixtureEl.querySelector('button')
      press(button, { button: 2 })

      expect(pressPathOf(click(button))).toBeNull()
    })

    it('should forget the press on Enter, Space, contextmenu and pointercancel', () => {
      fixtureEl.innerHTML = '<button></button>'

      const button = fixtureEl.querySelector('button')
      const forget = [
        () => button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' })),
        () => button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: ' ' })),
        () => button.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true })),
        () => button.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }))
      ]

      for (const event of forget) {
        press(button)
        event()
        expect(pressPathOf(click(button))).toBeNull()
      }
    })

    it('should keep the press on another key', () => {
      fixtureEl.innerHTML = '<button></button>'

      const button = fixtureEl.querySelector('button')
      press(button)
      button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Shift' }))

      expect(pressPathOf(click(button))).toContain(button)
    })

    it('should keep the press of a click while another click is dispatched from its listeners', () => {
      fixtureEl.innerHTML = '<button id="outer"></button><button id="inner"></button>'

      const outer = fixtureEl.querySelector('#outer')
      const inner = fixtureEl.querySelector('#inner')
      outer.addEventListener('click', () => inner.click(), { once: true })
      press(outer)
      const event = click(outer)

      expect(pressPathOf(event)).toContain(outer)
      expect(pressPathOf(new MouseEvent('click'))).toBeNull()
    })

    it('should read the path through an open shadow root', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'

      const host = fixtureEl.querySelector('#host')
      const shadow = host.attachShadow({ mode: 'open' })
      shadow.innerHTML = '<div id="panel"><button></button></div>'
      press(shadow.querySelector('button'))
      const event = click(document.body)

      expect(pressPathOf(event)).toContain(shadow.querySelector('#panel'))
    })
    it('should give the press only to a click on the pressed element or an ancestor of it', () => {
      fixtureEl.innerHTML = '<div id="panel"><button id="inside"></button></div><button id="outside"></button>'

      const inside = fixtureEl.querySelector('#inside')
      press(inside)
      expect(pressPathOf(click(fixtureEl.querySelector('#outside')))).toBeNull()

      press(inside)
      expect(pressPathOf(click(fixtureEl))).toContain(inside)
    })
  })

  describe('forgetPress', () => {
    it('should drop a press that no click has taken yet', () => {
      fixtureEl.innerHTML = '<button></button>'

      const button = fixtureEl.querySelector('button')
      press(button)
      forgetPress()

      expect(pressPathOf(click(button))).toBeNull()
    })
  })

  describe('trackPress', () => {
    it('should add its listeners once, however many callers start it', () => {
      const spy = spyOn(document, 'addEventListener').and.callThrough()

      trackPress()
      trackPress()

      expect(spy).not.toHaveBeenCalled()
    })
  })

  describe('isPressOn', () => {
    const release = element => {
      element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, button: 0 }))
    }

    it('should tell a press that started and ended on the element from a drag across it', () => {
      fixtureEl.innerHTML = '<div id="outer"><input aria-label="Field"></div>'
      const outer = fixtureEl.querySelector('#outer')
      const field = fixtureEl.querySelector('input')

      press(outer)
      release(outer)
      expect(isPressOn(click(outer), outer)).toBeTrue()

      press(field)
      release(outer)
      expect(isPressOn(click(outer), outer)).toBeFalse()

      press(outer)
      release(field)
      expect(isPressOn(click(outer), outer)).toBeFalse()
    })

    it('should not reuse the release of an earlier press', () => {
      fixtureEl.innerHTML = '<div id="outer"><input aria-label="Field"></div>'
      const outer = fixtureEl.querySelector('#outer')

      press(outer)
      release(outer)
      click(outer)
      press(outer)

      expect(isPressOn(click(outer), outer)).toBeFalse()
    })

    it('should count a press it cannot follow into a closed shadow root', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'
      const root = fixtureEl.querySelector('#host').attachShadow({ mode: 'closed' })
      root.innerHTML = '<div id="inner"><input aria-label="Field"></div>'
      const inner = root.querySelector('#inner')

      press(inner)
      release(inner)

      expect(isPressOn(click(inner), inner)).toBeTrue()
    })

    it('should count a click with no press of its own', () => {
      fixtureEl.innerHTML = '<div id="outer"></div>'
      const outer = fixtureEl.querySelector('#outer')

      expect(isPressOn(click(outer), outer)).toBeTrue()
    })
  })

  describe('isBackdropClick', () => {
    const box = () => {
      fixtureEl.innerHTML = '<div id="box" style="position: fixed; left: 100px; top: 100px; width: 400px; height: 200px"><input aria-label="Field"></div>'
      return fixtureEl.querySelector('#box')
    }

    const gesture = (element, [downX, downY], [upX, upY]) => {
      press(element, { clientX: downX, clientY: downY })
      element.dispatchEvent(new PointerEvent('pointerup', {
        bubbles: true, composed: true, button: 0, clientX: upX, clientY: upY
      }))
      const event = new MouseEvent('click', {
        bubbles: true, composed: true, clientX: upX, clientY: upY
      })
      element.dispatchEvent(event)
      return event
    }

    it('should count a press and a release outside the element\'s box', () => {
      const element = box()

      expect(isBackdropClick(gesture(element, [99.5, 200], [500, 300]), element)).toBeTrue()
      expect(isBackdropClick(gesture(element, [50, 50], [600, 350]), element)).toBeTrue()
      expect(isBackdropClick(gesture(element, [500, 200], [500, 200]), element)).toBeTrue()
      expect(isBackdropClick(gesture(element, [300, 300], [300, 300]), element)).toBeTrue()
    })

    it('should judge a press by its own points, not by where the click lands', () => {
      const element = box()
      press(element, { clientX: 50, clientY: 50 })
      element.dispatchEvent(new PointerEvent('pointerup', {
        bubbles: true, composed: true, button: 0, clientX: 600, clientY: 350
      }))
      const event = new MouseEvent('click', {
        bubbles: true, composed: true, clientX: 300, clientY: 200
      })
      element.dispatchEvent(event)

      expect(isBackdropClick(event, element)).toBeTrue()
    })

    it('should take the last release, not every release since the press', () => {
      const element = box()
      press(element, { clientX: 50, clientY: 50 })
      element.dispatchEvent(new PointerEvent('pointerup', {
        bubbles: true, composed: true, button: 0, clientX: 300, clientY: 200
      }))
      element.dispatchEvent(new PointerEvent('pointerup', {
        bubbles: true, composed: true, button: 0, clientX: 600, clientY: 350
      }))
      const event = new MouseEvent('click', {
        bubbles: true, composed: true, clientX: 600, clientY: 350
      })
      element.dispatchEvent(event)

      expect(isBackdropClick(event, element)).toBeTrue()
    })

    it('should not count a press or a release inside the box', () => {
      const element = box()

      expect(isBackdropClick(gesture(element, [300, 200], [300, 200]), element)).toBeFalse()
      expect(isBackdropClick(gesture(element, [100, 200], [100, 200]), element)).toBeFalse()
      expect(isBackdropClick(gesture(element, [100.5, 200], [50, 50]), element)).toBeFalse()
      expect(isBackdropClick(gesture(element, [50, 50], [499.5, 299.5]), element)).toBeFalse()
    })

    it('should not count a press that started inside the element', () => {
      const element = box()
      press(element.querySelector('input'), { clientX: 50, clientY: 50 })
      element.dispatchEvent(new PointerEvent('pointerup', {
        bubbles: true, composed: true, button: 0, clientX: 50, clientY: 50
      }))

      expect(isBackdropClick(click(element), element)).toBeFalse()
    })

    it('should judge a click with no press by its own point', () => {
      const element = box()
      const at = (clientX, clientY) => {
        const event = new MouseEvent('click', {
          bubbles: true, composed: true, clientX, clientY
        })
        element.dispatchEvent(event)
        return event
      }

      expect(isBackdropClick(at(300, 200), element)).toBeFalse()
      expect(isBackdropClick(at(50, 50), element)).toBeTrue()
    })
  })

  describe('lastPressedElement', () => {
    it('should return the control the last left-button press started in until a key is pressed', () => {
      fixtureEl.innerHTML = '<button type="button"><span>Open</span></button>'
      const button = fixtureEl.querySelector('button')

      press(button.querySelector('span'))

      expect(lastPressedElement()).toBe(button)

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))

      expect(lastPressedElement()).toBeNull()
    })

    it('should find the control across a shadow root and return null for a press on no control', () => {
      fixtureEl.innerHTML = '<div id="host"></div><p>Text</p>'
      const host = fixtureEl.querySelector('#host')
      host.attachShadow({ mode: 'open' }).innerHTML = '<a href="#x"><b>Link</b></a>'
      const link = host.shadowRoot.querySelector('a')

      press(link.querySelector('b'))

      expect(lastPressedElement()).toBe(link)

      press(fixtureEl.querySelector('p'))

      expect(lastPressedElement()).toBeNull()
    })

    it('should return null after a press with another button than the left one', () => {
      fixtureEl.innerHTML = '<button type="button">Open</button>'
      const button = fixtureEl.querySelector('button')

      press(button)
      press(button, { button: 2 })

      expect(lastPressedElement()).toBeNull()
    })
  })

  describe('trackHeldFocus', () => {
    beforeEach(() => {
      fixtureEl.innerHTML = '<div id="panel"><button type="button">Close</button></div><p>Text</p>'
    })

    it('should tell that the element held the focus when the browser dropped it', () => {
      const button = fixtureEl.querySelector('button')
      button.focus()
      const heldFocus = trackHeldFocus(fixtureEl.querySelector('#panel'))
      button.blur()

      expect(heldFocus()).toBe(true)
    })

    it('should tell that the element did not hold the focus when a press dropped it', () => {
      const button = fixtureEl.querySelector('button')
      button.focus()
      const heldFocus = trackHeldFocus(fixtureEl.querySelector('#panel'))
      press(fixtureEl.querySelector('p'))
      button.blur()

      expect(heldFocus()).toBe(false)
    })

    it('should tell that the element held the focus when a press inside it dropped it', () => {
      const button = fixtureEl.querySelector('button')
      button.focus()
      const heldFocus = trackHeldFocus(fixtureEl.querySelector('#panel'))
      press(fixtureEl.querySelector('#panel'))
      button.blur()

      expect(heldFocus()).toBe(true)
    })

    it('should tell that the element held the focus when a press left it there', () => {
      fixtureEl.querySelector('button').focus()
      const heldFocus = trackHeldFocus(fixtureEl.querySelector('#panel'))
      press(fixtureEl.querySelector('p'))

      expect(heldFocus()).toBe(true)
    })

    it('should tell that the element did not hold the focus when it was elsewhere all along', () => {
      document.activeElement.blur()

      expect(trackHeldFocus(fixtureEl.querySelector('#panel'))()).toBe(false)
    })
  })

  describe('activeOrClickedElement', () => {
    const clickOn = element => {
      press(element)
      click(element)
    }

    it('should return the focused element, ignoring a click elsewhere', () => {
      fixtureEl.innerHTML = '<div id="node"><input></div><button type="button">Open</button>'
      const input = fixtureEl.querySelector('input')

      input.focus()
      clickOn(fixtureEl.querySelector('button'))

      expect(activeOrClickedElement(fixtureEl.querySelector('#node'))).toBe(input)
    })

    it('should return the clicked control while the focus is on the body, inside the node or not', () => {
      fixtureEl.innerHTML = '<div id="node"><button type="button" id="inside"><span>Next</span></button></div><button type="button" id="outside">Reset</button>'
      const node = fixtureEl.querySelector('#node')
      const inside = fixtureEl.querySelector('#inside')

      document.activeElement.blur()
      clickOn(inside.querySelector('span'))

      expect(activeOrClickedElement(node)).toBe(inside)

      click(fixtureEl.querySelector('#outside'))

      expect(activeOrClickedElement(node)).toBe(fixtureEl.querySelector('#outside'))
    })

    it('should keep the clicked control after a key and forget it once the focus moves', () => {
      fixtureEl.innerHTML = '<div id="node"><button type="button">Next</button><p tabindex="-1">Done</p></div>'
      const node = fixtureEl.querySelector('#node')
      const button = fixtureEl.querySelector('button')

      document.activeElement.blur()
      clickOn(button)
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }))

      expect(activeOrClickedElement(node)).toBe(button)

      fixtureEl.querySelector('p').focus()
      document.activeElement.blur()

      expect(activeOrClickedElement(node)).toBe(document.body)
    })

    it('should ignore a click that comes while the focus is on another element, as Enter in a form field sends', () => {
      fixtureEl.innerHTML = '<div id="node"><form><input><button type="submit">Next</button></form></div>'
      const input = fixtureEl.querySelector('input')
      fixtureEl.querySelector('form').addEventListener('submit', event => event.preventDefault())

      input.focus()
      click(fixtureEl.querySelector('button'))
      input.blur()

      expect(activeOrClickedElement(fixtureEl.querySelector('#node'))).toBe(document.body)
    })

    it('should ignore a press that gave no click and forget the control for a click on no control', () => {
      fixtureEl.innerHTML = '<div id="node"><button type="button" id="next">Next</button><input><p>Text</p></div>'
      const node = fixtureEl.querySelector('#node')
      const next = fixtureEl.querySelector('#next')
      const input = fixtureEl.querySelector('input')

      document.activeElement.blur()
      clickOn(next)
      press(input)
      input.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }))

      expect(activeOrClickedElement(node)).toBe(next)

      clickOn(fixtureEl.querySelector('p'))

      expect(activeOrClickedElement(node)).toBe(document.body)
    })

    it('should return the host in the tree of the node for a click inside a shadow root, two roots deep', () => {
      fixtureEl.innerHTML = '<div id="node"></div><div id="outer"></div>'
      const outer = fixtureEl.querySelector('#outer')
      outer.attachShadow({ mode: 'open' }).innerHTML = '<div id="inner"></div>'
      const inner = outer.shadowRoot.querySelector('#inner')
      inner.attachShadow({ mode: 'open' }).innerHTML = '<button type="button">Next</button>'

      document.activeElement.blur()
      clickOn(inner.shadowRoot.querySelector('button'))

      expect(activeOrClickedElement(fixtureEl.querySelector('#node'))).toBe(outer)
    })

    it('should return null for a node inside a shadow root while the focus is on the page outside it', () => {
      fixtureEl.innerHTML = '<input><div id="host"></div>'
      const root = fixtureEl.querySelector('#host').attachShadow({ mode: 'open' })
      root.innerHTML = '<div id="node"><button type="button">Next</button></div>'

      document.activeElement.blur()
      clickOn(root.querySelector('button'))
      fixtureEl.querySelector('input').focus()

      expect(activeOrClickedElement(root.querySelector('#node'))).toBeNull()
    })

    it('should return the clicked control for a node inside the same shadow root, and null for one clicked outside it', () => {
      fixtureEl.innerHTML = '<button type="button" id="outside">Open</button><div id="host"></div>'
      const root = fixtureEl.querySelector('#host').attachShadow({ mode: 'open' })
      root.innerHTML = '<div id="node"><button type="button">Next</button></div>'
      const node = root.querySelector('#node')
      const button = root.querySelector('button')

      document.activeElement.blur()
      clickOn(button)

      expect(activeOrClickedElement(node)).toBe(button)

      clickOn(fixtureEl.querySelector('#outside'))

      expect(activeOrClickedElement(node)).toBeNull()
    })
  })
})
