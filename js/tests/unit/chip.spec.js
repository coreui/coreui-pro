import Chip from '../../src/chip.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

describe('Chip', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  it('should take care of element either passed as a CSS selector or DOM element', () => {
    fixtureEl.innerHTML = '<span class="chip">Tag</span>'

    const chipEl = fixtureEl.querySelector('.chip')
    const chipBySelector = new Chip('.chip')
    expect(chipBySelector._element).toEqual(chipEl)

    const chipByElement = new Chip(chipEl)
    expect(chipByElement._element).toEqual(chipEl)
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Chip.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Chip.DATA_KEY).toEqual('coreui.chip')
    })
  })

  describe('Default', () => {
    it('should return default configuration', () => {
      expect(Chip.Default).toEqual(jasmine.objectContaining({
        ariaRemoveLabel: 'Remove',
        disabled: false,
        removable: false,
        selectable: false,
        selected: false
      }))
    })
  })

  describe('DefaultType', () => {
    it('should return default type configuration', () => {
      expect(Chip.DefaultType).toEqual(jasmine.objectContaining({
        ariaRemoveLabel: '(string|function)',
        disabled: 'boolean',
        removable: 'boolean',
        selectable: 'boolean',
        selected: 'boolean'
      }))
    })
  })

  describe('constructor', () => {
    it('should keep a focused native chip in the tab order when it starts', () => {
      fixtureEl.innerHTML = '<button type="button" class="chip">Tag</button>'

      const chip = fixtureEl.querySelector('.chip')

      chip.focus()
      new Chip(chip) // eslint-disable-line no-new

      expect(chip.hasAttribute('tabindex')).toBeFalse()
    })

    it('should leave the disabled state to the option, not a class in the markup', () => {
      fixtureEl.innerHTML = '<span class="chip disabled">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      expect(chip._disabled).toBeFalse()
      expect(chipEl.classList.contains('disabled')).toBeFalse()
    })

    it('should take the initial selection from the selected option, not an active class in the markup', () => {
      fixtureEl.innerHTML = '<span class="chip active">Tag</span><span class="chip" data-coreui-selected="true">Tag</span>'

      const [fromClass, fromOption] = fixtureEl.querySelectorAll('.chip')
      const classChip = new Chip(fromClass, { selectable: true })
      const optionChip = new Chip(fromOption, { selectable: true })

      expect(classChip._selected).toBeFalse()
      expect(fromClass.classList.contains('active')).toBeFalse()
      expect(optionChip._selected).toBeTrue()
    })

    it('should initialize as disabled via data-coreui-config', () => {
      fixtureEl.innerHTML = '<span class="chip" data-coreui-config=\'{"disabled": true}\'>Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      expect(chip._disabled).toBeTrue()
    })

    it('should initialize as disabled via config', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { disabled: true })

      expect(chip._disabled).toBeTrue()
    })

    it('should initialize as selected via config', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true, selected: true })

      expect(chip._selected).toBeTrue()
    })

    it('should add tabindex when selectable', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { selectable: true })

      expect(chipEl.getAttribute('tabindex')).toEqual('0')
    })

    it('should leave the tab stop of a chip on its own to the remove button', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true })

      expect(chipEl.hasAttribute('tabindex')).toBeFalse()
      expect(chipEl.hasAttribute('data-coreui-chip-focusable')).toBeFalse()
      expect(chipEl.querySelector('.chip-remove').hasAttribute('tabindex')).toBeFalse()
    })

    it('should give a chip with an owner the focus and keep its button out of the tab order', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { owned: true, removable: true })

      expect(chipEl.getAttribute('tabindex')).toEqual('0')
      expect(chipEl.querySelector('.chip-remove').getAttribute('tabindex')).toEqual('-1')
    })

    it('should take a button the page wrote out of the tab order of a chip with an owner', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag<button type="button" class="chip-remove"></button></span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { owned: true, removable: true })

      expect(chipEl.querySelector('.chip-remove').getAttribute('tabindex')).toEqual('-1')
    })

    it.each([
      ['a button', '<button type="button" class="chip">Tag</button>'],
      ['a link', '<a class="chip" href="#x">Tag</a>']
    ])('should not nest a remove button in a chip on %s', (_, markup) => {
      fixtureEl.innerHTML = markup

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true })

      expect(chipEl.querySelector('.chip-remove')).toBeNull()
    })

    it('should remove a chip on its own with Delete on its button', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { removable: true })
      spyOn(chip, 'remove')

      chipEl.querySelector('.chip-remove').dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))

      expect(chip.remove).toHaveBeenCalled()
    })

    it('should write the button role of a selectable chip over a role in the markup', () => {
      fixtureEl.innerHTML = '<span class="chip" role="link">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { selectable: true })

      expect(chipEl.getAttribute('role')).toEqual('button')
    })

    it('should write its tabindex from its options over one in the markup', () => {
      fixtureEl.innerHTML = '<span class="chip" tabindex="2">Tag</span><span class="chip" tabindex="0">Tag</span>'

      const [focusable, disabled] = fixtureEl.querySelectorAll('.chip')
      // eslint-disable-next-line no-new
      new Chip(focusable, { selectable: true })
      // eslint-disable-next-line no-new
      new Chip(disabled, { selectable: true, disabled: true })

      expect(focusable.getAttribute('tabindex')).toEqual('0')
      expect(disabled.hasAttribute('tabindex')).toBeFalse()
    })

    it('should not set tabindex when disabled', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { disabled: true, selectable: true })

      expect(chipEl.getAttribute('tabindex')).toBeNull()
    })
  })

  describe('removable', () => {
    it('should append a remove button when removable is true', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true })

      const btn = chipEl.querySelector('.chip-remove')
      expect(btn).not.toBeNull()
      expect(btn.getAttribute('aria-label')).toEqual('Remove Tag')
    })

    it('should not append a remove button when removable is false', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl)

      expect(chipEl.querySelector('.chip-remove')).toBeNull()
    })

    it('should not append a remove button when the chip is disabled', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { disabled: true, removable: true })

      expect(chipEl.querySelector('.chip-remove')).toBeNull()
    })

    it('should not append a second remove button if one already exists', () => {
      fixtureEl.innerHTML = [
        '<span class="chip">',
        '  Tag',
        '  <button class="chip-remove" type="button">x</button>',
        '</span>'
      ].join('')

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true })

      expect(chipEl.querySelectorAll('.chip-remove')).toHaveSize(1)
    })

    it.each([
      ['a string without {label}, followed by the label', 'Close', 'Close Tag'],
      ['a string with {label} in place', 'Usuń „{label}”', 'Usuń „Tag”'],
      ['a function of the label', label => `${label} entfernen`, 'Tag entfernen']
    ])('should name the remove button with %s', (_, ariaRemoveLabel, expected) => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true, ariaRemoveLabel })

      const btn = chipEl.querySelector('.chip-remove')
      expect(btn.getAttribute('aria-label')).toEqual(expected)
    })

    it('should name the remove button with the chip text, its whitespace collapsed', () => {
      fixtureEl.innerHTML = '<span class="chip">\n  <span class="avatar">L</span>\n  Leah\n</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true })

      expect(chipEl.querySelector('.chip-remove').getAttribute('aria-label')).toEqual('Remove L Leah')
    })

    it('should leave hidden text out of the name, and name a chip without text by its value', () => {
      fixtureEl.innerHTML = [
        '<span class="chip"><span aria-hidden="true">PL</span> Poland</span>',
        '<span class="chip" data-coreui-chip-value="Favorites"><svg aria-hidden="true"></svg></span>'
      ].join('')

      for (const chipEl of fixtureEl.querySelectorAll('.chip')) {
        // eslint-disable-next-line no-new
        new Chip(chipEl, { removable: true })
      }

      expect([...fixtureEl.querySelectorAll('.chip-remove')].map(button => button.getAttribute('aria-label'))).toEqual(['Remove Poland', 'Remove Favorites'])
    })

    it('should name a remove button from the markup only when it has no name', () => {
      fixtureEl.innerHTML = [
        '<span class="chip">Tag <button type="button" class="chip-remove"></button></span>',
        '<span class="chip">Tag <button type="button" class="chip-remove" aria-label="Drop"></button></span>'
      ].join('')

      for (const chipEl of fixtureEl.querySelectorAll('.chip')) {
        // eslint-disable-next-line no-new
        new Chip(chipEl, { removable: true })
      }

      expect([...fixtureEl.querySelectorAll('.chip-remove')].map(button => button.getAttribute('aria-label'))).toEqual(['Remove Tag', 'Drop'])
    })

    it('should ignore removable on a selectable chip, which is a toggle button', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { removable: true, selectable: true })
      spyOn(chip, 'remove')

      expect(chipEl.getAttribute('role')).toEqual('button')
      expect(chipEl.querySelector('.chip-remove')).toBeNull()

      chipEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(chip.remove).not.toHaveBeenCalled()
    })

    it('should name the remove button from a data attribute template', () => {
      fixtureEl.innerHTML = '<span class="chip" data-coreui-aria-remove-label="Usuń {label}">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true })

      expect(chipEl.querySelector('.chip-remove').getAttribute('aria-label')).toEqual('Usuń Tag')
    })
  })

  describe('remove', () => {
    it('should remove the chip element from the DOM', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<span class="chip">Tag</span>'

        const chipEl = fixtureEl.querySelector('.chip')
        const chip = new Chip(chipEl)

        chipEl.addEventListener('removed.coreui.chip', () => {
          setTimeout(() => {
            expect(fixtureEl.querySelector('.chip')).toBeNull()
            resolve()
          }, 10)
        })

        chip.remove()
      })
    })

    it('should trigger remove event before removing', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<span class="chip">Tag</span>'

        const chipEl = fixtureEl.querySelector('.chip')
        const chip = new Chip(chipEl)
        let removeFired = false

        chipEl.addEventListener('remove.coreui.chip', () => {
          removeFired = true
        })

        chipEl.addEventListener('removed.coreui.chip', () => {
          expect(removeFired).toBeTrue()
          resolve()
        })

        chip.remove()
      })
    })

    it('should not remove chip if remove event is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<span class="chip">Tag</span>'

        const chipEl = fixtureEl.querySelector('.chip')
        const chip = new Chip(chipEl)

        chipEl.addEventListener('remove.coreui.chip', event => {
          event.preventDefault()
          setTimeout(() => {
            expect(fixtureEl.querySelector('.chip')).not.toBeNull()
            resolve()
          }, 10)
        })

        chipEl.addEventListener('removed.coreui.chip', () => {
          reject(new Error('should not fire removed event'))
        })

        chip.remove()
      })
    })

    it('should remove chip via remove button click', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<span class="chip">Tag</span>'

        const chipEl = fixtureEl.querySelector('.chip')
        // eslint-disable-next-line no-new
        new Chip(chipEl, { removable: true })

        chipEl.addEventListener('removed.coreui.chip', () => {
          setTimeout(() => {
            expect(fixtureEl.querySelector('.chip')).toBeNull()
            resolve()
          }, 10)
        })

        chipEl.querySelector('.chip-remove').click()
      })
    })

    it('should not remove the chip through a remove button in the markup when it is not removable', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag<button type="button" class="chip-remove"></button></span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: false })

      chipEl.querySelector('.chip-remove').click()

      expect(chipEl.isConnected).toBeTrue()
    })

    it('should not remove a disabled chip through a remove button in the markup', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag<button type="button" class="chip-remove"></button></span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true, disabled: true })

      chipEl.querySelector('.chip-remove').click()

      expect(chipEl.isConnected).toBeTrue()
    })
  })

  describe('filter', () => {
    it('should add a check icon when a filter chip is selected', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true, filter: true })

      expect(chipEl.querySelector('.chip-check')).toBeNull()

      chip.select()

      expect(chipEl.querySelector('.chip-check')).not.toBeNull()
    })

    it('should remove the check icon when a filter chip is deselected', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selected: true, selectable: true, filter: true })

      expect(chipEl.querySelector('.chip-check')).not.toBeNull()

      chip.deselect()

      expect(chipEl.querySelector('.chip-check')).toBeNull()
    })

    it('should imply selectable when filter is enabled', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { filter: true })

      chip.toggle()

      expect(chip._selected).toBeTrue()
      expect(chipEl.querySelector('.chip-check')).not.toBeNull()
    })

    it('should not add a check icon when filter is disabled', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true })

      chip.select()

      expect(chipEl.querySelector('.chip-check')).toBeNull()
    })

    it('should use a custom selectedIcon', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, {
        selected: true, selectable: true, filter: true, selectedIcon: '<svg class="my-check"></svg>'
      })

      expect(chipEl.querySelector('.chip-check .my-check')).not.toBeNull()
    })
  })

  describe('sanitize', () => {
    it('should strip event-handler attributes from a custom removeIcon', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true, removeIcon: '<img src=x onerror="window.xss = true"> x' })

      const btn = chipEl.querySelector('.chip-remove')
      expect(btn.querySelector('img').hasAttribute('onerror')).toBeFalse()
      expect(btn.textContent).toContain('x')
    })

    it('should strip disallowed markup from a custom selectedIcon', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, {
        selected: true, selectable: true, filter: true, selectedIcon: '<svg><script>window.xss = true</script></svg>'
      })

      const check = chipEl.querySelector('.chip-check')
      expect(check.querySelector('script')).toBeNull()
    })

    it('should keep the raw icon when sanitize is false', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true, sanitize: false, removeIcon: '<span class="raw-icon"></span>' })

      expect(chipEl.querySelector('.chip-remove .raw-icon')).not.toBeNull()
    })

    it('should render the default icons after sanitization', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, {
        selected: true, selectable: true, filter: true
      })

      expect(chipEl.querySelector('.chip-check svg path')).not.toBeNull()

      fixtureEl.innerHTML = '<span class="chip">Tag</span>'
      // eslint-disable-next-line no-new
      new Chip(fixtureEl.querySelector('.chip'), { removable: true })

      expect(fixtureEl.querySelector('.chip-remove svg line')).not.toBeNull()
    })

    it('should not disable sanitization via a data attribute', () => {
      fixtureEl.innerHTML = '<span class="chip" data-coreui-sanitize="false" data-coreui-removable="true" data-coreui-remove-icon="<img src=x onerror=alert(1)>">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      expect(chip._config.sanitize).toBeTrue()
      expect(chipEl.querySelector('.chip-remove img').hasAttribute('onerror')).toBeFalse()
    })
  })

  describe('select', () => {
    it('should add active class and set aria-pressed when selected', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true })

      chip.select()

      expect(chipEl).toHaveClass('active')
      expect(chipEl.getAttribute('aria-pressed')).toEqual('true')
    })

    it('should set aria-selected when selected inside a listbox (role option)', () => {
      fixtureEl.innerHTML = '<span class="chip" role="option">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { owned: true, selectable: true })

      chip.select()

      expect(chipEl.getAttribute('aria-selected')).toEqual('true')
      expect(chipEl.hasAttribute('aria-pressed')).toBe(false)
    })

    it('should trigger select and selected events', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<span class="chip">Tag</span>'

        const chipEl = fixtureEl.querySelector('.chip')
        const chip = new Chip(chipEl, { selectable: true })
        let selectFired = false

        chipEl.addEventListener('select.coreui.chip', () => {
          selectFired = true
        })

        chipEl.addEventListener('selected.coreui.chip', () => {
          expect(selectFired).toBeTrue()
          resolve()
        })

        chip.select()
      })
    })

    it('should not select when selectable is false', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      chip.select()

      expect(chipEl).not.toHaveClass('active')
    })

    it('should not select again if already selected', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true, selected: true })

      const spy = jasmine.createSpy('selectSpy')
      chipEl.addEventListener('selected.coreui.chip', spy)

      chip.select()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should not select if select event is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<span class="chip">Tag</span>'

        const chipEl = fixtureEl.querySelector('.chip')
        const chip = new Chip(chipEl, { selectable: true })

        chipEl.addEventListener('select.coreui.chip', event => {
          event.preventDefault()
          setTimeout(() => {
            expect(chipEl).not.toHaveClass('active')
            resolve()
          }, 10)
        })

        chipEl.addEventListener('selected.coreui.chip', () => {
          reject(new Error('should not fire selected event'))
        })

        chip.select()
      })
    })
  })

  describe('deselect', () => {
    it('should remove active class and set aria-pressed to false when deselected', () => {
      fixtureEl.innerHTML = '<span class="chip active">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true, selected: true })

      chip.deselect()

      expect(chipEl).not.toHaveClass('active')
      expect(chipEl.getAttribute('aria-pressed')).toEqual('false')
    })

    it('should trigger deselect and deselected events', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<span class="chip">Tag</span>'

        const chipEl = fixtureEl.querySelector('.chip')
        const chip = new Chip(chipEl, { selectable: true, selected: true })
        let deselectFired = false

        chipEl.addEventListener('deselect.coreui.chip', () => {
          deselectFired = true
        })

        chipEl.addEventListener('deselected.coreui.chip', () => {
          expect(deselectFired).toBeTrue()
          resolve()
        })

        chip.deselect()
      })
    })

    it('should not fire deselect events when selectable is false', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      const spy = jasmine.createSpy('deselectSpy')
      chipEl.addEventListener('deselect.coreui.chip', spy)

      chip.deselect()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should not deselect if already deselected', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true })

      const spy = jasmine.createSpy('deselectSpy')
      chipEl.addEventListener('deselected.coreui.chip', spy)

      chip.deselect()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should not deselect if deselect event is prevented', () => {
      return new Promise((resolve, reject) => {
        fixtureEl.innerHTML = '<span class="chip active">Tag</span>'

        const chipEl = fixtureEl.querySelector('.chip')
        const chip = new Chip(chipEl, { selectable: true, selected: true })

        chipEl.addEventListener('deselect.coreui.chip', event => {
          event.preventDefault()
          setTimeout(() => {
            expect(chipEl).toHaveClass('active')
            resolve()
          }, 10)
        })

        chipEl.addEventListener('deselected.coreui.chip', () => {
          reject(new Error('should not fire deselected event'))
        })

        chip.deselect()
      })
    })
  })

  describe('toggle', () => {
    it('should select when not selected', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true })

      chip.toggle()

      expect(chipEl).toHaveClass('active')
    })

    it('should deselect when already selected', () => {
      fixtureEl.innerHTML = '<span class="chip active">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true, selected: true })

      chip.toggle()

      expect(chipEl).not.toHaveClass('active')
    })

    it('should do nothing when selectable is false', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      chip.toggle()

      expect(chipEl).not.toHaveClass('active')
    })

    it('should toggle on click when selectable', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { selectable: true })

      chipEl.click()
      expect(chipEl).toHaveClass('active')

      chipEl.click()
      expect(chipEl).not.toHaveClass('active')
    })

    it('should not toggle on click when disabled', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { selectable: true, disabled: true })

      chipEl.click()

      expect(chipEl).not.toHaveClass('active')
    })
  })

  describe('keyboard navigation', () => {
    it('should toggle on Enter key', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true })

      chipEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chip._selected).toBeTrue()
    })

    it('should toggle on Space key', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true })

      chipEl.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))

      expect(chip._selected).toBeTrue()
    })

    it('should remove chip on Backspace key when removable', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div><span class="chip">Tag</span></div>'

        const chipEl = fixtureEl.querySelector('.chip')
        // eslint-disable-next-line no-new
        new Chip(chipEl, { removable: true })

        chipEl.addEventListener('removed.coreui.chip', () => {
          setTimeout(() => {
            expect(fixtureEl.querySelector('.chip')).toBeNull()
            resolve()
          }, 10)
        })

        chipEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
      })
    })

    it('should remove chip on Delete key when removable', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div><span class="chip">Tag</span></div>'

        const chipEl = fixtureEl.querySelector('.chip')
        // eslint-disable-next-line no-new
        new Chip(chipEl, { removable: true })

        chipEl.addEventListener('removed.coreui.chip', () => {
          setTimeout(() => {
            expect(fixtureEl.querySelector('.chip')).toBeNull()
            resolve()
          }, 10)
        })

        chipEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
      })
    })

    it('should not remove chip on Backspace when not removable', () => {
      fixtureEl.innerHTML = '<div><span class="chip">Tag</span></div>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl)

      chipEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(fixtureEl.querySelector('.chip')).not.toBeNull()
    })

    it('should not handle keyboard events when disabled', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true, disabled: true })

      chipEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chip._selected).toBeFalse()
    })
  })

  describe('_applyState', () => {
    it('should add chip-clickable class when selectable and not disabled', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { selectable: true })

      expect(chipEl).toHaveClass('chip-clickable')
    })

    it('should keep the chip-clickable class of the page, off while disabled and after dispose too', () => {
      fixtureEl.innerHTML = '<span class="chip chip-clickable">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')

      new Chip(chipEl, { removable: true }).dispose()
      expect(chipEl).toHaveClass('chip-clickable')

      const chip = new Chip(chipEl, { disabled: true, removable: true })
      expect(chipEl).not.toHaveClass('chip-clickable')

      chip.dispose()
      // eslint-disable-next-line no-new
      new Chip(chipEl, { removable: true })
      expect(chipEl).toHaveClass('chip-clickable')
    })

    it('should take off the chip-clickable class it added on dispose', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      new Chip(chipEl, { selectable: true }).dispose()

      expect(chipEl).not.toHaveClass('chip-clickable')
    })

    it('should add disabled class but no aria-disabled on a role-less chip', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { disabled: true })

      expect(chipEl).toHaveClass('disabled')
      expect(chipEl.getAttribute('aria-disabled')).toBeNull()
    })

    it('should set aria-disabled on a disabled selectable chip (role button)', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { disabled: true, selectable: true })

      expect(chipEl.getAttribute('role')).toEqual('button')
      expect(chipEl.getAttribute('aria-disabled')).toEqual('true')
    })

    it('should expose a standalone selectable chip as a toggle button', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { selectable: true })

      expect(chipEl.getAttribute('role')).toEqual('button')
      expect(chipEl.getAttribute('aria-pressed')).toEqual('false')
      expect(chipEl.hasAttribute('aria-selected')).toBe(false)
    })

    it('should keep the role its owner wrote and use aria-selected on role option', () => {
      fixtureEl.innerHTML = '<span class="chip" role="option">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { owned: true, selectable: true })

      expect(chipEl.getAttribute('role')).toEqual('option')
      expect(chipEl.getAttribute('aria-selected')).toEqual('false')
    })

    it('should drop a stale aria-disabled attribute from a role-less chip', () => {
      fixtureEl.innerHTML = '<span class="chip" aria-disabled="true">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl)

      expect(chipEl.getAttribute('aria-disabled')).toBeNull()
    })

    it('should drop a stale aria-selected attribute from a role-less chip', () => {
      fixtureEl.innerHTML = '<span class="chip" aria-selected="true">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl)

      expect(chipEl.getAttribute('aria-selected')).toBeNull()
    })

    it('should reset a stale aria-selected attribute on a non-selectable option chip', () => {
      fixtureEl.innerHTML = '<span class="chip" role="option" aria-selected="true">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      // eslint-disable-next-line no-new
      new Chip(chipEl, { owned: true })

      expect(chipEl.getAttribute('aria-selected')).toEqual('false')
    })
  })

  describe('data-api', () => {
    it('should initialize chip via data attribute', () => {
      fixtureEl.innerHTML = '<span class="chip" data-coreui-chip="true">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')

      document.dispatchEvent(new Event('DOMContentLoaded'))

      expect(Chip.getInstance(chipEl)).not.toBeNull()
    })
  })

  describe('dispose', () => {
    it('should dispose a chip', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      expect(Chip.getInstance(chipEl)).not.toBeNull()

      chip.dispose()

      expect(Chip.getInstance(chipEl)).toBeNull()
    })

    it('should leave its state to the next instance, which writes it from its own options', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'
      const chipEl = fixtureEl.querySelector('.chip')
      const first = new Chip(chipEl, { selectable: true })

      first.select()
      first.dispose()

      const second = new Chip(chipEl, { selectable: true, disabled: true })

      expect(second._selected).toBeFalse()
      expect(chipEl.classList.contains('active')).toBeFalse()
      expect(chipEl.getAttribute('aria-pressed')).toEqual('false')
      expect(chipEl.getAttribute('aria-disabled')).toEqual('true')
      expect(chipEl.hasAttribute('tabindex')).toBeFalse()

      second.dispose()
      // eslint-disable-next-line no-new
      new Chip(chipEl)

      expect(chipEl.classList.contains('disabled')).toBeFalse()
      expect(chipEl.classList.contains('chip-clickable')).toBeFalse()
      expect(chipEl.hasAttribute('aria-disabled')).toBeFalse()
      expect(chipEl.hasAttribute('aria-pressed')).toBeFalse()
      expect(chipEl.hasAttribute('role')).toBeFalse()
      expect(chipEl.hasAttribute('tabindex')).toBeFalse()
    })
    it('should remove its listeners on dispose', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag<button type="button" class="chip-remove"></button></span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { removable: true, selectable: true })

      chip.dispose()

      const toggleSpy = spyOn(chip, 'toggle')
      const removeSpy = spyOn(chip, 'remove')
      const keydownSpy = spyOn(chip, '_handleKeydown')

      chipEl.click()
      chipEl.querySelector('.chip-remove').click()
      chipEl.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Delete' }))

      expect(toggleSpy).not.toHaveBeenCalled()
      expect(removeSpy).not.toHaveBeenCalled()
      expect(keydownSpy).not.toHaveBeenCalled()
      expect(chipEl.isConnected).toBeTrue()
    })

    it('should remove the remove button it added on dispose', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { removable: true })

      chip.dispose()

      expect(chipEl.querySelector('.chip-remove')).toBeNull()
    })

    it('should keep a remove button from the markup on dispose', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag<button type="button" class="chip-remove"></button></span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { removable: true })

      chip.dispose()

      expect(chipEl.querySelector('.chip-remove')).not.toBeNull()
    })

    it('should remove the check icon it added on dispose', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { filter: true })
      chip.select()

      chip.dispose()

      expect(chipEl.querySelector('.chip-check')).toBeNull()
    })

    it('should do nothing on a second dispose', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chip = new Chip(fixtureEl.querySelector('.chip'), { removable: true })
      chip.dispose()

      expect(() => chip.dispose()).not.toThrow()
    })
  })

  describe('jQueryInterface', () => {
    it('should handle config passed and call method on existing chip', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl, { selectable: true })

      const spy = spyOn(chip, 'toggle')

      jQueryMock.fn.chip = Chip.jQueryInterface
      jQueryMock.elements = [chipEl]

      jQueryMock.fn.chip.call(jQueryMock, 'toggle')

      expect(spy).toHaveBeenCalled()
    })

    it('should just create a chip instance without calling a method', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')

      jQueryMock.fn.chip = Chip.jQueryInterface
      jQueryMock.elements = [chipEl]

      jQueryMock.fn.chip.call(jQueryMock)

      expect(Chip.getInstance(chipEl)).not.toBeNull()
    })

    it('should throw an error on undefined method', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const action = 'undefinedMethod'

      jQueryMock.fn.chip = Chip.jQueryInterface
      jQueryMock.elements = [chipEl]

      expect(() => {
        jQueryMock.fn.chip.call(jQueryMock, action)
      }).toThrowError(TypeError, `No method named "${action}"`)
    })

    it('should throw an error on protected method', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const action = '_getConfig'

      jQueryMock.fn.chip = Chip.jQueryInterface
      jQueryMock.elements = [chipEl]

      expect(() => {
        jQueryMock.fn.chip.call(jQueryMock, action)
      }).toThrowError(TypeError, `No method named "${action}"`)
    })
  })

  describe('getInstance', () => {
    it('should return chip instance', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      expect(Chip.getInstance(chipEl)).toEqual(chip)
      expect(Chip.getInstance(chipEl)).toBeInstanceOf(Chip)
    })

    it('should return null when there is no chip instance', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')

      expect(Chip.getInstance(chipEl)).toBeNull()
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return chip instance', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')
      const chip = new Chip(chipEl)

      expect(Chip.getOrCreateInstance(chipEl)).toEqual(chip)
      expect(Chip.getInstance(chipEl)).toEqual(Chip.getOrCreateInstance(chipEl, {}))
      expect(Chip.getOrCreateInstance(chipEl)).toBeInstanceOf(Chip)
    })

    it('should return new instance when there is no chip instance', () => {
      fixtureEl.innerHTML = '<span class="chip">Tag</span>'

      const chipEl = fixtureEl.querySelector('.chip')

      expect(Chip.getInstance(chipEl)).toBeNull()
      expect(Chip.getOrCreateInstance(chipEl)).toBeInstanceOf(Chip)
    })
  })
})
