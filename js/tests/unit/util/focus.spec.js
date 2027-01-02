import {
  containsFocus, deepActiveElement, focusableChildren, focusDialog, focusFirstUsable, focusIfUsable, focusWithTemporaryTabindex,
  findPanelEntry, guardFocus, handFocusBack, holdsFocusOrNone, isDisabled, isLeavingField, isVisible, keepFocusInField, revealFocus, rootActiveElement
} from '../../../src/util/focus.js'
import * as Util from '../../../src/util/index.js'
import { clearFixture, getFixture } from '../../helpers/fixture.js'

describe('Focus utilities', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('rootActiveElement', () => {
    it('should return the focused element of the document for an element in the document', () => {
      fixtureEl.innerHTML = '<button id="one"></button><button id="two"></button>'
      fixtureEl.querySelector('#two').focus()

      expect(rootActiveElement(fixtureEl.querySelector('#one'))).toEqual(fixtureEl.querySelector('#two'))
    })

    it('should return the focused element of the shadow root the node sits in, not its host', () => {
      fixtureEl.innerHTML = '<div></div>'
      const host = fixtureEl.querySelector('div')
      const root = host.attachShadow({ mode: 'open' })
      root.innerHTML = '<span></span><button></button>'
      root.querySelector('button').focus()

      expect(document.activeElement).toEqual(host)
      expect(rootActiveElement(root.querySelector('span'))).toEqual(root.querySelector('button'))
    })

    it('should read a closed shadow root from a node inside it', () => {
      fixtureEl.innerHTML = '<div></div>'
      const root = fixtureEl.querySelector('div').attachShadow({ mode: 'closed' })
      root.innerHTML = '<span></span><button></button>'
      root.querySelector('button').focus()

      expect(rootActiveElement(root.querySelector('span'))).toEqual(root.querySelector('button'))
    })

    it('should return null for a detached node and for a shadow root without focus', () => {
      fixtureEl.innerHTML = '<div></div><button></button>'
      const root = fixtureEl.querySelector('div').attachShadow({ mode: 'open' })
      root.innerHTML = '<span></span>'
      fixtureEl.querySelector('button').focus()

      expect(rootActiveElement(document.createElement('span'))).toBeNull()
      expect(rootActiveElement(root.querySelector('span'))).toBeNull()
    })
  })

  describe('containsFocus', () => {
    it('should tell whether the element or a node inside it holds the focus', () => {
      fixtureEl.innerHTML = '<div id="outer"><button id="inner"></button></div><button id="other"></button>'

      const outer = fixtureEl.querySelector('#outer')
      const inner = fixtureEl.querySelector('#inner')
      const other = fixtureEl.querySelector('#other')

      inner.focus()
      expect(containsFocus(outer)).toBeTrue()
      expect(containsFocus(inner)).toBeTrue()
      expect(containsFocus(other)).toBeFalse()
      expect(containsFocus(null)).toBeFalse()
      expect(containsFocus(undefined)).toBeFalse()
    })

    it('should read the focus of the shadow root the element lives in', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'

      const shadow = fixtureEl.querySelector('#host').attachShadow({ mode: 'open' })
      shadow.innerHTML = '<div id="outer"><button></button></div>'
      shadow.querySelector('button').focus()

      expect(containsFocus(shadow.querySelector('#outer'))).toBeTrue()
    })
  })

  describe('revealFocus', () => {
    it('should scroll to the element that holds the focus inside the panel, and only then', () => {
      fixtureEl.innerHTML = [
        '<div id="scroller" style="height: 50px; overflow: auto">',
        '<div style="height: 500px"></div><div id="panel"><button id="inside"></button></div>',
        '<button id="outside"></button>',
        '</div>'
      ].join('')

      const panel = fixtureEl.querySelector('#panel')
      const scroller = fixtureEl.querySelector('#scroller')

      fixtureEl.querySelector('#outside').focus({ preventScroll: true })
      revealFocus(panel)
      revealFocus(null)
      expect(scroller.scrollTop).toEqual(0)

      fixtureEl.querySelector('#inside').focus({ preventScroll: true })
      expect(scroller.scrollTop).toEqual(0)
      revealFocus(panel)
      expect(scroller.scrollTop).toBeGreaterThan(400)
    })
  })

  describe('deepActiveElement', () => {
    it('should follow the focus into nested open shadow roots', () => {
      fixtureEl.innerHTML = '<div id="outer"></div><button id="plain"></button>'

      const outer = fixtureEl.querySelector('#outer').attachShadow({ mode: 'open' })
      outer.innerHTML = '<div id="inner"></div>'
      const inner = outer.querySelector('#inner').attachShadow({ mode: 'open' })
      inner.innerHTML = '<button></button>'
      const button = inner.querySelector('button')

      button.focus()
      expect(deepActiveElement(document)).toEqual(button)
      expect(deepActiveElement(outer)).toEqual(button)
      expect(deepActiveElement(inner)).toEqual(button)

      fixtureEl.querySelector('#plain').focus()
      expect(deepActiveElement(document)).toEqual(fixtureEl.querySelector('#plain'))
      expect(deepActiveElement(outer)).toBeNull()
    })

    it('should stop at the host of a closed shadow root', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'

      const host = fixtureEl.querySelector('#host')
      const shadow = host.attachShadow({ mode: 'closed' })
      shadow.innerHTML = '<button></button>'
      shadow.querySelector('button').focus()

      expect(deepActiveElement(document)).toEqual(host)
    })
  })

  describe('focusableChildren', () => {
    it('should list the enabled, visible descendants a keyboard user reaches with Tab', () => {
      fixtureEl.innerHTML = [
        '<button id="first">first</button>',
        '<button disabled>disabled</button>',
        '<button style="display: none;">hidden</button>',
        '<button tabindex="-1">skipped</button>',
        '<video id="video" controls width="40" height="20"></video>',
        '<div id="editable" contenteditable>lorem</div>'
      ].join('')

      expect(focusableChildren(fixtureEl).map(element => element.id)).toEqual(['first', 'video', 'editable'])
    })

    it('should give the same isDisabled and isVisible as the util index', () => {
      expect(isDisabled).toBe(Util.isDisabled)
      expect(isVisible).toBe(Util.isVisible)
    })
  })

  describe('focusDialog', () => {
    const openDialog = content => {
      fixtureEl.innerHTML = `<button id="trigger"></button><dialog>${content}</dialog>`
      const dialog = fixtureEl.querySelector('dialog')
      dialog.show()
      fixtureEl.querySelector('#trigger').focus()
      return dialog
    }

    it('should focus the element with autofocus first', () => {
      const dialog = openDialog('<button id="close"></button><input id="field" autofocus>')

      focusDialog(dialog)

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#field'))
    })

    it('should focus the first element that takes the focus without autofocus', () => {
      const dialog = openDialog('<button id="disabled" disabled></button><button id="close"></button><input>')

      focusDialog(dialog)

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#close'))
    })

    it('should focus the summary of an accordion that comes first', () => {
      const dialog = openDialog('<details><summary id="section">Section</summary>Body</details><button id="close"></button>')

      focusDialog(dialog)

      expect(document.activeElement).toEqual(fixtureEl.querySelector('#section'))
    })

    it('should focus the dialog itself when nothing inside takes the focus', () => {
      const dialog = openDialog('<p>Text</p>')

      focusDialog(dialog)

      expect(document.activeElement).toEqual(dialog)
    })

    it('should leave the focus where it is when it is already inside', () => {
      const dialog = openDialog('<button id="close"></button><input id="field" autofocus><button id="current"></button>')
      const current = fixtureEl.querySelector('#current')
      current.focus()

      focusDialog(dialog)

      expect(document.activeElement).toEqual(current)
    })
  })

  describe('focusFirstUsable', () => {
    it('should focus the first element that takes the focus and return it', () => {
      fixtureEl.innerHTML = [
        '<button id="disabled" disabled></button>',
        '<button id="hidden" style="display: none"></button>',
        '<a id="plain">no href</a>',
        '<a id="marked" class="disabled" href="#">disabled by class</a>',
        '<button id="first"></button>',
        '<button id="second"></button>'
      ].join('')

      const [disabled, hidden, plain, marked, first, second] = ['disabled', 'hidden', 'plain', 'marked', 'first', 'second'].map(id => fixtureEl.querySelector(`#${id}`))

      expect(focusFirstUsable([null, disabled, undefined, hidden, plain, marked, first, second])).toEqual(first)
      expect(document.activeElement).toEqual(first)
    })

    it('should return undefined and leave the focus alone when no element takes it', () => {
      fixtureEl.innerHTML = '<button id="current"></button><button id="disabled" disabled></button>'

      const current = fixtureEl.querySelector('#current')
      current.focus()

      expect(focusFirstUsable([fixtureEl.querySelector('#disabled'), null])).toBeUndefined()
      expect(focusFirstUsable([])).toBeUndefined()
      expect(document.activeElement).toEqual(current)
    })

    it('should not count an element that only contained the focus already', () => {
      fixtureEl.innerHTML = '<div id="outer"><button id="inner"></button></div><button id="next"></button>'

      const outer = fixtureEl.querySelector('#outer')
      const next = fixtureEl.querySelector('#next')
      fixtureEl.querySelector('#inner').focus()

      expect(focusFirstUsable([outer, next])).toEqual(next)
      expect(document.activeElement).toEqual(next)
    })

    it('should pass the options on to focus()', () => {
      fixtureEl.innerHTML = '<button></button>'

      const button = fixtureEl.querySelector('button')
      const spy = spyOn(button, 'focus').and.callThrough()

      focusFirstUsable([button], { preventScroll: true })

      expect(spy).toHaveBeenCalledWith({ preventScroll: true })
    })
  })

  describe('focusWithTemporaryTabindex', () => {
    it('should focus an element that has a tabindex and leave the attribute alone', () => {
      fixtureEl.innerHTML = '<div tabindex="0"></div>'

      const element = fixtureEl.querySelector('div')
      focusWithTemporaryTabindex(element)

      expect(document.activeElement).toEqual(element)
      expect(element.getAttribute('tabindex')).toEqual('0')
    })

    it('should give an element without a tabindex one for as long as it holds the focus', () => {
      fixtureEl.innerHTML = '<div></div><button></button>'

      const element = fixtureEl.querySelector('div')
      focusWithTemporaryTabindex(element)

      expect(document.activeElement).toEqual(element)
      expect(element.getAttribute('tabindex')).toEqual('-1')

      fixtureEl.querySelector('button').focus()

      expect(element.hasAttribute('tabindex')).toBeFalse()
    })

    it('should keep the tabindex while the element holds the focus inside a shadow root', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'

      const shadow = fixtureEl.querySelector('#host').attachShadow({ mode: 'open' })
      shadow.innerHTML = '<div></div><button></button>'

      const element = shadow.querySelector('div')
      focusWithTemporaryTabindex(element)

      expect(shadow.activeElement).toEqual(element)
      expect(element.getAttribute('tabindex')).toEqual('-1')

      shadow.querySelector('button').focus()

      expect(element.hasAttribute('tabindex')).toBeFalse()
    })

    it('should take the tabindex back at once when the element cannot take the focus', () => {
      fixtureEl.innerHTML = '<div hidden></div>'

      const element = fixtureEl.querySelector('div')
      focusWithTemporaryTabindex(element)

      expect(element.hasAttribute('tabindex')).toBeFalse()
    })
  })

  describe('findPanelEntry', () => {
    const entryOf = content => {
      fixtureEl.innerHTML = content
      return findPanelEntry(fixtureEl)?.id
    }

    const first = '<button id="first"></button>'
    const today = '<div id="today" class="calendar-cell" tabindex="-1"><span aria-current="date"></span></div>'

    it('should prefer the selected date to today, also when the roving stop is elsewhere', () => {
      const stop = '<div id="stop" class="calendar-cell" tabindex="0"></div>'

      expect(entryOf(`${first}${stop}${today}<div id="selected" class="calendar-cell selected" aria-selected="true" tabindex="-1"></div>`)).toEqual('selected')
      expect(entryOf(`${first}${today}<div class="calendar-cell selected" aria-selected="true" tabindex="-1"></div><div id="both" class="calendar-cell selected" tabindex="0"></div>`)).toEqual('both')
    })

    it('should take the selected option that holds the tab stop', () => {
      expect(entryOf(`${first}<div aria-selected="true" tabindex="-1"></div><div id="option" aria-selected="true" tabindex="0"></div>`)).toEqual('option')
      expect(entryOf(`${first}<div class="calendar-cell range" aria-selected="true" tabindex="0"></div>${today}`)).toEqual('today')
    })

    it('should take today, or its row where rows are selected, unless it is disabled', () => {
      const stop = '<div id="stop" tabindex="0"></div>'

      expect(entryOf(`${first}${stop}${today}`)).toEqual('today')
      expect(entryOf(`${first}${stop}<div id="row" data-coreui-selectable>${today}</div>`)).toEqual('row')
      expect(entryOf(`${first}${stop}<div aria-disabled="true">${today}</div>`)).toEqual('stop')
      expect(entryOf(`${first}${stop}<div tabindex="-1" aria-current="date" aria-disabled="true"></div>`)).toEqual('stop')
    })

    it('should fall back to the first focusable element, and to nothing', () => {
      expect(entryOf(`<button disabled></button>${first}`)).toEqual('first')
      expect(entryOf(`<button hidden></button><button tabindex="-1"></button><div id="editable" contenteditable></div>${first}`)).toEqual('editable')
      expect(entryOf('<p>Text</p>')).toBeUndefined()
    })
  })

  describe('guardFocus', () => {
    it('should put a hidden guard on both sides of every region and take them all away', () => {
      fixtureEl.innerHTML = '<div id="first"><button>1</button></div><div id="second"><button>2</button></div>'

      const release = guardFocus([...fixtureEl.children])
      const guards = [...fixtureEl.querySelectorAll('[data-coreui-focus-guard]')]
      expect([...fixtureEl.children].map(element => element.id)).toEqual(['', 'first', '', '', 'second', ''])
      expect(guards.every(guard => guard.tabIndex === 0 && guard.getAttribute('aria-hidden') === 'true')).toBeTrue()

      release()
      expect([...fixtureEl.children].map(element => element.id)).toEqual(['first', 'second'])
    })

    it('should lead the focus from a guard to the neighbouring region', () => {
      fixtureEl.innerHTML = '<div id="first"><button id="one">1</button></div><div id="second"><button id="two">2</button></div>'

      const release = guardFocus([...fixtureEl.children])
      fixtureEl.querySelector('#one').focus()
      fixtureEl.querySelector('#first').nextElementSibling.focus()
      expect(document.activeElement.id).toEqual('two')

      release()
    })

    it('should wrap to the neighbour from inside and lead into its own region from the page', () => {
      fixtureEl.innerHTML = [
        '<button id="outside"></button>',
        ...['a', 'b', 'c'].map(name => `<div class="region"><button id="${name}1"></button><button id="${name}2"></button></div>`)
      ].join('')

      const regions = [...fixtureEl.querySelectorAll('.region')]
      const release = guardFocus(regions)
      const reached = (from, guard) => {
        fixtureEl.querySelector(from).focus()
        guard.focus()
        return document.activeElement.id
      }

      expect(regions.map(region => reached('#a1', region.nextElementSibling))).toEqual(['b1', 'c1', 'a1'])
      expect(regions.map(region => reached('#a1', region.previousElementSibling))).toEqual(['c2', 'a2', 'b2'])
      expect(regions.map(region => reached('#outside', region.previousElementSibling))).toEqual(['a1', 'b1', 'c1'])
      expect(regions.map(region => reached('#outside', region.nextElementSibling))).toEqual(['a2', 'b2', 'c2'])

      release()
    })

    it('should lead to an editable element and to a region that is one itself', () => {
      fixtureEl.innerHTML = '<div id="first"><button id="one">1</button><div id="editable" contenteditable>lorem</div></div><input id="search">'

      const [first, search] = fixtureEl.children
      const release = guardFocus([first, search])
      search.focus()
      search.previousElementSibling.focus()
      expect(document.activeElement.id).toEqual('editable')
      first.nextElementSibling.focus()
      expect(document.activeElement.id).toEqual('search')
      search.nextElementSibling.focus()
      expect(document.activeElement.id).toEqual('one')

      release()
    })
  })

  describe('handFocusBack', () => {
    afterEach(() => {
      for (const dialog of document.querySelectorAll('dialog[open]')) {
        dialog.close()
      }
    })

    it('should focus the origin outside a dialog', () => {
      fixtureEl.innerHTML = '<button id="origin">Origin</button><div id="scope"></div>'
      handFocusBack(fixtureEl.querySelector('#scope'), fixtureEl.querySelector('#origin'))

      expect(document.activeElement).toBe(fixtureEl.querySelector('#origin'))
    })

    it('should leave the focus alone outside a dialog when the origin cannot take it', () => {
      fixtureEl.innerHTML = '<button id="origin" disabled>Origin</button><button id="other">Other</button><div id="scope"></div>'
      fixtureEl.querySelector('#other').focus()
      handFocusBack(fixtureEl.querySelector('#scope'), fixtureEl.querySelector('#origin'))

      expect(document.activeElement).toBe(fixtureEl.querySelector('#other'))
    })

    it('should focus an origin inside the dialog around the scope', () => {
      fixtureEl.innerHTML = '<dialog><button id="first">First</button><button id="origin">Origin</button><div id="scope"></div></dialog>'
      fixtureEl.querySelector('dialog').showModal()
      handFocusBack(fixtureEl.querySelector('#scope'), fixtureEl.querySelector('#origin'))

      expect(document.activeElement).toBe(fixtureEl.querySelector('#origin'))
    })

    it('should move the focus into the dialog around the scope when the origin lies outside it or is gone', () => {
      fixtureEl.innerHTML = '<button id="origin">Origin</button><dialog><button id="first">First</button><div id="scope"></div></dialog>'
      const dialog = fixtureEl.querySelector('dialog')
      dialog.showModal()
      document.body.focus()

      handFocusBack(fixtureEl.querySelector('#scope'), fixtureEl.querySelector('#origin'))
      expect(document.activeElement).toBe(fixtureEl.querySelector('#first'))

      fixtureEl.querySelector('#first').blur()
      handFocusBack(fixtureEl.querySelector('#scope'), null)
      expect(document.activeElement).toBe(fixtureEl.querySelector('#first'))
    })

    it('should leave an autofocus element inside the scope out', () => {
      fixtureEl.innerHTML = '<dialog><button id="first">First</button><div id="scope"><button id="close" autofocus>Close</button></div></dialog>'
      fixtureEl.querySelector('dialog').showModal()
      fixtureEl.querySelector('#close').focus()

      handFocusBack(fixtureEl.querySelector('#scope'), null)

      expect(document.activeElement).toBe(fixtureEl.querySelector('#first'))
    })

    it('should leave the scope out when it moves the focus into the dialog', () => {
      fixtureEl.innerHTML = '<dialog tabindex="-1"><div id="scope"><button id="close">Close</button></div></dialog>'
      fixtureEl.querySelector('dialog').showModal()
      fixtureEl.querySelector('#close').focus()

      handFocusBack(fixtureEl.querySelector('#scope'), null)

      expect(document.activeElement).toBe(fixtureEl.querySelector('dialog'))
    })
  })

  describe('holdsFocusOrNone', () => {
    it('should tell whether the focus is inside the element or on the body', () => {
      fixtureEl.innerHTML = '<div id="panel"><button id="inner"></button></div><button id="other"></button>'

      const panel = fixtureEl.querySelector('#panel')

      fixtureEl.querySelector('#inner').focus()
      expect(holdsFocusOrNone(panel)).toBeTrue()

      fixtureEl.querySelector('#other').focus()
      expect(holdsFocusOrNone(panel)).toBeFalse()

      document.activeElement.blur()
      expect(holdsFocusOrNone(panel)).toBeTrue()
      expect(holdsFocusOrNone(null)).toBeFalse()
    })

    it('should look at the document when the focus is outside the shadow root of the element', () => {
      fixtureEl.innerHTML = '<div id="host"></div><input id="light">'

      const shadowRoot = fixtureEl.querySelector('#host').attachShadow({ mode: 'open' })
      const panel = document.createElement('div')
      shadowRoot.append(panel)

      fixtureEl.querySelector('#light').focus()
      expect(holdsFocusOrNone(panel)).toBeFalse()

      document.activeElement.blur()
      expect(holdsFocusOrNone(panel)).toBeTrue()
    })
  })

  describe('isLeavingField', () => {
    const setup = () => {
      fixtureEl.innerHTML = [
        '<div id="field"><input id="text"><button id="toggle"></button></div>',
        '<span id="guard" tabindex="0" data-coreui-focus-guard></span>',
        '<div id="panel"><button id="day"></button></div>',
        '<button id="next"></button>'
      ].join('')

      return Object.fromEntries([...fixtureEl.querySelectorAll('[id]')].map(element => [element.id, element]))
    }

    it('should tell whether the focus goes out of the field', () => {
      const { field, next, toggle } = setup()

      expect(isLeavingField(field, toggle)).toBeFalse()
      expect(isLeavingField(field, next)).toBeTrue()
      expect(isLeavingField(field, null)).toBeTrue()
    })

    it('should count the open panel and its focus guards as part of the field', () => {
      const { day, field, guard, next, panel } = setup()

      expect(isLeavingField(field, day, panel)).toBeFalse()
      expect(isLeavingField(field, guard, panel)).toBeFalse()
      expect(isLeavingField(field, null, panel)).toBeFalse()
      expect(isLeavingField(field, next, panel)).toBeTrue()
      expect(isLeavingField(field, day)).toBeTrue()
    })

    it('should not count a window switch, which leaves the focused element in place', () => {
      const { field, text } = setup()

      text.focus()

      expect(isLeavingField(field, null)).toBeFalse()
    })
  })

  describe('keepFocusInField', () => {
    const setup = () => {
      fixtureEl.innerHTML = [
        '<div id="field"><input id="text"><span id="blank">lorem</span><button id="toggle"><i id="icon"></i></button></div>',
        '<button id="next"></button>'
      ].join('')

      const elements = Object.fromEntries([...fixtureEl.querySelectorAll('[id]')].map(element => [element.id, element]))
      elements.field.addEventListener('mousedown', event => keepFocusInField(elements.field, event))
      return elements
    }

    const press = (element, button = 0) => {
      const event = new MouseEvent('mousedown', { bubbles: true, button, cancelable: true })
      element.dispatchEvent(event)
      return event
    }

    it('should focus the pressed control', () => {
      const { icon, text, toggle } = setup()

      text.focus()

      expect(press(icon).defaultPrevented).toBeTrue()
      expect(document.activeElement).toBe(toggle)
    })

    it('should leave the focus where it is for a press on a blank part', () => {
      const { blank, text } = setup()

      text.focus()

      expect(press(blank).defaultPrevented).toBeTrue()
      expect(document.activeElement).toBe(text)
    })

    it('should not focus an element around the field', () => {
      const { blank, field, text } = setup()
      const dialog = document.createElement('div')

      dialog.tabIndex = -1
      field.replaceWith(dialog)
      dialog.append(field)
      text.focus()
      press(blank)

      expect(document.activeElement).toBe(text)
    })

    it('should leave a press on another focusable element to the browser', () => {
      const { blank, text } = setup()

      blank.tabIndex = 0
      text.focus()

      expect(press(blank).defaultPrevented).toBeFalse()
      expect(document.activeElement).toBe(text)
    })

    it('should leave a press on a text field to the browser', () => {
      const { text, toggle } = setup()

      toggle.focus()

      expect(press(text).defaultPrevented).toBeFalse()
      expect(document.activeElement).toBe(toggle)
    })

    it('should do nothing while the focus is outside the field', () => {
      const { icon, next } = setup()

      next.focus()

      expect(press(icon).defaultPrevented).toBeFalse()
      expect(document.activeElement).toBe(next)
    })

    it('should leave a press of the middle button to the browser', () => {
      const { blank, text, toggle } = setup()

      text.focus()

      expect(press(blank, 1).defaultPrevented).toBeFalse()
      expect(press(toggle, 1).defaultPrevented).toBeFalse()
      expect(document.activeElement).toBe(text)
    })

    it('should not move the focus for a press another handler prevented', () => {
      const { text, toggle } = setup()

      text.focus()
      toggle.addEventListener('mousedown', event => event.preventDefault())
      press(toggle)

      expect(document.activeElement).toBe(text)
    })
  })

  describe('focusIfUsable', () => {
    it('should focus only an element in the document that is enabled and visible', () => {
      fixtureEl.innerHTML = '<button id="ok"></button><button id="off" disabled></button><button id="gone" hidden></button>'

      expect(focusIfUsable(fixtureEl.querySelector('#off'))).toBeFalse()
      expect(focusIfUsable(fixtureEl.querySelector('#gone'))).toBeFalse()
      expect(focusIfUsable(document.createElement('button'))).toBeFalse()
      expect(focusIfUsable(null)).toBeFalse()
      expect(focusIfUsable(fixtureEl.querySelector('#ok'), { preventScroll: true })).toBeTrue()
      expect(document.activeElement).toEqual(fixtureEl.querySelector('#ok'))

      fixtureEl.insertAdjacentHTML('beforeend', '<div id="plain">plain</div>')
      expect(focusIfUsable(fixtureEl.querySelector('#plain'))).toBeFalse()
      expect(document.activeElement).toEqual(fixtureEl.querySelector('#ok'))
    })

    it('should not count an element that only contains the focus', () => {
      fixtureEl.innerHTML = '<div id="area"><button id="inside"></button></div>'

      fixtureEl.querySelector('#inside').focus()

      expect(focusIfUsable(fixtureEl.querySelector('#area'))).toBeFalse()
      expect(document.activeElement).toEqual(fixtureEl.querySelector('#inside'))
    })

    it('should count an element inside a shadow root', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'

      const shadow = fixtureEl.querySelector('#host').attachShadow({ mode: 'open' })
      shadow.innerHTML = '<button></button>'

      expect(focusIfUsable(shadow.querySelector('button'))).toBeTrue()
    })

    it('should count an element whose focus() moves the focus inside it', () => {
      fixtureEl.innerHTML = '<div id="field"><input></div>'

      const field = fixtureEl.querySelector('#field')
      field.focus = () => field.querySelector('input').focus()

      expect(focusIfUsable(field)).toBeTrue()
    })

    it('should count a shadow host that hands the focus to its shadow tree', () => {
      fixtureEl.innerHTML = '<div id="host"></div>'

      const host = fixtureEl.querySelector('#host')
      host.attachShadow({ mode: 'open', delegatesFocus: true }).innerHTML = '<button></button>'

      expect(focusIfUsable(host)).toBeTrue()
      expect(host.shadowRoot.activeElement).toEqual(host.shadowRoot.querySelector('button'))
    })
  })
})
