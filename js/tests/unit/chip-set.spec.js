import { vi } from 'vitest'
import Chip from '../../src/chip.js'
import ChipSet from '../../src/chip-set.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

describe('ChipSet', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  afterEach(() => {
    document.documentElement.dir = ''
  })

  const setMarkup = (chips = ['First', 'Second', 'Third'], attrs = '') => {
    fixtureEl.innerHTML = [
      `<div class="chip-set"${attrs}>`,
      ...chips.map(chip => `  <span class="chip">${chip}</span>`),
      '</div>'
    ].join('')

    return fixtureEl.querySelector('.chip-set')
  }

  it('should take care of element either passed as a CSS selector or DOM element', () => {
    const el = setMarkup()
    const bySelector = new ChipSet('.chip-set')
    expect(bySelector._element).toEqual(el)

    const byElement = new ChipSet(el)
    expect(byElement._element).toEqual(el)
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(ChipSet.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(ChipSet.DATA_KEY).toEqual('coreui.chip-set')
    })
  })

  describe('Default', () => {
    it('should return default configuration', () => {
      expect(ChipSet.Default).toEqual(jasmine.objectContaining({
        disabled: false,
        removable: false
      }))
      expect(ChipSet.Default).not.toEqual(jasmine.objectContaining({ selectable: false }))
      expect(Object.keys(ChipSet.Default)).not.toContain('filter')
      expect(Object.keys(ChipSet.Default)).not.toContain('selectionMode')
    })
  })

  describe('DefaultType', () => {
    it('should return default type configuration', () => {
      expect(ChipSet.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('constructor', () => {
    it('should instantiate each child chip', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ChipSet(el)

      for (const chip of el.querySelectorAll('.chip')) {
        expect(Chip.getInstance(chip)).not.toBeNull()
      }
    })

    it('should take over a chip the page set up, which then follows the set', () => {
      const el = setMarkup()
      const firstChip = el.querySelector('.chip')
      const chip = new Chip(firstChip, { selectable: true })

      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      expect(Chip.getInstance(firstChip)).not.toEqual(chip)
      expect(firstChip.getAttribute('role')).toEqual('gridcell')
      expect(firstChip.hasAttribute('aria-pressed')).toBeFalse()
      expect(firstChip.closest('.chip-row')).not.toBeNull()
    })

    it('should let a chip opt out of a set-level option via its own data attribute', () => {
      fixtureEl.innerHTML = [
        '<div class="chip-set">',
        '  <span class="chip">First</span>',
        '  <span class="chip" data-coreui-removable="false">Second</span>',
        '</div>'
      ].join('')

      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      expect(chips[0].querySelector('.chip-remove')).not.toBeNull()
      expect(chips[1].querySelector('.chip-remove')).toBeNull()
    })

    it('should keep sanitizing a chip whose data attributes turn the sanitizer off', () => {
      fixtureEl.innerHTML = [
        '<div class="chip-set">',
        '  <span class="chip" data-coreui-sanitize="false" data-coreui-remove-icon=\'<img src="data:," onerror="this.dataset.ran = 1">\'>First</span>',
        '</div>'
      ].join('')

      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      expect(el.querySelector('.chip-remove img').hasAttribute('onerror')).toBeFalse()
    })
  })

  describe('keyboard navigation', () => {
    it('should focus previous chip on ArrowLeft', () => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[1].focus()
      chips[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))

      expect(document.activeElement).toEqual(chips[0])
    })

    it('should focus next chip on ArrowRight', () => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))

      expect(document.activeElement).toEqual(chips[1])
    })

    it('should not move focus past the last chip on ArrowRight', () => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[1].focus()
      chips[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))

      expect(document.activeElement).toEqual(chips[1])
    })

    it('should mirror arrow keys in RTL', () => {
      document.documentElement.dir = 'rtl'

      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      // In RTL, ArrowLeft moves to the next chip.
      chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
      expect(document.activeElement).toEqual(chips[1])

      chips[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      expect(document.activeElement).toEqual(chips[0])

      document.documentElement.dir = ''
    })

    it('should mirror arrow keys by the direction of the chip set, not of the document', () => {
      const el = setMarkup(['First', 'Second'], ' dir="rtl"')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))

      expect(document.activeElement).toEqual(chips[1])
    })

    it('should focus first chip on Home key', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[2].focus()
      chips[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))

      expect(document.activeElement).toEqual(chips[0])
    })

    it('should focus last chip on End key', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))

      expect(document.activeElement).toEqual(chips[2])
    })

    it('should skip disabled chips when navigating', () => {
      fixtureEl.innerHTML = [
        '<div class="chip-set">',
        '  <span class="chip">First</span>',
        '  <span class="chip" data-coreui-disabled="true">Second</span>',
        '  <span class="chip">Third</span>',
        '</div>'
      ].join('')

      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      chips[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))

      expect(document.activeElement).toEqual(chips[2])
    })
  })

  describe('multi-select keyboard', () => {
    const keydown = (chip, key, options = {}) => {
      chip.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...options }))
    }

    it('should move focus to the chip matching the typed characters', () => {
      const el = setMarkup(['Alpha', 'Beta', 'Gamma'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      keydown(chips[0], 'g')

      expect(document.activeElement).toEqual(chips[2])
    })

    it('should match the typed characters with the label, not the value', () => {
      fixtureEl.innerHTML = `
        <div class="chip-set">
          <span class="chip" data-coreui-chip-value="pl">Poland</span>
          <span class="chip" data-coreui-chip-value="x1"><span aria-hidden="true">ES</span> Spain</span>
        </div>`
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      keydown(chips[0], 'x')
      expect(document.activeElement).toEqual(chips[0])

      keydown(chips[0], 's')
      expect(document.activeElement).toEqual(chips[1])
    })

    it('should move focus to the chip matching the typed characters inside a shadow root', () => {
      const el = setMarkup(['Apple', 'Banana', 'Apricot'])
      const host = document.createElement('div')
      fixtureEl.append(host)
      const root = host.attachShadow({ mode: 'open' })
      root.append(el)
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      keydown(chips[0], 'a')

      expect(root.activeElement).toEqual(chips[2])
    })

    it('should not move focus when typeahead is off', () => {
      const el = setMarkup(['Alpha', 'Beta', 'Gamma'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true, typeahead: false })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      keydown(chips[0], 'g')

      expect(document.activeElement).toEqual(chips[0])
    })

    it('should start the typeahead again after a character that matches nothing', () => {
      const el = setMarkup(['Alpha', 'Beta', 'Gamma'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      keydown(chips[0], 'z')
      keydown(chips[0], 'g')

      expect(document.activeElement).toEqual(chips[2])
    })

    it('should end the typeahead on an arrow key', () => {
      const el = setMarkup(['Apple', 'Banana', 'Cherry'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[0].focus()
      keydown(document.activeElement, 'a')
      keydown(document.activeElement, 'ArrowRight')
      keydown(document.activeElement, 'c')

      expect(document.activeElement).toEqual(chips[2])
    })

    it('should leave a shortcut out of the typeahead', () => {
      for (const init of [{ ctrlKey: true }, { metaKey: true }]) {
        const el = setMarkup(['Alpha', 'Beta', 'Gamma'])
        const chipSet = new ChipSet(el, { removable: true })

        const chips = el.querySelectorAll('.chip')
        chips[0].focus()
        chips[0].dispatchEvent(new KeyboardEvent('keydown', {
          key: 'g', bubbles: true, cancelable: true, ...init
        }))

        expect(document.activeElement).withContext(JSON.stringify(init)).toEqual(chips[0])

        chipSet.dispose()
      }
    })
  })

  describe('removal', () => {
    it.each([
      ['a {label} template', 'Usuń {label}', 'Usuń First'],
      ['a function', label => `${label} entfernen`, 'First entfernen']
    ])('should name the remove buttons with %s', (_, ariaRemoveLabel, expected) => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true, ariaRemoveLabel })

      expect(el.querySelector('.chip-remove').getAttribute('aria-label')).toEqual(expected)
    })

    it('should keep a chip that cannot be removed in the focus order after a removal', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip">First</span><span class="chip" data-coreui-removable="false">Fixed</span><span class="chip">Last</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })
      const [first, fixed, last] = el.querySelectorAll('.chip')

      first.focus()
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))

      expect(fixed.hasAttribute('data-coreui-chip-focusable')).toBeTrue()
      expect(fixed.querySelector('.chip-remove')).toBeNull()
      expect(document.activeElement).toEqual(fixed)
      expect(last.isConnected).toBeTrue()
    })

    it('should keep a real named button out of the tab order in a removable set', () => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      const control = chip.querySelector('.chip-remove')

      expect(control.tagName).toEqual('BUTTON')
      expect(control.getAttribute('aria-label')).toEqual('Remove First')
      expect(control.getAttribute('tabindex')).toEqual('-1')
      expect(control.hasAttribute('aria-hidden')).toBeFalse()
    })

    it('should move focus to the next chip after removing a focused chip', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[1].focus()
      chips[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      const remaining = el.querySelectorAll('.chip')
      expect(remaining).toHaveSize(2)
      expect(document.activeElement).toEqual(remaining[1])
      expect(remaining[1].textContent).toContain('Third')
    })

    it('should move focus to the previous chip after removing the last chip', () => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[1].focus()
      chips[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      const remaining = el.querySelectorAll('.chip')
      expect(remaining).toHaveSize(1)
      expect(document.activeElement).toEqual(remaining[0])
    })

    it('should move focus to the set after removing its only chip', () => {
      const el = setMarkup(['First'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(el.querySelectorAll('.chip')).toHaveSize(0)
      expect(document.activeElement).toEqual(el)
      expect(el.getAttribute('tabindex')).toEqual('-1')
    })

    it('should drop the tabindex it gave the set once focus leaves it', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip">First</span></div><button type="button">Next</button>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
      fixtureEl.querySelector('button').focus()

      expect(el.hasAttribute('tabindex')).toBeFalse()
    })

    it('should keep a tabindex the page gave the set', () => {
      const el = setMarkup(['First'], ' tabindex="0"')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(document.activeElement).toEqual(el)

      el.blur()

      expect(el.getAttribute('tabindex')).toEqual('0')
    })

    it('should keep the tabindex while the set still holds focus', () => {
      const el = setMarkup(['First'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
      el.dispatchEvent(new FocusEvent('blur'))

      expect(document.activeElement).toEqual(el)
      expect(el.getAttribute('tabindex')).toEqual('-1')
    })

    it('should not leave a tabindex on a set that cannot take focus', () => {
      const el = setMarkup(['First'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      chip.focus()
      el.focus = () => {}
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(el.hasAttribute('tabindex')).toBeFalse()
    })

    it('should move focus to the set once only disabled chips are left', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip">First</span><span class="chip" data-coreui-disabled="true">Second</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(document.activeElement).toEqual(el)
    })

    it('should move focus to the next chip after its remove button is clicked', () => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const button = el.querySelector('.chip .chip-remove')
      button.focus()
      button.click()

      expect(document.activeElement).toEqual(el.querySelector('.chip'))
      expect(el.querySelector('.chip').textContent).toContain('Second')
    })

    it('should move focus to the next chip inside a shadow root', () => {
      fixtureEl.innerHTML = '<div></div>'
      const host = fixtureEl.querySelector('div')
      const shadowRoot = host.attachShadow({ mode: 'open' })
      shadowRoot.innerHTML = '<div class="chip-set"><span class="chip">First</span><span class="chip">Second</span></div>'
      const el = shadowRoot.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(shadowRoot.activeElement).toEqual(el.querySelector('.chip'))
    })

    it('should leave focus on another chip when a chip is removed from elsewhere', () => {
      const el = setMarkup()
      const chipSet = new ChipSet(el, { removable: true })

      const chips = el.querySelectorAll('.chip')
      chips[1].focus()
      chipSet.remove('First')

      expect(document.activeElement).toEqual(chips[1])
    })

    it('should leave focus alone when nothing had it', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })

      document.activeElement.blur()
      chipSet.remove('First')

      expect(document.activeElement).toEqual(document.body)
      expect(el.hasAttribute('tabindex')).toBeFalse()
    })

    it('should leave focus where it is when a chip is removed from elsewhere', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip">First</span><span class="chip">Second</span></div><input type="text">'
      const el = fixtureEl.querySelector('.chip-set')
      const chipSet = new ChipSet(el, { removable: true })
      const input = fixtureEl.querySelector('input')

      input.focus()
      chipSet.remove('First')
      chipSet.remove('Second')

      expect(document.activeElement).toEqual(input)
      expect(el.hasAttribute('tabindex')).toBeFalse()
    })

    it('should emit a cancelable remove.coreui.chip-set with the chip and value', () => {
      const el = setMarkup(['First', 'Second'], ' data-coreui-removable="true"')
      const chipSet = new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      const spy = jasmine.createSpy('remove')
      el.addEventListener('remove.coreui.chip-set', spy)

      chipSet.remove('First')

      expect(spy).toHaveBeenCalled()
      const event = spy.calls.mostRecent().args[0]
      expect(event.value).toEqual('First')
      expect(event.chip).toEqual(chip)
    })

    it('should not remove the chip when remove.coreui.chip-set is prevented', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })

      el.addEventListener('remove.coreui.chip-set', event => event.preventDefault())

      chipSet.remove('First')

      expect(el.querySelectorAll('.chip')).toHaveSize(1)
    })

    it('should emit remove.coreui.chip-set once for each chip remove() takes', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })
      const removals = []

      el.addEventListener('remove.coreui.chip-set', event => removals.push([event.value, event.chip.isConnected]))
      chipSet.remove('First')
      chipSet.remove(el.querySelector('.chip'))

      expect(removals).toEqual([['First', true], ['Second', true]])
      expect(chipSet.getValues()).toEqual([])
    })

    it.each([
      ['the remove button', chip => chip.querySelector('.chip-remove').click()],
      ['Backspace', chip => chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }))],
      ['Delete', chip => chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))]
    ])('should emit remove.coreui.chip-set before a removal by %s and keep the chip when it is prevented', (_, act) => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })
      const chip = el.querySelector('.chip')
      const removals = []
      const changes = []

      el.addEventListener('remove.coreui.chip-set', event => {
        removals.push([event.value, event.chip])
        event.preventDefault()
      })
      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      chip.focus()
      act(chip)

      expect(removals).toEqual([['First', chip]])
      expect(chip.isConnected).toBeTrue()
      expect(document.activeElement).toEqual(chip)
      expect(chipSet.getValues()).toEqual(['First', 'Second'])
      expect(changes).toEqual([])
    })

    it('should remove a chip by its button once remove.coreui.chip-set lets it go', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })
      const [first, second] = el.querySelectorAll('.chip')
      const removals = []

      el.addEventListener('remove.coreui.chip-set', event => removals.push(event.value))
      first.focus()
      first.querySelector('.chip-remove').click()

      expect(removals).toEqual(['First'])
      expect(first.isConnected).toBeFalse()
      expect(document.activeElement).toEqual(second)
      expect(chipSet.getValues()).toEqual(['Second'])
    })
  })

  describe('chip management', () => {
    it('should append a chip element with add', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el)

      const chip = document.createElement('span')
      chip.className = 'chip'
      chip.textContent = 'Second'

      const returned = chipSet.add(chip)

      expect(returned).toEqual(chip)
      expect(el.querySelectorAll('.chip')).toHaveSize(2)
      expect(Chip.getInstance(chip)).not.toBeNull()
    })

    it('should create and append a chip from a label with add', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el)

      const chip = chipSet.add('Second')

      expect(chip.textContent).toContain('Second')
      expect(chip.dataset.coreuiChipValue).toEqual('Second')
      expect(el.querySelectorAll('.chip')).toHaveSize(2)
    })

    it('should emit a cancelable add.coreui.chip-set before adding', () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el)

      el.addEventListener('add.coreui.chip-set', event => event.preventDefault())

      expect(chipSet.add('Nope')).toBeNull()
      expect(el.querySelectorAll('.chip')).toHaveSize(0)
    })

    it('should remove a single chip with remove', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })

      chipSet.remove(el.querySelector('.chip'))

      expect(el.querySelectorAll('.chip')).toHaveSize(1)
    })

    it('should remove every chip with clear', () => {
      const el = setMarkup()
      const chipSet = new ChipSet(el, { removable: true })

      chipSet.clear()

      expect(el.querySelectorAll('.chip')).toHaveSize(0)
    })

    it('should report clear once, after every chip is gone, and each removal on its own', () => {
      const el = setMarkup(['First', 'Second', 'Third'])
      const chipSet = new ChipSet(el, { removable: true })
      const changes = []
      const removals = []

      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      el.addEventListener('remove.coreui.chip-set', event => removals.push(event.value))
      chipSet.clear()

      expect(changes).toEqual([[]])
      expect(removals).toEqual(['First', 'Second', 'Third'])
    })

    it('should report clear once with the chip a listener kept', () => {
      const el = setMarkup(['First', 'Second', 'Third'])
      const chipSet = new ChipSet(el, { removable: true })
      const changes = []

      el.addEventListener('remove.coreui.chip-set', event => {
        if (event.value === 'Second') {
          event.preventDefault()
        }
      })
      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      chipSet.clear()

      expect(changes).toEqual([['Second']])
    })

    it('should not report clear when a listener keeps every chip', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })
      const changes = []

      el.addEventListener('remove.coreui.chip-set', event => event.preventDefault())
      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      chipSet.clear()

      expect(el.querySelectorAll('.chip')).toHaveSize(2)
      expect(changes).toEqual([])
    })

    it('should report only the change of a chip a listener adds while it keeps every chip', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })
      const changes = []
      let added = false

      el.addEventListener('remove.coreui.chip-set', event => {
        event.preventDefault()

        if (!added) {
          added = true
          chipSet.add('Third')
        }
      })
      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      chipSet.clear()

      expect(changes).toEqual([['First', 'Second', 'Third']])
    })

    it('should not report clear when nothing is removed', () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el, { removable: true })
      const changes = []

      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      chipSet.clear()

      expect(changes).toEqual([])
    })

    it('should report a chip a listener removes or adds during clear with the clear, once', () => {
      const el = setMarkup(['First', 'Second', 'Third'])
      const chipSet = new ChipSet(el, { removable: true })
      const changes = []

      el.addEventListener('remove.coreui.chip-set', event => {
        if (event.value === 'First') {
          chipSet.remove('Third')
          chipSet.add('Fourth')
        }
      })
      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      chipSet.clear()

      expect(changes).toEqual([['Fourth']])
    })

    it('should report the chips removed before a removal throws', () => {
      const el = setMarkup(['First', 'Second', 'Third'])
      const chipSet = new ChipSet(el, { removable: true })
      const remove = chipSet.remove.bind(chipSet)
      const changes = []
      let calls = 0

      spyOn(chipSet, 'remove').and.callFake(chip => {
        calls++

        if (calls === 3) {
          throw new Error('stop')
        }

        return remove(chip)
      })
      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))

      expect(() => chipSet.clear()).toThrowError('stop')
      expect(changes).toEqual([['Third']])
    })

    it('should report a removal after clear on its own again', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })
      const changes = []

      chipSet.clear()
      chipSet.add('Third')
      chipSet.add('Fourth')
      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      chipSet.remove('Third')

      expect(changes).toEqual([['Fourth']])
    })
  })

  describe('values', () => {
    it('should expose chip values with getValues', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el)

      expect(chipSet.getValues()).toEqual(['First', 'Second'])
    })

    it('should track values when adding and removing chips', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })

      chipSet.add('Second')
      expect(chipSet.getValues()).toEqual(['First', 'Second'])

      chipSet.remove('First')
      expect(chipSet.getValues()).toEqual(['Second'])
    })

    it('should allow duplicate values by default', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el)

      chipSet.add('First')
      expect(chipSet.getValues()).toEqual(['First', 'First'])
    })

    it('should remove the given chip from the values when an earlier one repeats it', () => {
      const el = setMarkup(['a', 'b', 'a'])
      const chipSet = new ChipSet(el, { removable: true })
      const chips = el.querySelectorAll('.chip')

      chipSet.remove(chips[2])
      expect(chipSet.getValues()).toEqual(['a', 'b'])

      chipSet.add('a')
      chips[0].querySelector('.chip-remove').click()
      expect(chipSet.getValues()).toEqual(['b', 'a'])
    })

    it('should move the tab stop to the neighbor when the chip holding it is removed without focus', () => {
      const el = setMarkup(['a', 'b', 'c'])
      const chipSet = new ChipSet(el, { removable: true })
      const tabIndexes = () => [...el.querySelectorAll('.chip')].map(chip => chip.tabIndex)

      chipSet.remove('a')
      expect(tabIndexes()).toEqual([0, -1])

      chipSet.remove('b')
      expect(tabIndexes()).toEqual([0])
    })

    it('should move its own chip to the end when an earlier one repeats it', () => {
      const el = setMarkup(['a', 'b', 'a', 'c'])
      const chipSet = new ChipSet(el)

      chipSet.add(el.querySelectorAll('.chip')[2])
      expect(chipSet.getValues()).toEqual(['a', 'b', 'c', 'a'])
    })

    it('should reject duplicate values when unique is set', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { unique: true })

      expect(chipSet.add('First')).toBeNull()
      expect(chipSet.getValues()).toEqual(['First'])
    })

    it('should reject chips beyond maxChips', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { maxChips: 1 })

      expect(chipSet.add('Second')).toBeNull()
      expect(chipSet.getValues()).toEqual(['First'])
    })

    it('should emit change.coreui.chip-set with the value on add', () => {
      return new Promise(resolve => {
        const el = setMarkup(['First'])
        const chipSet = new ChipSet(el)

        el.addEventListener('change.coreui.chip-set', event => {
          expect(event.value).toEqual(['First', 'Second'])
          resolve()
        })

        chipSet.add('Second')
      })
    })

    it('should emit change.coreui.chip-set with the value on remove', () => {
      return new Promise(resolve => {
        const el = setMarkup(['First', 'Second'])
        const chipSet = new ChipSet(el)

        el.addEventListener('change.coreui.chip-set', event => {
          expect(event.value).toEqual(['First'])
          resolve()
        })

        chipSet.remove('Second')
      })
    })
  })

  describe('data-api', () => {
    it('should take over chips that start with their own data attribute', () => {
      fixtureEl.innerHTML = '<div class="chip-set" data-coreui-chip-set data-coreui-removable="true"><span class="chip" data-coreui-chip data-coreui-removable="true">First</span><span class="chip" data-coreui-chip data-coreui-removable="true">Second</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      const [first, second] = el.querySelectorAll('.chip')

      document.dispatchEvent(new Event('DOMContentLoaded'))

      expect(el.getAttribute('role')).toEqual('grid')
      expect(first.getAttribute('role')).toEqual('gridcell')
      expect(first.getAttribute('tabindex')).toEqual('0')
      expect(second.getAttribute('tabindex')).toEqual('-1')
      expect(first.querySelector('.chip-remove').getAttribute('tabindex')).toEqual('-1')
    })

    it('should initialize chip set via data attribute', () => {
      const el = setMarkup(['First'], ' data-coreui-chip-set')

      document.dispatchEvent(new Event('DOMContentLoaded'))

      expect(ChipSet.getInstance(el)).not.toBeNull()
    })
  })

  describe('dispose', () => {
    it('should dispose a chip set and stop handling navigation', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })

      expect(ChipSet.getInstance(el)).not.toBeNull()

      chipSet.dispose()

      expect(ChipSet.getInstance(el)).toBeNull()

      const chips = el.querySelectorAll('.chip')
      chips[1].tabIndex = 0
      chips[1].focus()
      chips[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))

      expect(document.activeElement).toEqual(chips[1])
    })

    it('should dispose the chips it set up', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })

      chipSet.dispose()

      for (const chip of el.querySelectorAll('.chip')) {
        expect(Chip.getInstance(chip)).toBeNull()
        expect(chip.querySelector('.chip-remove')).toBeNull()
      }
    })

    it('should dispose a chip it took over from the page', () => {
      const el = setMarkup(['First', 'Second'])
      const [first] = el.querySelectorAll('.chip')
      // eslint-disable-next-line no-new
      new Chip(first, { removable: true })
      const chipSet = new ChipSet(el, { removable: true })

      chipSet.dispose()

      expect(Chip.getInstance(first)).toBeNull()
      expect(first.querySelector('.chip-remove')).toBeNull()
    })

    it('should keep the chips added with add() in the document', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })
      const added = chipSet.add('Second')

      chipSet.dispose()

      expect(added.isConnected).toBeTrue()
      expect(Chip.getInstance(added)).toBeNull()
    })

    it('should apply the new configuration to its chips after a re-initialization', () => {
      const el = setMarkup(['First', 'Second'])

      new ChipSet(el, { removable: true }).dispose()
      ChipSet.getOrCreateInstance(el, { removable: false })

      const [first] = el.querySelectorAll('.chip')
      first.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Delete' }))

      expect(el.querySelector('.chip-remove')).toBeNull()
      expect(first.isConnected).toBeTrue()
    })

    it('should leave a chip instance the page created again after the set', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })
      const [first] = el.querySelectorAll('.chip')
      const ownChip = new Chip(first, { removable: true })

      chipSet.dispose()

      expect(Chip.getInstance(first)).toEqual(ownChip)
      expect(first.querySelector('.chip-remove')).not.toBeNull()
    })

    it('should leave a chip that moved to another set', () => {
      fixtureEl.innerHTML = [
        '<div class="chip-set" id="source"><span class="chip">First</span></div>',
        '<div class="chip-set" id="target"></div>'
      ].join('')

      const source = new ChipSet('#source', { removable: true })
      const target = new ChipSet('#target', { removable: true })
      const chip = fixtureEl.querySelector('.chip')

      target.add(chip)
      source.dispose()

      expect(Chip.getInstance(chip)).not.toBeNull()
      expect(chip.querySelector('.chip-remove')).not.toBeNull()
    })

    it('should forget a chip once it is removed', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })
      const [first] = el.querySelectorAll('.chip')

      chipSet.remove(first)

      expect(chipSet._ownedChips.has(first)).toBeFalse()
    })

    it('should leave its roles to the next instance, which writes them from its own options', () => {
      const el = setMarkup(['First', 'Second'])

      new ChipSet(el, { removable: true }).dispose()
      ChipSet.getOrCreateInstance(el, { removable: false })

      expect(el.getAttribute('role')).toEqual('list')
      expect(el.querySelector('.chip-row')).toBeNull()

      for (const chip of el.querySelectorAll('.chip')) {
        expect(chip.getAttribute('role')).toEqual('listitem')
        expect(chip.hasAttribute('tabindex')).toBeFalse()
      }
    })
    it('should drop the tabindex it added to hold focus once the focus leaves, also after dispose', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip">First</span></div><button type="button">Next</button>'
      const el = fixtureEl.querySelector('.chip-set')
      const chipSet = new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(document.activeElement).toEqual(el)
      expect(el.getAttribute('tabindex')).toEqual('-1')

      chipSet.dispose()

      expect(document.activeElement).toEqual(el)
      expect(el.getAttribute('tabindex')).toEqual('-1')

      fixtureEl.querySelector('button').focus()

      expect(el.hasAttribute('tabindex')).toBeFalse()
    })
    it('should do nothing on a second dispose', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })

      chipSet.dispose()

      expect(() => chipSet.dispose()).not.toThrow()
    })
  })

  describe('jQueryInterface', () => {
    it('should create a chip set instance', () => {
      const el = setMarkup(['First'])

      jQueryMock.fn.chipSet = ChipSet.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.chipSet.call(jQueryMock)

      expect(ChipSet.getInstance(el)).not.toBeNull()
    })

    it('should leave the chip set in the document when the method takes no arguments', () => {
      const el = setMarkup(['First'])

      jQueryMock.fn.chipSet = ChipSet.jQueryInterface
      jQueryMock.elements = [el]

      expect(() => jQueryMock.fn.chipSet.call(jQueryMock, 'remove')).toThrowError(TypeError)
      expect(el.isConnected).toBeTrue()
    })

    it('should pass the arguments to the method', () => {
      const el = setMarkup(['First'])

      jQueryMock.fn.chipSet = ChipSet.jQueryInterface
      jQueryMock.elements = [el]

      const instance = ChipSet.getOrCreateInstance(el)
      const spy = spyOn(instance, 'remove')

      jQueryMock.fn.chipSet.call(jQueryMock, 'remove', 'First')

      expect(spy).toHaveBeenCalledWith('First')
      instance.dispose()
    })

    it('should call a method via jQueryInterface', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })
      const spy = spyOn(chipSet, 'clear')

      jQueryMock.fn.chipSet = ChipSet.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.chipSet.call(jQueryMock, 'clear')

      expect(spy).toHaveBeenCalled()
    })

    it('should throw an error on undefined method', () => {
      const el = setMarkup(['First'])
      const action = 'undefinedMethod'

      jQueryMock.fn.chipSet = ChipSet.jQueryInterface
      jQueryMock.elements = [el]

      expect(() => {
        jQueryMock.fn.chipSet.call(jQueryMock, action)
      }).toThrowError(TypeError, `No method named "${action}"`)
    })
  })

  describe('disabled', () => {
    it('should not add a chip when the set is disabled', () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el, { disabled: true })

      expect(chipSet.add('Nope')).toBeNull()
      expect(el.querySelectorAll('.chip')).toHaveSize(0)
    })

    it('should not remove a chip when the set is disabled', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { disabled: true, removable: true })

      expect(chipSet.remove('First')).toBeFalse()
      expect(el.querySelectorAll('.chip')).toHaveSize(1)
    })

    it('should remove a chip that has no instance via its value', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el)

      const raw = document.createElement('span')
      raw.className = 'chip'
      raw.textContent = 'Manual'
      el.append(raw)

      chipSet.remove('Manual')

      expect(el.querySelector('.chip').textContent).toContain('First')
    })
  })

  describe('accessibility roles', () => {
    it('should write the roles of the set and its chips from its options over the markup', () => {
      fixtureEl.innerHTML = '<div class="chip-set" role="group"><span class="chip" role="button">First</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el)

      expect(el.getAttribute('role')).toEqual('list')
      expect(el.querySelector('.chip').getAttribute('role')).toEqual('listitem')
    })

    it('should expose a static set as a list of items that take no focus', () => {
      const el = setMarkup(['First'])
      // eslint-disable-next-line no-new
      new ChipSet(el)

      expect(el.getAttribute('role')).toEqual('list')
      expect(el.querySelector('.chip').getAttribute('role')).toEqual('listitem')
      expect(el.querySelector('.chip').hasAttribute('tabindex')).toBeFalse()
    })

    it('should give an empty static set no role', () => {
      const el = setMarkup([])
      // eslint-disable-next-line no-new
      new ChipSet(el)

      expect(el.hasAttribute('role')).toBeFalse()
    })

    it('should expose a removable set as a grid of rows holding focusable cells', () => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      expect(el.getAttribute('role')).toEqual('grid')

      for (const chip of el.querySelectorAll('.chip')) {
        expect(chip.getAttribute('role')).toEqual('gridcell')
        expect(chip.parentElement.getAttribute('role')).toEqual('row')
        expect(chip.parentElement.classList.contains('chip-row')).toBeTrue()
        expect(chip.hasAttribute('data-coreui-chip-focusable')).toBeTrue()
      }
    })

    it('should make the first chip added to an empty removable set a cell of a grid', () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el, { removable: true })

      expect(el.getAttribute('role')).toEqual('group')

      const chip = chipSet.add('Fresh')

      expect(el.getAttribute('role')).toEqual('grid')
      expect(chip.getAttribute('role')).toEqual('gridcell')
      expect(chip.parentElement.getAttribute('role')).toEqual('row')
    })

    it('should turn a grid with nothing left to focus into a group before focus moves to it', () => {
      const el = setMarkup(['First'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })
      let roleAtFocus = null

      el.addEventListener('focusin', event => {
        if (event.target === el) {
          roleAtFocus = el.getAttribute('role')
        }
      })

      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))

      expect(roleAtFocus).toEqual('group')
      expect(el.getAttribute('role')).toEqual('group')
      expect(el.querySelector('.chip-row')).toBeNull()
    })

    it('should turn a grid into a group when code removes its last chip', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })

      chipSet.remove('First')

      expect(el.getAttribute('role')).toEqual('group')
    })

    it('should treat a set of only disabled chips as a group with plain chips', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip" data-coreui-disabled="true">First</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      expect(el.getAttribute('role')).toEqual('group')
      expect(el.querySelector('.chip').hasAttribute('role')).toBeFalse()
      expect(el.querySelector('.chip-row').hasAttribute('role')).toBeFalse()
    })

    it('should leave the name of a chip to its content', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip"><img alt="Jan" src="data:,">Kowalski</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')

      expect(chip.hasAttribute('aria-label')).toBeFalse()
      expect(chip.querySelector('img')).not.toBeNull()
    })

    it('should unwrap its rows on dispose', () => {
      const el = setMarkup(['First'])
      const chip = el.querySelector('.chip')

      new ChipSet(el, { removable: true }).dispose()

      expect(chip.parentElement).toEqual(el)
      expect(el.querySelector('.chip-row')).toBeNull()
      expect(chip.hasAttribute('role')).toBeFalse()
    })

    it('should take the row away with a removed chip', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el, { removable: true })

      chipSet.remove('First')

      expect(el.querySelectorAll('.chip-row')).toHaveSize(1)
    })

    it('should take the row away with a chip removed by value before it has an instance', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })
      const raw = document.createElement('span')

      raw.className = 'chip'
      raw.textContent = 'Manual'
      el.append(raw)
      chipSet.add(raw)
      Chip.getInstance(raw).dispose()
      chipSet.remove('Manual')

      expect(el.querySelectorAll('.chip-row')).toHaveSize(1)
    })

    it('should ask remove.coreui.chip-set before removing a chip that has no instance', () => {
      const el = setMarkup(['First'])
      const chipSet = new ChipSet(el, { removable: true })
      const raw = document.createElement('span')
      const removals = []

      raw.className = 'chip'
      raw.textContent = 'Manual'
      el.append(raw)
      chipSet.add(raw)
      Chip.getInstance(raw).dispose()
      el.addEventListener('remove.coreui.chip-set', event => {
        removals.push(event.value)
        event.preventDefault()
      })

      expect(chipSet.remove('Manual')).toBeFalse()
      expect(removals).toEqual(['Manual'])
      expect(raw.isConnected).toBeTrue()
      expect(chipSet.getValues()).toEqual(['First', 'Manual'])
    })

    it('should ignore a removable attribute on a chip of a static set', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip" data-coreui-removable="true">First</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el)

      expect(el.querySelector('.chip-remove')).toBeNull()
      expect(el.querySelector('.chip').hasAttribute('tabindex')).toBeFalse()
    })

    it('should ignore the selection attributes of a chip in a set', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><span class="chip" data-coreui-selectable="true" data-coreui-filter="true" data-coreui-selected="true">First</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const chip = el.querySelector('.chip')

      chip.click()

      expect(chip.hasAttribute('aria-pressed')).toBeFalse()
      expect(chip.classList.contains('active')).toBeFalse()
      expect(chip.querySelector('.chip-check')).toBeNull()
    })

    it('should move between the chips of a grid with the up and down keys', () => {
      const el = setMarkup(['First', 'Second'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      const [first, second] = el.querySelectorAll('.chip')

      first.focus()
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))

      expect(document.activeElement).toEqual(second)

      second.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))

      expect(document.activeElement).toEqual(first)
    })

    it('should count a press on the remove button as focus in the chip', () => {
      fixtureEl.innerHTML = '<input type="text"><div class="chip-set"><span class="chip">First</span><span class="chip">Second</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      document.activeElement.blur()
      el.querySelector('.chip-remove').click()

      expect(document.activeElement).toEqual(el.querySelector('.chip'))
      expect(document.activeElement.textContent).toContain('Second')
    })

    it('should take the cell state off the chips of a set no chip can take focus in', () => {
      const el = setMarkup(['First'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { disabled: true, removable: true })

      expect(el.getAttribute('role')).toBe('group')
      expect(el.querySelector('.chip').hasAttribute('role')).toBeFalse()
      expect(el.querySelector('.chip').hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should write aria-disabled on the host of a disabled removable set', () => {
      const el = setMarkup(['First'])
      // eslint-disable-next-line no-new
      new ChipSet(el, { disabled: true, removable: true })

      expect(el.getAttribute('aria-disabled')).toEqual('true')
    })

    it('should keep a link chip a link in a static set, with the list item on its row', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><a class="chip" href="#x">First</a></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el)
      const chip = el.querySelector('.chip')

      expect(chip.hasAttribute('role')).toBeFalse()
      expect(chip.parentElement.classList.contains('chip-row')).toBeTrue()
      expect(chip.parentElement.getAttribute('role')).toEqual('listitem')
    })

    it('should give a link chip in a removable set no cell and no row', () => {
      fixtureEl.innerHTML = '<div class="chip-set"><a class="chip" href="#x">First</a><span class="chip">Second</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })
      const chip = el.querySelector('a.chip')

      expect(chip.hasAttribute('role')).toBeFalse()
      expect(chip.closest('.chip-row')).toBeNull()
      expect(el.querySelector('span.chip').getAttribute('role')).toEqual('gridcell')
    })

    it('should adopt a chip from another set, leave no empty row and keep removing', () => {
      fixtureEl.innerHTML = '<div class="chip-set" id="a"><span class="chip">One</span><span class="chip">Two</span></div><div class="chip-set" id="b"></div>'
      const elementA = fixtureEl.querySelector('#a')
      const elementB = fixtureEl.querySelector('#b')
      const setA = new ChipSet(elementA, { removable: true })
      const setB = new ChipSet(elementB, { removable: true })
      const moved = elementA.querySelector('.chip')

      setB.add(moved)

      expect(moved.parentElement.getAttribute('role')).toEqual('row')
      expect(moved.parentElement.parentElement).toEqual(elementB)
      expect(elementA.querySelectorAll('.chip-row').length).toEqual(1)

      elementA.querySelector('.chip-remove').click()

      expect(setA.getValues()).not.toContain('Two')
    })

    it('should drop a chip that moved to another set from its values, in one change', () => {
      fixtureEl.innerHTML = '<div class="chip-set" id="a"><span class="chip">One</span><span class="chip">Two</span></div><div class="chip-set" id="b"></div>'
      const elementA = fixtureEl.querySelector('#a')
      const setA = new ChipSet(elementA)
      const setB = new ChipSet('#b')
      const changes = []

      elementA.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      setB.add(elementA.querySelector('.chip'))

      expect(setA.getValues()).toEqual(['Two'])
      expect(setB.getValues()).toEqual(['One'])
      expect(changes).toEqual([['Two']])
    })

    it('should move a chip added again to its own set to the end, with one value and one change', () => {
      const el = setMarkup(['First', 'Second'])
      const chipSet = new ChipSet(el)
      const changes = []

      el.addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      chipSet.add(el.querySelector('.chip'))

      expect(el.lastElementChild.textContent).toEqual('First')
      expect(chipSet.getValues()).toEqual(['Second', 'First'])
      expect(changes).toEqual([['Second', 'First']])
    })

    it('should tell the set a chip left only once the adopting set holds it', () => {
      fixtureEl.innerHTML = '<div class="chip-set" id="a"><span class="chip">One</span></div><div class="chip-set" id="b"></div>'
      const elementA = fixtureEl.querySelector('#a')
      // eslint-disable-next-line no-new
      new ChipSet(elementA, { removable: true })
      const setB = new ChipSet('#b', { removable: true })
      const seen = []

      elementA.addEventListener('change.coreui.chip-set', () => seen.push(setB.getValues()))
      setB.add(elementA.querySelector('.chip'))

      expect(seen).toEqual([['One']])
    })

    it('should leave the focus in another field when the remove button is pressed', () => {
      fixtureEl.innerHTML = '<input type="text"><div class="chip-set"><span class="chip">First</span><span class="chip">Second</span></div>'
      const el = fixtureEl.querySelector('.chip-set')
      const input = fixtureEl.querySelector('input')
      // eslint-disable-next-line no-new
      new ChipSet(el, { removable: true })

      input.focus()
      el.querySelector('.chip-remove').click()

      expect(document.activeElement).toEqual(input)
    })

    it('should keep one tab stop in a set and move it with the focus', () => {
      const el = setMarkup(['First', 'Second', 'Third'])
      const chipSet = new ChipSet(el, { removable: true })
      const tabStops = () => [...el.querySelectorAll('.chip')].map(chip => chip.getAttribute('tabindex'))

      expect(tabStops()).toEqual(['0', '-1', '-1'])

      el.querySelectorAll('.chip')[2].focus()

      expect(tabStops()).toEqual(['-1', '-1', '0'])

      chipSet.add('Fourth')

      expect(tabStops()).toEqual(['-1', '-1', '0', '-1'])
    })
  })

  describe('announcement', () => {
    const messages = () => [...document.querySelectorAll('[data-coreui-live-announcer] [aria-live="polite"] > *')].map(message => message.textContent)

    const removeAnnouncers = () => {
      for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
        announcer.remove()
      }
    }

    beforeEach(() => {
      removeAnnouncers()
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
    })

    afterEach(() => {
      vi.useRealTimers()
      removeAnnouncers()
    })

    const settle = async () => {
      await Promise.resolve()
      vi.advanceTimersByTime(100)
    }

    it('should announce added and removed chips through the live regions of the page', async () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el, { removable: true })
      await Promise.resolve()

      chipSet.add('Alpha')
      await settle()
      chipSet.remove('Alpha')
      await settle()

      expect(el.nextElementSibling).toBeNull()
      expect(el.querySelector('[role="status"], [role="log"], [role="alert"], [aria-live]')).toBeNull()
      expect(messages()).toEqual(['Alpha added', 'Alpha removed'])
    })

    it('should use the configured announcement labels', async () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el, {
        ariaAddedAnnouncement: 'dodano',
        ariaRemovedAnnouncement: 'usuni\u0119to'
      })
      await Promise.resolve()

      chipSet.add('Alfa')
      await settle()
      chipSet.remove('Alfa')
      await settle()

      expect(messages()).toEqual(['Alfa dodano', 'Alfa usuni\u0119to'])
    })

    it('should let a function word the whole announcement', async () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el, {
        ariaAddedAnnouncement: values => `Dodano: ${values.join(' i ')}`,
        ariaRemovedAnnouncement: values => `Usuni\u0119to ${values.length}`
      })
      await Promise.resolve()

      chipSet.add('Alfa')
      chipSet.add('Beta')
      await settle()
      chipSet.remove('Alfa')
      chipSet.remove('Beta')
      await settle()

      expect(messages()).toEqual(['Dodano: Alfa i Beta', 'Usuni\u0119to 2'])
    })

    it('should name the chips by their labels as they read at the change', async () => {
      const removed = vi.fn(labels => `${labels.join(' + ')} gone`)
      fixtureEl.innerHTML = `
        <div class="chip-set">
          <span class="chip" data-coreui-chip-value="pl">Poland</span>
          <span class="chip" data-coreui-chip-value="de">Germany</span>
          <span class="chip" data-coreui-chip-value="es">Spain</span>
        </div>`
      const el = fixtureEl.querySelector('.chip-set')
      const chipSet = new ChipSet(el, { removable: true, ariaRemovedAnnouncement: removed })
      await settle()

      el.querySelector('.chip').firstChild.data = 'Polska'
      const chip = document.createElement('span')
      chip.className = 'chip'
      chip.dataset.coreuiChipValue = 'fr'
      chip.textContent = 'France'
      chipSet.add(chip)
      await settle()
      chipSet.remove('pl')
      chipSet.remove('es')
      await settle()

      expect(removed.mock.calls).toEqual([[['Polska', 'Spain']]])
      expect(messages()).toEqual(['France added', 'Polska + Spain gone'])
    })

    it('should not announce chips added while it is set up', async () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el)

      chipSet.add('JavaScript')
      chipSet.add('TypeScript')
      await settle()

      expect(messages()).toEqual([])
    })

    it('should announce one change for the chips of one task, the net one', async () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el)
      chipSet.add('a')
      chipSet.add('b')
      await Promise.resolve()

      chipSet.clear()
      chipSet.add('a')
      chipSet.add('b')
      chipSet.add('c')
      await settle()

      chipSet.add('d')
      chipSet.add('e')
      await settle()

      expect(messages()).toEqual(['c added', 'd, e added'])
    })

    it('should name every chip removed in one task', async () => {
      const el = setMarkup(['a', 'b', 'c'])
      const chipSet = new ChipSet(el)
      await settle()

      chipSet.remove('a')
      chipSet.remove('c')
      await settle()

      expect(messages()).toEqual(['a, c removed'])
    })

    it('should stay silent while the set is hidden or out of the page', async () => {
      const el = setMarkup([])
      const chipSet = new ChipSet(el)
      await Promise.resolve()

      el.style.display = 'none'
      chipSet.add('Hidden')
      await settle()

      el.style.display = ''
      el.remove()
      chipSet.add('Detached')
      await settle()

      expect(messages()).toEqual([])
    })

    it('should announce in the modal dialog the set is slotted into', async () => {
      const el = setMarkup([])
      const host = document.createElement('div')
      fixtureEl.append(host)
      const dialog = document.createElement('dialog')
      dialog.append(document.createElement('slot'))
      host.attachShadow({ mode: 'open' }).append(dialog)
      host.append(el)
      const chipSet = new ChipSet(el)
      dialog.showModal()
      host.shadowRoot.activeElement?.blur()
      await Promise.resolve()

      try {
        chipSet.add('Alpha')
        await settle()

        expect(dialog.querySelector(':scope > [data-coreui-live-announcer] [aria-live="polite"]').textContent).toEqual('Alpha added')
        expect(messages()).toEqual([])
      } finally {
        dialog.close()
      }
    })

    it('should announce in the modal dialog around it, which the page cannot see into', async () => {
      const el = setMarkup([])
      const host = document.createElement('div')
      fixtureEl.append(host)
      const dialog = document.createElement('dialog')
      host.attachShadow({ mode: 'open' }).append(dialog)
      dialog.append(el)
      const chipSet = new ChipSet(el)
      dialog.showModal()
      await Promise.resolve()

      try {
        chipSet.add('Alpha')
        await settle()

        expect(dialog.querySelector(':scope > [data-coreui-live-announcer] [aria-live="polite"]').textContent).toEqual('Alpha added')
        expect(messages()).toEqual([])
      } finally {
        dialog.close()
      }
    })
  })
})
