import { vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import ListBox from '../../src/list-box.js'
import { DefaultAllowlist } from '../../src/util/sanitizer.js'
import { createSelectionStore } from '../../src/util/selection-state.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

describe('ListBox', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  const setMarkup = (attrs = '', items = null, header = '') => {
    const options = items ?? [
      '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
      '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
      '<div class="list-box-option" data-coreui-value="onion">Onion</div>',
      '<div class="list-box-option disabled" data-coreui-value="ham">Ham</div>',
      '<div class="list-box-option" data-coreui-value="cheese">Cheese</div>'
    ]

    fixtureEl.innerHTML = [
      `<div class="list-box"${attrs}>`,
      header,
      '<div class="list-box-options" aria-label="Sandwich">',
      ...options,
      '</div>',
      '</div>'
    ].join('')

    return fixtureEl.querySelector('.list-box')
  }

  const selectAllMarkup = [
    '<div class="list-box-header">',
    '<button type="button" class="list-box-select-all" data-coreui-select-all>Select all</button>',
    '</div>'
  ].join('')
  const list = element => element.querySelector('.list-box-options')
  const searchField = element => element.querySelector('[data-coreui-list-box-search]')

  const type = (element, value) => {
    element.value = value
    element.dispatchEvent(new Event('input', { bubbles: true }))
  }

  const keydown = (target, key, modifiers = {}) => {
    target.dispatchEvent(new KeyboardEvent('keydown', {
      key, bubbles: true, cancelable: true, ...modifiers
    }))
  }

  const click = (item, modifiers = {}) => {
    item.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...modifiers }))
  }

  const item = (element, value) => element.querySelector(`[data-coreui-value="${value}"]`)

  it('should take care of element either passed as a CSS selector or DOM element', () => {
    const el = setMarkup()

    expect(new ListBox('.list-box')._element).toEqual(el)
    expect(new ListBox(el)._element).toEqual(el)
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(ListBox.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(ListBox.DATA_KEY).toEqual('coreui.list-box')
    })
  })

  describe('NAME', () => {
    it('should return plugin name', () => {
      expect(ListBox.NAME).toEqual('list-box')
    })
  })

  describe('Default', () => {
    it('should return default configuration', () => {
      expect(ListBox.Default).toEqual({
        activeDescendant: null,
        allowList: DefaultAllowlist,
        ariaSearchLabel: 'Search options',
        counter: false,
        disabled: false,
        emptyLabel: 'No results found',
        html: false,
        indicator: 'none',
        options: null,
        loading: false,
        loadingLabel: 'Loading…',
        sanitize: true,
        sanitizeFn: null,
        search: false,
        searchNormalize: false,
        searchPlaceholder: 'Search',
        sectionsSelectable: false,
        selected: null,
        selectedLabel: jasmine.any(Function),
        selectionLimit: null,
        selectionMode: 'single',
        total: null,
        typeahead: true
      })
    })
  })

  describe('DefaultType', () => {
    it('should return default type configuration', () => {
      expect(ListBox.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('constructor', () => {
    it('should add the listbox roles and the roving tabindex', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(list(el).getAttribute('role')).toEqual('listbox')
      expect(list(el).getAttribute('aria-multiselectable')).toBeNull()
      expect(item(el, 'lettuce').getAttribute('role')).toEqual('option')
      expect(item(el, 'lettuce').getAttribute('aria-selected')).toEqual('false')
      expect(item(el, 'lettuce').getAttribute('tabindex')).toEqual('0')
      expect(item(el, 'tomato').getAttribute('tabindex')).toEqual('-1')
    })

    it('should mark a multiple listbox as multiselectable', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el)

      expect(listBox._config.selectionMode).toEqual('multiple')
      expect(list(el).getAttribute('aria-multiselectable')).toEqual('true')
    })

    it('should not expose aria-selected when the selection mode is none', () => {
      const el = setMarkup(' data-coreui-selection-mode="none"')
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(item(el, 'lettuce').getAttribute('aria-selected')).toBeNull()
    })

    it('should take the initial selection from the selected option', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: 'tomato' })

      expect(listBox.getSelectedValues()).toEqual(['tomato'])
      expect(item(el, 'tomato')).toHaveClass('selected')
    })

    it('should take one number as the selection, from an option or a data attribute', () => {
      const values = ['<div class="list-box-option" data-coreui-value="1">Lettuce</div>', '<div class="list-box-option" data-coreui-value="2">Tomato</div>']

      expect(new ListBox(setMarkup('', values), { selected: 2 }).getSelectedValues()).toEqual(['2'])
      expect(new ListBox(setMarkup(' data-coreui-selected="2"', values)).getSelectedValues()).toEqual(['2'])
    })

    it('should select options whose values are numbers', () => {
      const el = setMarkup('', [])
      const listBox = new ListBox(el, {
        options: [{ value: 1, label: 'Lettuce' }, { value: 2, label: 'Tomato' }],
        selected: [2],
        selectionMode: 'multiple'
      })

      expect(listBox.getSelectedValues()).toEqual(['2'])
      expect(el.querySelectorAll('.list-box-option')[1].getAttribute('aria-selected')).toBe('true')

      listBox.select('1')

      expect(listBox.getSelectedValues()).toEqual(['2', '1'])
    })

    it('should keep only the first value of an array in single mode', () => {
      const listBox = new ListBox(setMarkup(), { selected: ['tomato', 'onion'] })

      expect(listBox.getSelectedValues()).toEqual(['tomato'])
    })

    it('should write the group role on every section over a role in the markup', () => {
      const el = setMarkup('', [
        '<div class="list-box-section" role="presentation" aria-labelledby="veg"><div class="list-box-section-label" id="veg">Veggies</div>',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div></div>'
      ])
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(list(el).querySelector('.list-box-section').getAttribute('role')).toEqual('group')
    })

    it('should mark a disabled listbox', () => {
      const el = setMarkup(' data-coreui-disabled="true"')
      const listBox = new ListBox(el)

      expect(list(el).getAttribute('aria-disabled')).toEqual('true')

      click(item(el, 'lettuce'))
      expect(listBox.getSelectedValues()).toEqual([])
    })
  })

  describe('data api', () => {
    it('should initialize every list box on DOMContentLoaded', () => {
      const el = setMarkup(' data-coreui-list-box')

      document.dispatchEvent(new Event('DOMContentLoaded'))

      expect(ListBox.getInstance(el)).not.toBeNull()
    })
  })

  describe('selection', () => {
    it('should select a single value and replace the previous one', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      listBox.select('lettuce')
      listBox.select('tomato')

      expect(listBox.getSelectedValues()).toEqual(['tomato'])
      expect(item(el, 'lettuce')).not.toHaveClass('selected')
      expect(item(el, 'tomato').getAttribute('aria-selected')).toEqual('true')
    })

    it('should keep every selected value in multiple mode', () => {
      const listBox = new ListBox(setMarkup(), { selectionMode: 'multiple' })

      listBox.select('lettuce')
      listBox.select('tomato')

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
    })

    it('should not select anything when the selection mode is none', () => {
      const listBox = new ListBox(setMarkup(), { selectionMode: 'none' })

      listBox.select('lettuce')

      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should not select a disabled option', () => {
      const listBox = new ListBox(setMarkup(), { selectionMode: 'multiple' })

      listBox.select('ham')

      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should take the first value of a single selection even when it is disabled', () => {
      const listBox = new ListBox(setMarkup(), { selected: ['ham', 'tomato'] })

      expect(listBox.getSelectedValues()).toEqual(['ham'])
    })

    it('should take a disabled option from the selected config, as a native select does', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selected: ['ham', 'tomato'] })

      expect(listBox.getSelectedValues()).toEqual(['ham', 'tomato'])
      expect(item(el, 'ham').getAttribute('aria-selected')).toEqual('true')
    })

    it('should toggle, deselect and clear', () => {
      const listBox = new ListBox(setMarkup(), { selectionMode: 'multiple' })

      listBox.toggle('lettuce')
      listBox.toggle('tomato')
      listBox.toggle('lettuce')
      expect(listBox.getSelectedValues()).toEqual(['tomato'])

      listBox.deselect('tomato')
      expect(listBox.getSelectedValues()).toEqual([])

      listBox.selectAll()
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion', 'cheese'])

      listBox.clear()
      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('selects only the visible enabled options', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })
      const selectAll = el.querySelector('[data-coreui-select-all]')

      expect(selectAll).toBeNull()

      item(el, 'tomato').setAttribute('hidden', '')
      listBox.update()

      listBox.selectAll()
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'onion', 'cheese'])

      listBox.clear()
      listBox.selectAll(['lettuce', 'tomato'])
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
    })

    it('should keep the select all button in step with the visible options only', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato" hidden>Tomato</div>',
        '<div class="list-box-option disabled" data-coreui-value="ham">Ham</div>'
      ], selectAllMarkup)
      const listBox = new ListBox(el)
      const selectAll = el.querySelector('[data-coreui-select-all]')

      click(selectAll)

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
      expect(selectAll.getAttribute('aria-pressed')).toEqual('true')
      expect(selectAll).not.toHaveClass('indeterminate')
    })

    it('should clear only the visible options when the switch is clicked again', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>'
      ], selectAllMarkup)
      const listBox = new ListBox(el)
      const selectAll = el.querySelector('[data-coreui-select-all]')

      listBox.select('lettuce')
      listBox.filter('tom')

      click(selectAll)

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])

      click(selectAll)

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
      expect(selectAll.getAttribute('aria-pressed')).toEqual('false')

      listBox.clear()

      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should fire one change for selectAll() and clear(), and none when nothing changes', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })
      const changes = []
      el.addEventListener('change.coreui.list-box', event => changes.push(event.value))

      listBox.clear()
      listBox.selectAll()
      listBox.selectAll()
      listBox.clear()
      listBox.clear()

      expect(changes).toEqual([['lettuce', 'tomato', 'onion', 'cheese'], []])
    })

    it('should update the list once for selectAll(), clear() and a list of values, before change', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { counter: true, selectionMode: 'multiple' })
      const update = vi.spyOn(listBox, 'update')
      const shown = []

      el.addEventListener('change.coreui.list-box', event => {
        const marked = [...el.querySelectorAll('[role="option"][aria-selected="true"]')].map(option => option.dataset.coreuiValue)

        shown.push([update.mock.calls.length, el.querySelector('[data-coreui-list-box-counter]').textContent])
        expect(marked).toEqual(event.value)
        update.mockClear()
      })

      listBox.selectAll()
      listBox.clear()
      listBox.selectAll(['lettuce', 'onion'])

      expect(shown).toEqual([[1, '4/4 selected'], [1, '0/4 selected'], [1, '2/4 selected']])
    })

    it('should not update the list when selectAll() and clear() change nothing', () => {
      const listBox = new ListBox(setMarkup(), { selectionMode: 'multiple' })
      listBox.selectAll()
      const update = vi.spyOn(listBox, 'update')

      listBox.selectAll()
      expect(update).not.toHaveBeenCalled()

      listBox.clear()
      update.mockClear()
      listBox.clear()
      expect(update).not.toHaveBeenCalled()
    })

    it('should report each value in turn and hold the values taken so far when several change', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })
      const calls = []

      for (const type of ['select', 'selected', 'deselect', 'deselected', 'change']) {
        el.addEventListener(`${type}.coreui.list-box`, event => {
          if (type === 'select' && event.value === 'tomato') {
            event.preventDefault()
          }

          calls.push(`${type} ${event.value}: ${listBox.getSelectedValues()}`)
        })
      }

      listBox.selectAll(['lettuce', 'tomato', 'onion'])
      listBox.clear()

      expect(calls).toEqual([
        'select lettuce: ',
        'selected lettuce: lettuce',
        'select tomato: lettuce',
        'select onion: lettuce',
        'selected onion: lettuce,onion',
        'change lettuce,onion: lettuce,onion',
        'deselect lettuce: lettuce,onion',
        'deselected lettuce: onion',
        'deselect onion: onion',
        'deselected onion: ',
        'change : '
      ])
    })

    it('should let a listener of any selection event dispose of the list', () => {
      const gestures = {
        'click in single mode': [{ selected: 'tomato' }, (listBox, el) => item(el, 'lettuce').click()],
        'click in multiple mode': [{ selected: ['tomato'], selectionMode: 'multiple' }, (listBox, el) => item(el, 'tomato').click()],
        'selectAll()': [{ selectionMode: 'multiple' }, listBox => listBox.selectAll()],
        'clear()': [{ selected: ['lettuce', 'tomato'], selectionMode: 'multiple' }, listBox => listBox.clear()],
        'select()': [{ selected: 'tomato' }, listBox => listBox.select('lettuce')],
        'deselect()': [{ selected: ['lettuce', 'tomato'], selectionMode: 'multiple' }, listBox => listBox.deselect('tomato')]
      }
      const errors = []
      const onError = event => {
        errors.push(event.message)
        event.preventDefault()
      }

      window.addEventListener('error', onError)

      for (const [gesture, [config, run]] of Object.entries(gestures)) {
        for (const type of ['action', 'select', 'selected', 'deselect', 'deselected', 'change']) {
          const el = setMarkup()
          const listBox = new ListBox(el, config)

          el.addEventListener(`${type}.coreui.list-box`, () => listBox.dispose(), { once: true })

          try {
            run(listBox, el)
          } catch (error) {
            errors.push(`${gesture}, ${type}: ${error.message}`)
          }
        }
      }

      window.removeEventListener('error', onError)

      expect(errors).toEqual([])
    })

    it('should show a single select() and deselect() before selected and deselected', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })
      const shown = []

      for (const type of ['selected', 'deselected']) {
        el.addEventListener(`${type}.coreui.list-box`, () => shown.push(item(el, 'tomato').getAttribute('aria-selected')))
      }

      listBox.select('tomato')
      listBox.deselect('tomato')

      expect(shown).toEqual(['true', 'false'])
    })

    it('should show the replaced option as deselected before deselected in single mode', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: 'tomato' })
      const shown = []

      el.addEventListener('deselected.coreui.list-box', event => shown.push([event.value, item(el, 'tomato').getAttribute('aria-selected')]))
      listBox.select('lettuce')

      expect(shown).toEqual([['tomato', 'false']])
    })

    it('should take the option or section around the element a click lands on', () => {
      const el = setMarkup('', [])
      const listBox = new ListBox(el, {
        html: true,
        indicator: 'checkbox',
        options: [
          { value: 'a', label: 'A', description: 'First' },
          { value: 'b', label: 'B', description: 'Second' },
          { label: '<b>Rest</b>', options: [{ value: 'c', label: 'C' }] }
        ],
        sectionsSelectable: true,
        selectionMode: 'multiple'
      })

      item(el, 'a').querySelector('.list-box-option-indicator').click()
      item(el, 'b').querySelector('.list-box-option-description').click()
      el.querySelector('.list-box-section-label b').click()

      expect(listBox.getSelectedValues()).toEqual(['a', 'b', 'c'])
      expect(listBox.getActive()).toEqual(el.querySelector('.list-box-section-label').id)
    })

    it('should not select all outside of multiple mode', () => {
      const listBox = new ListBox(setMarkup())

      listBox.selectAll()

      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should select on click in single mode and toggle in multiple mode', () => {
      const el = setMarkup()
      const single = new ListBox(el)

      click(item(el, 'tomato'))
      expect(single.getSelectedValues()).toEqual(['tomato'])

      single.dispose()

      const multiple = new ListBox(el, { selectionMode: 'multiple' })
      click(item(el, 'tomato'))
      click(item(el, 'onion'))
      expect(multiple.getSelectedValues()).toEqual(['tomato', 'onion'])

      click(item(el, 'tomato'))
      expect(multiple.getSelectedValues()).toEqual(['onion'])
    })

    it('should ignore a click on a disabled option', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      click(item(el, 'ham'))

      expect(listBox.getSelectedValues()).toEqual([])
      expect(listBox.getActive()).toBeNull()
    })

    it('should select a range on shift-click and toggle on ctrl-click', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      click(item(el, 'lettuce'))
      click(item(el, 'cheese'), { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion', 'cheese'])

      click(item(el, 'tomato'), { ctrlKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'onion', 'cheese'])
    })

    it('should start a shift-click after setActive() from no anchor', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      click(item(el, 'lettuce'))
      listBox.setActive('tomato')
      click(item(el, 'cheese'), { shiftKey: true })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'cheese'])
    })

    it('should treat the select all button as one switch for the whole list', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>'
      ], selectAllMarkup)
      const listBox = new ListBox(el)
      const selectAll = el.querySelector('[data-coreui-select-all]')

      expect(selectAll.getAttribute('role')).toBeNull()
      expect(selectAll.closest('.list-box-header')).not.toBeNull()
      expect(selectAll.getAttribute('aria-controls')).toEqual(list(el).id)
      expect(list(el).id).toMatch(/^list-box-options-/)
      expect(selectAll.getAttribute('aria-pressed')).toEqual('false')

      click(selectAll)
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(selectAll.getAttribute('aria-pressed')).toEqual('true')
      expect(selectAll).toHaveClass('selected')

      click(selectAll)
      expect(listBox.getSelectedValues()).toEqual([])
      expect(selectAll.getAttribute('aria-pressed')).toEqual('false')
      expect(selectAll).not.toHaveClass('selected')
    })

    it('should keep the select all button out of the options and out of the arrow navigation', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', null, selectAllMarkup)
      const listBox = new ListBox(el)
      const selectAll = el.querySelector('[data-coreui-select-all]')

      expect(el.querySelectorAll('[role="option"]').length).toEqual(5)
      expect(selectAll.closest('[role="listbox"]')).toBeNull()
      expect(selectAll.hasAttribute('tabindex')).toBeFalse()

      keydown(list(el), 'End')
      expect(listBox.getActive()).toEqual('cheese')

      keydown(list(el), 'ArrowDown')
      expect(listBox.getActive()).toEqual('cheese')
    })

    it('should disable the select all button with the list box', () => {
      const el = setMarkup(' data-coreui-disabled="true" data-coreui-selection-mode="multiple"', null, selectAllMarkup)
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(el.querySelector('[data-coreui-select-all]').disabled).toBeTrue()
      expect(list(el).getAttribute('aria-disabled')).toEqual('true')
    })
  })

  describe('shared selection store', () => {
    it('should render the selection of the store it is given, without selection events and without the markup', () => {
      const el = setMarkup('', [
        '<div class="list-box-option selected" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '<div class="list-box-option" data-coreui-value="cheese">Cheese</div>'
      ])
      const store = createSelectionStore()
      const events = []

      for (const name of ['select', 'selected', 'deselect', 'deselected', 'change']) {
        el.addEventListener(`${name}.coreui.list-box`, () => events.push(name))
      }

      store.commit(['cheese', 'tomato'])
      const listBox = new ListBox(el, { selectionMode: 'multiple' }, store)

      expect(listBox.getSelectedValues()).toEqual(['cheese', 'tomato'])
      expect(item(el, 'lettuce').getAttribute('aria-selected')).toEqual('false')
      expect(item(el, 'cheese').getAttribute('aria-selected')).toEqual('true')
      expect(events).toEqual([])
    })

    it('should write the selection the user makes to the store it shares', () => {
      const store = createSelectionStore()
      const listBox = new ListBox(setMarkup(), { selectionMode: 'multiple' }, store)

      listBox.select('tomato')
      listBox.select('lettuce')

      expect(store.values()).toEqual(['tomato', 'lettuce'])
    })

    it('should show what the owner commits once it is updated', () => {
      const el = setMarkup()
      const store = createSelectionStore()
      const listBox = new ListBox(el, { selectionMode: 'multiple' }, store)

      listBox.select('lettuce')
      store.commit(['onion', 'cheese'])
      listBox.update()

      expect(listBox.getSelectedValues()).toEqual(['onion', 'cheese'])
      expect(item(el, 'lettuce')).not.toHaveClass('selected')
      expect(item(el, 'onion').getAttribute('aria-selected')).toEqual('true')
    })

    it('should not report a value the owner refuses', () => {
      const el = setMarkup()
      const store = createSelectionStore(next => next.filter(value => value !== 'tomato'))
      const listBox = new ListBox(el, { selectionMode: 'multiple' }, store)
      const events = []

      for (const name of ['selected', 'change']) {
        el.addEventListener(`${name}.coreui.list-box`, () => events.push(name))
      }

      listBox.select('tomato')

      expect(store.values()).toEqual([])
      expect(item(el, 'tomato').getAttribute('aria-selected')).toEqual('false')
      expect(events).toEqual([])
    })
  })

  describe('selectionLimit', () => {
    it('should keep the values it holds past the limit when setOptions brings them again', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selectionLimit: 1, selected: ['lettuce', 'tomato'] })
      const changes = []

      el.addEventListener('change.coreui.list-box', () => changes.push(true))
      listBox.setOptions([{ value: 'lettuce', label: 'Lettuce' }, { value: 'tomato', label: 'Tomato' }])

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(changes).toEqual([])
    })

    it('should report the option setOptions left out even when a change listener selects', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selectionLimit: 2 })
      const reported = []

      listBox.select('lettuce')
      el.addEventListener('selectionLimit.coreui.list-box', event => reported.push(event.value))
      el.addEventListener('change.coreui.list-box', () => listBox.select('cheese'), { once: true })
      listBox.setOptions([
        { value: 'lettuce', label: 'Lettuce' },
        { value: 'tomato', label: 'Tomato', selected: true },
        { value: 'onion', label: 'Onion', selected: true },
        { value: 'cheese', label: 'Cheese' }
      ])

      expect(reported).toEqual(['cheese', 'onion'])
    })

    it('should press select all once setOptions leaves a selected value off the list and the limit is used up', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', null, selectAllMarkup)
      const listBox = new ListBox(el, { selectionLimit: 2 })
      const selectAll = el.querySelector('[data-coreui-select-all]')

      listBox.select('lettuce')
      listBox.select('tomato')
      listBox.setOptions([{ value: 'tomato', label: 'Tomato' }, { value: 'onion', label: 'Onion' }])

      expect(selectAll.getAttribute('aria-pressed')).toEqual('true')

      click(selectAll)

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
    })

    it('should leave select all unpressed when the values off the screen fill the limit and none on it is selected', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', null, selectAllMarkup)
      const listBox = new ListBox(el, { selectionLimit: 2 })

      listBox.select('lettuce')
      listBox.select('tomato')
      item(el, 'lettuce').hidden = true
      item(el, 'tomato').hidden = true
      listBox.update()

      expect(el.querySelector('[data-coreui-select-all]').getAttribute('aria-pressed')).toEqual('false')
    })

    it('should keep select all enabled with nothing on the screen to take', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', [
        '<div class="list-box-option disabled" data-coreui-value="ham">Ham</div>'
      ], selectAllMarkup)
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(el.querySelector('[data-coreui-select-all]').disabled).toBeFalse()
    })

    it('should not let a change listener that disposes the list box break setOptions over the limit', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selectionLimit: 2 })

      listBox.select('lettuce')
      el.addEventListener('change.coreui.list-box', () => listBox.dispose(), { once: true })

      expect(() => listBox.setOptions([
        { value: 'lettuce', label: 'Lettuce' },
        { value: 'tomato', label: 'Tomato', selected: true },
        { value: 'onion', label: 'Onion', selected: true }
      ])).not.toThrow()
    })

    it('should add marked options from setOptions only up to the limit and report the first one left out', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selectionLimit: 2 })
      const reported = []

      el.addEventListener('selectionLimit.coreui.list-box', event => reported.push(event.value))
      listBox.select('lettuce')
      listBox.setOptions([
        { value: 'lettuce', label: 'Lettuce' },
        { value: 'tomato', label: 'Tomato', selected: true },
        { value: 'onion', label: 'Onion', selected: true }
      ])

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(reported).toEqual(['onion'])
    })

    it('should press select all once values off the screen use up the limit, and clear the visible ones', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '<div class="list-box-option" data-coreui-value="onion">Onion</div>'
      ], selectAllMarkup)
      const listBox = new ListBox(el, { selectionLimit: 2 })
      const selectAll = el.querySelector('[data-coreui-select-all]')

      listBox.select('lettuce')
      item(el, 'lettuce').hidden = true
      listBox.select('tomato')

      expect(selectAll.getAttribute('aria-pressed')).toEqual('true')

      click(selectAll)

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
    })

    it('stops selecting at the selection limit and reports it', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selectionLimit: 2 })
      const reported = []

      el.addEventListener('selectionLimit.coreui.list-box', event => reported.push([event.limit, event.value]))

      click(item(el, 'lettuce'))
      click(item(el, 'tomato'))
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(reported).toEqual([])

      click(item(el, 'onion'))
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(reported).toEqual([[2, 'onion']])
      expect(item(el, 'onion')).not.toHaveClass('disabled')

      listBox.select('cheese')
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(reported.length).toEqual(2)

      click(item(el, 'lettuce'))
      expect(listBox.getSelectedValues()).toEqual(['tomato'])

      click(item(el, 'onion'))
      expect(listBox.getSelectedValues()).toEqual(['tomato', 'onion'])
      expect(reported.length).toEqual(2)
    })

    it('should fire once for a batch and take the options in document order', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selectionLimit: 2 })
      const reported = []

      el.addEventListener('selectionLimit.coreui.list-box', event => reported.push([event.limit, event.value]))

      keydown(list(el), 'a', { ctrlKey: true })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(reported).toEqual([[2, 'onion']])
    })

    it('should report the selection limit after the selection it fills', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selectionLimit: 2 })
      const calls = []

      el.addEventListener('change.coreui.list-box', event => calls.push(`change ${event.value.join(',')}`))
      el.addEventListener('selectionLimit.coreui.list-box', event => calls.push(`limit ${event.value}`))

      keydown(list(el), 'a', { ctrlKey: true })

      expect(calls).toEqual(['change lettuce,tomato', 'limit onion'])
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
    })

    it('should stop a range at the limit and report it once', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple', selectionLimit: 2 })
      const reported = []

      el.addEventListener('selectionLimit.coreui.list-box', event => reported.push(event.value))

      click(item(el, 'lettuce'))
      click(item(el, 'cheese'), { shiftKey: true })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(reported).toEqual(['onion'])
    })

    it('should ignore the limit outside multiple mode', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionLimit: 1 })

      listBox.select('lettuce')
      listBox.select('tomato')

      expect(listBox.getSelectedValues()).toEqual(['tomato'])
    })

    it('should treat the select all button as full at the limit and clear from there', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple" data-coreui-selection-limit="2"', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '<div class="list-box-option" data-coreui-value="onion">Onion</div>'
      ], selectAllMarkup)
      const listBox = new ListBox(el)
      const selectAll = el.querySelector('[data-coreui-select-all]')

      expect(listBox._config.selectionLimit).toEqual(2)

      listBox.select('lettuce')
      expect(selectAll.getAttribute('aria-pressed')).toEqual('mixed')

      click(selectAll)
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(selectAll.getAttribute('aria-pressed')).toEqual('true')
      expect(selectAll).not.toHaveClass('indeterminate')

      click(selectAll)
      expect(listBox.getSelectedValues()).toEqual([])
    })
  })

  describe('indicator', () => {
    it('should not render an indicator by default', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(el.querySelector('.list-box-option-indicator')).toBeNull()
      expect(el.hasAttribute('data-coreui-indicator')).toBeFalse()
    })

    it('should render one indicator per option and never a second one', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { indicator: 'checkbox' })

      expect(el.querySelectorAll('.list-box-option-indicator').length).toEqual(5)
      expect(el.getAttribute('data-coreui-indicator')).toEqual('checkbox')

      const indicator = item(el, 'lettuce').querySelector('.list-box-option-indicator')
      expect(indicator).toHaveClass('check')
      expect(indicator.getAttribute('aria-hidden')).toEqual('true')

      listBox.select('tomato')
      listBox.update()
      listBox.update()

      expect(el.querySelectorAll('.list-box-option-indicator').length).toEqual(5)
      expect(item(el, 'lettuce').firstElementChild).toEqual(indicator)
    })

    it('should keep the option value out of the indicator markup', () => {
      const el = setMarkup(' data-coreui-indicator="checkbox"', [
        '<div class="list-box-option">Lettuce</div>',
        '<div class="list-box-option">Tomato</div>'
      ])
      const listBox = new ListBox(el)

      listBox.select('Lettuce')

      expect(listBox.getSelectedValues()).toEqual(['Lettuce'])
    })

    it('should mark the select all button as mixed for a partial selection', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple" data-coreui-indicator="checkbox"', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>'
      ], selectAllMarkup)
      const listBox = new ListBox(el)
      const selectAll = el.querySelector('[data-coreui-select-all]')

      expect(selectAll.getAttribute('aria-pressed')).toEqual('false')
      expect(selectAll.querySelectorAll('.list-box-option-indicator').length).toEqual(1)

      listBox.select('lettuce')
      expect(selectAll.getAttribute('aria-pressed')).toEqual('mixed')
      expect(selectAll).toHaveClass('indeterminate')

      listBox.select('tomato')
      expect(selectAll.getAttribute('aria-pressed')).toEqual('true')
      expect(selectAll).toHaveClass('selected')
      expect(selectAll).not.toHaveClass('indeterminate')
      expect(selectAll.querySelectorAll('.list-box-option-indicator').length).toEqual(1)

      listBox.clear()
      expect(selectAll.getAttribute('aria-pressed')).toEqual('false')
      expect(selectAll).not.toHaveClass('indeterminate')
    })
  })

  describe('events', () => {
    it('should fire select, selected and change', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)
      const order = []

      el.addEventListener('select.coreui.list-box', event => order.push(`select:${event.value}`))
      el.addEventListener('selected.coreui.list-box', event => order.push(`selected:${event.value}`))
      el.addEventListener('change.coreui.list-box', event => order.push(`change:${event.value.join(',')}`))

      listBox.select('tomato')

      expect(order).toEqual(['select:tomato', 'selected:tomato', 'change:tomato'])
    })

    it('should not select when the select event is prevented', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      el.addEventListener('select.coreui.list-box', event => event.preventDefault())
      listBox.select('tomato')

      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should fire deselect, deselected and change', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: 'tomato' })
      const order = []

      el.addEventListener('deselect.coreui.list-box', event => order.push(`deselect:${event.value}`))
      el.addEventListener('deselected.coreui.list-box', event => order.push(`deselected:${event.value}`))
      el.addEventListener('change.coreui.list-box', () => order.push('change'))

      listBox.deselect('tomato')

      expect(order).toEqual(['deselect:tomato', 'deselected:tomato', 'change'])
    })

    it('should not deselect when the deselect event is prevented', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: 'tomato' })

      el.addEventListener('deselect.coreui.list-box', event => event.preventDefault())
      listBox.deselect('tomato')

      expect(listBox.getSelectedValues()).toEqual(['tomato'])
    })

    it('should fire activate when the highlight moves', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)
      const values = []

      el.addEventListener('activate.coreui.list-box', event => values.push(event.value))

      listBox.next()
      listBox.next()

      expect(values).toEqual(['lettuce', 'tomato'])
    })

    it('should fire action on a link and in the none mode', () => {
      const el = setMarkup(' data-coreui-selection-mode="none"', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<a class="list-box-option" href="#docs" data-coreui-value="docs">Docs</a>'
      ])
      const listBox = new ListBox(el)
      const values = []

      el.addEventListener('action.coreui.list-box', event => values.push(event.value))

      click(item(el, 'lettuce'))
      item(el, 'docs').addEventListener('click', event => event.preventDefault())
      item(el, 'docs').click()

      expect(values).toEqual(['lettuce', 'docs'])
      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should leave Enter on a focused link to the browser and fire no action from the key', () => {
      const el = setMarkup('', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<a class="list-box-option" href="#docs" data-coreui-value="docs">Docs</a>'
      ])
      const listBox = new ListBox(el)
      const values = []

      el.addEventListener('action.coreui.list-box', event => values.push(event.value))
      listBox.setActive('docs')
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      item(el, 'docs').dispatchEvent(enter)

      expect(enter.defaultPrevented).toBeFalse()
      expect(values).toEqual([])
    })

    it('should fire action once when Enter in the field follows a link', () => {
      const el = setMarkup('', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<a class="list-box-option" href="#docs" data-coreui-value="docs">Docs</a>'
      ])
      fixtureEl.insertAdjacentHTML('beforeend', '<input id="field">')
      const field = fixtureEl.querySelector('#field')
      const listBox = new ListBox(el, { activeDescendant: field })
      const values = []

      el.addEventListener('action.coreui.list-box', event => values.push(event.value))
      item(el, 'docs').addEventListener('click', event => event.preventDefault())
      listBox.setActive('docs')
      keydown(field, 'Enter')

      expect(values).toEqual(['docs'])
    })
    it('should fire action before the selection on every activation, also of the selected option', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)
      const events = []

      el.addEventListener('change.coreui.list-box', event => events.push(`change ${event.value}`))
      el.addEventListener('action.coreui.list-box', event => events.push(`action ${event.value}`))

      click(item(el, 'lettuce'))
      click(item(el, 'lettuce'))
      listBox.setActive('lettuce')
      keydown(list(el), 'Enter')
      keydown(list(el), ' ')

      expect(events).toEqual(['action lettuce', 'change lettuce', 'action lettuce', 'action lettuce', 'action lettuce'])
    })

    it('should fire action on a click in multiple mode but not for a range, a ctrl click, select all or the methods', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', null, selectAllMarkup)
      const listBox = new ListBox(el)
      const values = []

      el.addEventListener('action.coreui.list-box', event => values.push(event.value))

      listBox.setActive('lettuce')
      click(item(el, 'cheese'), { shiftKey: true })
      click(item(el, 'tomato'), { ctrlKey: true })
      el.querySelector('[data-coreui-select-all]').click()
      keydown(list(el), 'a', { ctrlKey: true })
      listBox.select('onion')
      listBox.toggle('onion')
      expect(values).toEqual([])

      click(item(el, 'onion'))
      expect(values).toEqual(['onion'])
    })
  })

  describe('keyboard', () => {
    it('should move the highlight with the arrows without wrapping', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      keydown(list(el), 'ArrowDown')
      expect(listBox.getActive()).toEqual('lettuce')
      expect(item(el, 'lettuce')).toHaveClass('active')

      keydown(list(el), 'ArrowDown')
      expect(listBox.getActive()).toEqual('tomato')

      keydown(list(el), 'ArrowUp')
      keydown(list(el), 'ArrowUp')
      expect(listBox.getActive()).toEqual('lettuce')
    })

    it('should skip disabled and hidden options', () => {
      const el = setMarkup()
      item(el, 'tomato').setAttribute('hidden', '')
      const listBox = new ListBox(el)

      listBox.update()
      listBox.setActive('lettuce')
      keydown(list(el), 'ArrowDown')
      expect(listBox.getActive()).toEqual('onion')

      keydown(list(el), 'ArrowDown')
      expect(listBox.getActive()).toEqual('cheese')
    })

    it('should jump to the edges with Home and End', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      keydown(list(el), 'End')
      expect(listBox.getActive()).toEqual('cheese')

      keydown(list(el), 'Home')
      expect(listBox.getActive()).toEqual('lettuce')
    })

    it('should select with Space and Enter', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      keydown(list(el), 'ArrowDown')
      keydown(list(el), ' ')
      expect(listBox.getSelectedValues()).toEqual(['lettuce'])

      keydown(list(el), 'ArrowDown')
      keydown(list(el), 'Enter')
      expect(listBox.getSelectedValues()).toEqual(['tomato'])
    })

    it('should toggle with Space in multiple mode', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      keydown(list(el), 'ArrowDown')
      keydown(list(el), ' ')
      keydown(list(el), 'ArrowDown')
      keydown(list(el), ' ')
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])

      keydown(list(el), ' ')
      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
    })

    it('should extend the selection with shift and the arrows', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      keydown(list(el), 'ArrowDown')
      keydown(list(el), ' ')
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      keydown(list(el), 'ArrowDown', { shiftKey: true })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion'])
    })

    it('should drop the options a shift range leaves when it turns back, in one change', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })
      const changes = []

      el.querySelector('[data-coreui-value="lettuce"]').click()
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      el.addEventListener('change.coreui.list-box', () => changes.push(listBox.getSelectedValues()))
      keydown(list(el), 'ArrowUp', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])

      keydown(list(el), 'ArrowUp', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
      expect(changes).toEqual([['lettuce', 'tomato'], ['lettuce']])
    })

    it('should keep the options picked outside the shift range when it turns back', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: ['cheese'], selectionMode: 'multiple' })

      listBox.setActive('lettuce')
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      keydown(list(el), 'ArrowUp', { shiftKey: true })

      expect(listBox.getSelectedValues()).toEqual(['cheese', 'tomato'])
    })

    it('should start a new shift range after a plain arrow', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      el.querySelector('[data-coreui-value="lettuce"]').click()
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      keydown(list(el), 'ArrowDown')
      keydown(list(el), 'ArrowUp', { shiftKey: true })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
    })

    it('should start a new shift range from the option typeahead moved to', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      el.querySelector('[data-coreui-value="lettuce"]').click()
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      keydown(list(el), 'c')
      keydown(list(el), 'ArrowUp', { shiftKey: true })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion'])
    })

    it('should drop an option picked before once the range covered it and turned back', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: ['onion'], selectionMode: 'multiple' })

      el.querySelector('[data-coreui-value="lettuce"]').click()
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      keydown(list(el), 'ArrowDown', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['onion', 'lettuce', 'tomato'])

      keydown(list(el), 'ArrowUp', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])

      listBox.select('cheese')
      el.querySelector('[data-coreui-value="lettuce"]').click()
      keydown(list(el), 'End', { shiftKey: true })
      keydown(list(el), 'Home', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
    })

    it('should drop an option of the range that a filter hid for a while', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: ['tomato'], selectionMode: 'multiple' })
      const option = value => el.querySelector(`[data-coreui-value="${value}"]`)
      const shiftClick = value => option(value).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }))

      option('lettuce').click()
      shiftClick('cheese')
      listBox.filter('e')
      shiftClick('lettuce')
      expect(listBox.getSelectedValues()).toEqual(['tomato', 'lettuce', 'onion'])

      listBox.filter('')
      shiftClick('lettuce')
      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
    })

    it('should keep an option a filter hid while the range was made', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: ['tomato'], selectionMode: 'multiple' })
      const option = value => el.querySelector(`[data-coreui-value="${value}"]`)
      const shiftClick = value => option(value).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }))

      listBox.filter('e')
      option('lettuce').click()
      shiftClick('cheese')
      listBox.filter('')
      shiftClick('lettuce')

      expect(listBox.getSelectedValues()).toEqual(['tomato', 'lettuce'])
    })

    it('should start a new range after select all and after typeahead', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })
      const option = value => el.querySelector(`[data-coreui-value="${value}"]`)
      const shiftClick = value => option(value).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }))

      option('lettuce').click()
      shiftClick('onion')
      keydown(list(el), 'a', { ctrlKey: true })
      keydown(list(el), 'ArrowUp', { shiftKey: true })
      keydown(list(el), 'ArrowUp', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion', 'cheese'])

      listBox.clear()
      option('onion').click()
      keydown(list(el), 'End', { shiftKey: true })
      keydown(list(el), 't')
      keydown(list(el), 'Home', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['onion', 'cheese', 'lettuce', 'tomato'])
    })

    it('should drop nothing from a range once a click elsewhere or a letter came in between', () => {
      const el = setMarkup('', null, selectAllMarkup)
      const listBox = new ListBox(el, { selectionMode: 'multiple' })
      const option = value => el.querySelector(`[data-coreui-value="${value}"]`)
      const shiftClick = value => option(value).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }))

      option('lettuce').click()
      shiftClick('onion')
      el.querySelector('[data-coreui-select-all]').click()
      shiftClick('tomato')
      shiftClick('lettuce')
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion', 'cheese'])

      listBox.clear()
      option('lettuce').click()
      keydown(list(el), 'End', { shiftKey: true })
      keydown(list(el), 'c')
      keydown(list(el), 'ArrowUp', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion', 'cheese'])
    })

    it('should let a listener dispose of the list while a shift range changes it', () => {
      const errors = []
      const collect = event => {
        errors.push(event.message)
        event.preventDefault()
      }

      window.addEventListener('error', collect)

      for (const type of ['select', 'selected', 'deselect', 'deselected', 'change']) {
        const el = setMarkup()
        const listBox = new ListBox(el, { selectionMode: 'multiple' })
        const shiftClick = value => el.querySelector(`[data-coreui-value="${value}"]`)
          .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }))

        el.querySelector('[data-coreui-value="lettuce"]').click()

        if (type.startsWith('deselect')) {
          shiftClick('cheese')
        }

        el.addEventListener(`${type}.coreui.list-box`, () => listBox.dispose(), { once: true })
        shiftClick('tomato')
        expect(ListBox.getInstance(el)).toBeNull()
      }

      window.removeEventListener('error', collect)
      expect(errors).toEqual([])
    })

    it('should anchor a range that starts with nothing active', () => {
      fixtureEl.innerHTML = '<button type="button" id="toggle"></button><div class="list-box"></div>'
      const el = fixtureEl.querySelector('.list-box')
      const toggle = fixtureEl.querySelector('#toggle')
      const listBox = new ListBox(el, { activeDescendant: toggle, options: ['a', 'b', 'c'], selectionMode: 'multiple' })

      keydown(toggle, 'ArrowDown', { shiftKey: true })
      el.querySelectorAll('[role="option"]')[2].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }))

      expect(listBox.getSelectedValues()).toEqual(['a', 'b', 'c'])
    })

    it('should drop the far end of the range when shift-click, Home or End lands short of it', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })
      const option = value => el.querySelector(`[data-coreui-value="${value}"]`)
      const shiftClick = value => option(value).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }))

      option('tomato').click()
      shiftClick('cheese')
      expect(listBox.getSelectedValues()).toEqual(['tomato', 'onion', 'cheese'])

      shiftClick('onion')
      expect(listBox.getSelectedValues()).toEqual(['tomato', 'onion'])

      keydown(list(el), 'Home', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['tomato', 'lettuce'])
    })

    it('should extend the selection to the edge with shift Home and End', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      listBox.setActive('onion')
      keydown(list(el), 'End', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['onion', 'cheese'])

      listBox.clear()
      listBox.setActive('tomato')
      keydown(list(el), 'Home', { shiftKey: true })
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
    })

    it('should select everything with Ctrl+A in multiple mode only', () => {
      const el = setMarkup()
      const single = new ListBox(el)

      keydown(list(el), 'a', { ctrlKey: true })
      expect(single.getSelectedValues()).toEqual([])

      single.dispose()

      const multiple = new ListBox(el, { selectionMode: 'multiple' })
      keydown(list(el), 'a', { metaKey: true })
      expect(multiple.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion', 'cheese'])
    })

    it('should leave Ctrl+A and Cmd+A to a field the user types in', () => {
      fixtureEl.innerHTML = '<input type="text" id="field"><button type="button" id="toggle"></button><div class="list-box"></div>'
      const el = fixtureEl.querySelector('.list-box')
      const options = ['lettuce', 'tomato']

      for (const [id, taken] of [['field', []], ['toggle', options]]) {
        const field = fixtureEl.querySelector(`#${id}`)
        const listBox = new ListBox(el, { activeDescendant: field, options, selectionMode: 'multiple' })

        for (const modifier of ['ctrlKey', 'metaKey']) {
          const event = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true, [modifier]: true })
          field.dispatchEvent(event)

          expect(listBox.getSelectedValues()).toEqual(taken)
          expect(event.defaultPrevented).toBe(taken.length > 0)
        }

        listBox.dispose()
      }
    })

    it('should put the tab stop on the first selected option until the user moves', () => {
      const el = setMarkup()
      const stops = () => [...el.querySelectorAll('[tabindex="0"]')].map(option => option.dataset.coreuiValue)
      const listBox = new ListBox(el, { selected: ['cheese', 'onion'], selectionMode: 'multiple' })

      expect(stops()).toEqual(['onion'])

      listBox.deselect('onion')
      expect(stops()).toEqual(['cheese'])

      listBox.clear()
      expect(stops()).toEqual(['lettuce'])

      listBox.select('cheese')
      keydown(list(el), 'Home')
      expect(stops()).toEqual(['lettuce'])
    })

    it('should keep a tab stop when the active or selected option cannot take it', () => {
      const el = setMarkup()
      const stops = () => [...el.querySelectorAll('[tabindex="0"]')].map(option => option.dataset.coreuiValue)
      const listBox = new ListBox(el, { selected: 'tomato' })

      listBox.filter('onion')
      expect(stops()).toEqual(['onion'])

      listBox.filter('')
      expect(stops()).toEqual(['tomato'])
    })

    it('should move the highlight with typeahead', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      keydown(list(el), 'o')
      expect(listBox.getActive()).toEqual('onion')

      listBox.dispose()

      const second = new ListBox(el)
      keydown(list(el), 'c')
      expect(second.getActive()).toEqual('cheese')
    })

    it('should match a typed prefix over several keys', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      keydown(list(el), 't')
      keydown(list(el), 'o')
      expect(listBox.getActive()).toEqual('tomato')
    })

    it('should search a typed prefix from the first option when none is active', () => {
      const el = setMarkup('', [
        '<div class="list-box-option" data-coreui-value="avocado">Avocado</div>',
        '<div class="list-box-option" data-coreui-value="apple">Apple</div>',
        '<div class="list-box-option" data-coreui-value="apricot">Apricot</div>'
      ])
      const listBox = new ListBox(el)

      keydown(list(el), 'a')
      listBox.setActive(null)
      keydown(list(el), 'p')

      expect(listBox.getActive()).toEqual('apple')
    })

    it('should leave a shortcut out of the typeahead', () => {
      for (const modifiers of [{ ctrlKey: true }, { metaKey: true }]) {
        const el = setMarkup()
        const listBox = new ListBox(el)
        const active = listBox.getActive()

        keydown(list(el), 'o', modifiers)

        expect(listBox.getActive()).withContext(JSON.stringify(modifiers)).toEqual(active)

        listBox.dispose()
      }
    })

    it('should take a character typed with AltGr or Option into the typeahead', () => {
      for (const modifiers of [{ ctrlKey: true, altKey: true }, { altKey: true }]) {
        const el = setMarkup()
        const listBox = new ListBox(el)

        keydown(list(el), 'o', modifiers)

        expect(listBox.getActive()).withContext(JSON.stringify(modifiers)).toEqual('onion')

        listBox.dispose()
      }
    })

    it('should do nothing on a key of an IME composition', () => {
      for (const modifiers of [{ isComposing: true }, { keyCode: 229 }]) {
        for (const key of ['Enter', 'ArrowDown', 'o']) {
          const el = setMarkup()
          const listBox = new ListBox(el)
          const active = listBox.getActive()

          keydown(list(el), key, modifiers)

          expect(listBox.getActive()).withContext(key).toEqual(active)
          expect(listBox.getSelectedValues()).withContext(key).toEqual([])

          listBox.dispose()
        }
      }
    })

    it('should start the typeahead again after a character that matches nothing', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      keydown(list(el), 'z')
      keydown(list(el), 'o')

      expect(listBox.getActive()).toEqual('onion')
    })

    it('should not land the typeahead on a section label', () => {
      const el = setMarkup('', [])
      const options = [{ label: 'Greens', options: [{ value: 'lettuce', label: 'Lettuce' }] }]
      const listBox = new ListBox(el, { options, sectionsSelectable: true, selectionMode: 'multiple' })
      const active = listBox.getActive()

      keydown(list(el), 'g')

      expect(listBox.getActive()).toEqual(active)
    })

    it('should search from the position of an active section label and never land on one', () => {
      const el = setMarkup('', [])
      const items = [
        { label: 'Fruits', options: [{ value: 'apple', label: 'Apple' }, { value: 'banana', label: 'Banana' }] },
        { label: 'Berries', options: [{ value: 'blueberry', label: 'Blueberry' }, { value: 'cranberry', label: 'Cranberry' }] }
      ]
      const listBox = new ListBox(el, { options: items, sectionsSelectable: true, selectionMode: 'multiple' })

      keydown(list(el), 'End')
      keydown(list(el), 'ArrowUp')
      keydown(list(el), 'ArrowUp')
      keydown(list(el), 'b')

      expect(listBox.getActive()).toEqual('blueberry')
    })

    describe('the space during a search', () => {
      const option = (value, label = value) => `<div class="list-box-option" data-coreui-value="${value}">${label}</div>`
      const cities = [option('newark', 'Newark'), option('new-york', 'New York'), option('nice', 'Nice')]
      const fruit = [option('apple', 'Apple'), option('banana', 'Banana'), option('cherry', 'Cherry')]
      const press = (el, key, modifiers = {}) => {
        const event = new KeyboardEvent('keydown', {
          key, bubbles: true, cancelable: true, ...modifiers
        })
        list(el).dispatchEvent(event)
        return event
      }

      const type = (el, text) => {
        for (const key of text) {
          press(el, key)
        }
      }

      it('should continue the search when an option starts with the typed text and a space', () => {
        const el = setMarkup('', cities)
        const listBox = new ListBox(el, { selectionMode: 'multiple' })

        type(el, 'new')
        const event = press(el, ' ')

        expect(event.defaultPrevented).toBeTrue()
        expect(listBox.getActive()).toEqual('new-york')
        expect(listBox.getSelectedValues()).toEqual([])
      })

      it('should activate the option when no option continues the search', () => {
        const el = setMarkup('', fruit)
        const listBox = new ListBox(el, { selectionMode: 'multiple' })

        type(el, 'b')
        press(el, ' ')

        expect(listBox.getSelectedValues()).toEqual(['banana'])
      })

      it('should activate the option after an arrow key ended the search', () => {
        const el = setMarkup('', cities)
        const listBox = new ListBox(el, { selectionMode: 'multiple' })

        type(el, 'new')
        press(el, 'ArrowDown')
        press(el, ' ')

        expect(listBox.getSelectedValues()).toEqual(['new-york'])
      })

      it('should activate the option after Home ended the search', () => {
        const el = setMarkup('', cities)
        const listBox = new ListBox(el, { selectionMode: 'multiple' })

        type(el, 'new')
        press(el, 'Home')
        press(el, ' ')

        expect(listBox.getSelectedValues()).toEqual(['newark'])
      })

      it('should not continue the search on a shortcut with the space', () => {
        for (const modifiers of [{ ctrlKey: true }, { metaKey: true }]) {
          const el = setMarkup('', cities)
          const listBox = new ListBox(el, { selectionMode: 'multiple' })

          type(el, 'new')
          press(el, ' ', modifiers)

          expect(listBox.getActive()).withContext(JSON.stringify(modifiers)).toEqual('newark')

          listBox.dispose()
        }
      })
    })

    it('should read the typeahead text from the option label', () => {
      const el = setMarkup('', [
        '<div class="list-box-option" data-coreui-value="lettuce"><span class="list-box-option-label">Lettuce</span><span class="list-box-option-description">Crisp</span></div>',
        '<div class="list-box-option" data-coreui-value="tomato"><span class="list-box-option-label">Tomato</span><span class="list-box-option-description">Ripe</span></div>'
      ])
      const listBox = new ListBox(el)

      keydown(list(el), 't')
      expect(listBox.getActive()).toEqual('tomato')
    })

    it('should not run typeahead when it is turned off', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { typeahead: false })

      keydown(list(el), 'o')

      expect(listBox.getActive()).toBeNull()
    })
  })

  describe('activeDescendant', () => {
    it('should take the list out of the Tab order, since the field keeps the focus', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box"><div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>',
        '<div class="list-box" id="roving"><div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '</div></div>'
      ].join('')

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: fixtureEl.querySelector('#field') })
      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('#roving'))

      expect(fixtureEl.querySelector('.list-box-options').getAttribute('tabindex')).toBe('-1')
      expect(fixtureEl.querySelector('#roving .list-box-options').hasAttribute('tabindex')).toBeFalse()
    })

    it('should keep one linked option in the Tab order of a list without a field', () => {
      const el = setMarkup('', [
        '<a class="list-box-option" href="#docs" data-coreui-value="docs">Docs</a>',
        '<a class="list-box-option" href="#blog" data-coreui-value="blog">Blog</a>'
      ])
      const listBox = new ListBox(el, { selectionMode: 'none' })
      const stops = () => [...el.querySelectorAll('.list-box-option')].map(option => option.getAttribute('tabindex'))

      expect(stops()).toEqual(['0', '-1'])

      listBox.setActive('blog')

      expect(stops()).toEqual(['-1', '0'])
    })

    it('should take a linked option out of the Tab order, also after an update', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box"><div class="list-box-options">',
        '<a class="list-box-option" href="#docs" data-coreui-value="docs">Docs</a>',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>'
      ].join('')

      const listBox = new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: '#field' })
      const [link, option] = fixtureEl.querySelectorAll('.list-box-option')

      expect(link.getAttribute('tabindex')).toBe('-1')
      expect(option.hasAttribute('tabindex')).toBeFalse()

      listBox.setActive('docs')

      expect(link.getAttribute('tabindex')).toBe('-1')
    })

    it('should keep the focus in the field when the list is pressed', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<input type="text" id="other">',
        '<div class="list-box" id="paired"><div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>',
        '<div class="list-box" id="roving"><div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '</div></div>'
      ].join('')
      const press = option => {
        const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
        option.dispatchEvent(event)
        return event.defaultPrevented
      }

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('#paired'), { activeDescendant: fixtureEl.querySelector('#field') })
      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('#roving'))

      fixtureEl.querySelector('#field').focus()

      expect(press(fixtureEl.querySelector('#paired .list-box-option'))).toBeTrue()
      expect(press(fixtureEl.querySelector('#paired .list-box-options'))).toBeTrue()
      expect(press(fixtureEl.querySelector('#roving .list-box-option'))).toBeFalse()

      fixtureEl.querySelector('#other').focus()

      expect(press(fixtureEl.querySelector('#paired .list-box-option'))).toBeTrue()
    })

    it('should keep the focus in the field when the empty or loading row is pressed, and leave a press on a text field to the browser', () => {
      fixtureEl.innerHTML = [
        '<div class="list-box">',
        '<input type="search" class="list-box-search" data-coreui-list-box-search>',
        '<div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>'
      ].join('')
      const search = fixtureEl.querySelector('.list-box-search')
      const press = element => {
        const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
        element.dispatchEvent(event)
        return event.defaultPrevented
      }

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: search, emptyLabel: 'No results', loading: true })
      search.focus()

      expect(press(fixtureEl.querySelector('.list-box-empty'))).toBeTrue()
      expect(press(fixtureEl.querySelector('.list-box-loading'))).toBeTrue()
      expect(press(search)).toBeFalse()
    })

    it('should leave a press on its own search field to the browser when the field is on the page', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box"><div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>'
      ].join('')
      const field = fixtureEl.querySelector('#field')

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: field, search: true })
      fixtureEl.querySelector('.list-box').prepend(document.createElement('textarea'), document.createElement('select'), Object.assign(document.createElement('div'), { contentEditable: 'true' }))
      field.focus()

      for (const control of fixtureEl.querySelectorAll('.list-box-search, textarea, select, [contenteditable]')) {
        const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
        control.dispatchEvent(event)

        expect(event.defaultPrevented).withContext(control.tagName).toBeFalse()
      }
    })

    it('should move the focus to the field when the list is pressed with a mouse while the focus is elsewhere, but not on touch or pen', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<input type="text" id="other">',
        '<div class="list-box"><div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>'
      ].join('')
      const field = fixtureEl.querySelector('#field')
      const other = fixtureEl.querySelector('#other')
      const option = fixtureEl.querySelector('.list-box-option')
      const pointerDown = pointerType => option.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType }))

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: field })

      other.focus()
      pointerDown('touch')

      expect(document.activeElement).toBe(other)

      option.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2, pointerType: 'mouse' }))

      expect(document.activeElement).toBe(other)

      pointerDown('pen')

      expect(document.activeElement).toBe(other)

      pointerDown('mouse')

      expect(document.activeElement).toBe(field)
    })

    it('should not scroll to the field when a press moves the focus there', () => {
      fixtureEl.innerHTML = [
        '<div id="scroller" style="height: 100px; overflow: auto">',
        '<input type="text" id="field">',
        '<div style="height: 3000px"></div>',
        '<div class="list-box"><div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div></div>'
      ].join('')
      const scroller = fixtureEl.querySelector('#scroller')
      const field = fixtureEl.querySelector('#field')

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: field })
      scroller.scrollTop = scroller.scrollHeight
      const scrolled = scroller.scrollTop
      fixtureEl.querySelector('.list-box-option').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))

      expect(scrolled).toBeGreaterThan(0)
      expect(document.activeElement).toBe(field)
      expect(scroller.scrollTop).toBe(scrolled)
    })

    it('should leave the focus where it is when a list without a field is pressed', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="other">',
        '<div class="list-box"><div class="list-box-options">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>'
      ].join('')
      const other = fixtureEl.querySelector('#other')

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('.list-box'))

      other.focus()
      fixtureEl.querySelector('.list-box-option').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }))

      expect(document.activeElement).toBe(other)
    })

    it('should leave a press on a list that is its own field to the browser', () => {
      fixtureEl.innerHTML = [
        '<div class="list-box"><div class="list-box-options" tabindex="0">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>'
      ].join('')
      const list = fixtureEl.querySelector('.list-box-options')

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: list, emptyLabel: 'No results' })

      const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      list.querySelector('.list-box-option').dispatchEvent(press)
      const emptyPress = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      fixtureEl.querySelector('.list-box-empty').dispatchEvent(emptyPress)

      expect(press.defaultPrevented).toBeFalse()
      expect(emptyPress.defaultPrevented).toBeTrue()
    })

    it('should keep the list a Tab stop when the list itself is the field', () => {
      fixtureEl.innerHTML = [
        '<div class="list-box"><div class="list-box-options" tabindex="0">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div></div>'
      ].join('')
      const list = fixtureEl.querySelector('.list-box-options')

      // eslint-disable-next-line no-new
      new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: list })

      expect(list.getAttribute('tabindex')).toBe('0')
    })

    it('should leave letters typed in a text field to the field rather than the typeahead', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '</div>'
      ].join('')

      const field = fixtureEl.querySelector('#field')
      const listBox = new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: field })

      listBox.setActive('lettuce')
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true, cancelable: true }))

      expect(listBox.getActive()).toEqual('lettuce')
    })

    it('should leave the keys of its field alone while the list is inert', () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="field"></button>',
        '<div inert><div class="list-box">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '</div></div>'
      ].join('')

      const field = fixtureEl.querySelector('#field')
      const listBox = new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: field })
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
      field.dispatchEvent(event)

      expect(event.defaultPrevented).toBeFalse()
      expect(listBox.getActive()).toBeNull()
    })

    it('should leave the keys of its field alone while the list is out of the document', () => {
      fixtureEl.innerHTML = [
        '<button type="button" id="field"></button>',
        '<div class="list-box">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '</div>'
      ].join('')

      const field = fixtureEl.querySelector('#field')
      const el = fixtureEl.querySelector('.list-box')
      const listBox = new ListBox(el, { activeDescendant: field })
      el.remove()

      for (const key of ['ArrowDown', 'End', 't']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        field.dispatchEvent(event)

        expect(event.defaultPrevented).withContext(key).toBeFalse()
      }

      expect(listBox.getActive()).toBeNull()
    })

    it('should drop its references on the field while the list is out of the document, and restore them on focus', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div>'
      ].join('')

      const field = fixtureEl.querySelector('#field')
      const el = fixtureEl.querySelector('.list-box')
      const listBox = new ListBox(el, { activeDescendant: field })

      listBox.setActive('lettuce')
      el.remove()
      listBox.update()

      expect(field.getAttribute('aria-controls')).toBeNull()
      expect(field.getAttribute('aria-activedescendant')).toBeNull()

      fixtureEl.append(el)
      field.focus()

      expect(field.getAttribute('aria-controls')).toEqual(el.id)
      expect(field.getAttribute('aria-activedescendant')).toEqual(item(el, 'lettuce').id)
    })

    it('should keep the focus in the field and follow the highlight', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '</div>'
      ].join('')

      const field = fixtureEl.querySelector('#field')
      const el = fixtureEl.querySelector('.list-box')
      const listBox = new ListBox(el, { activeDescendant: '#field' })

      expect(field.getAttribute('aria-controls')).toEqual(el.id)
      expect(item(el, 'lettuce').id).toMatch(/^list-box-option-/)
      expect(item(el, 'lettuce').getAttribute('tabindex')).toBeNull()

      field.focus()
      keydown(field, 'ArrowDown')

      expect(listBox.getActive()).toEqual('lettuce')
      expect(field.getAttribute('aria-activedescendant')).toEqual(item(el, 'lettuce').id)
      expect(document.activeElement).toEqual(field)

      keydown(field, 'Enter')
      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
    })

    it('should leave the space bar and Home/End to a text field', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '</div>'
      ].join('')

      const field = fixtureEl.querySelector('#field')
      const el = fixtureEl.querySelector('.list-box')
      const listBox = new ListBox(el, { activeDescendant: '#field' })

      field.focus()
      keydown(field, 'ArrowDown')

      keydown(field, ' ')
      expect(listBox.getSelectedValues()).toEqual([])

      keydown(field, 'End')
      expect(listBox.getActive()).toEqual('lettuce')
    })
  })

  describe('update', () => {
    it('should pick up options added to the DOM', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      list(el).insertAdjacentHTML('beforeend', '<div class="list-box-option" data-coreui-value="bacon">Bacon</div>')
      listBox.update()

      expect(item(el, 'bacon').getAttribute('role')).toEqual('option')

      listBox.select('bacon')
      expect(listBox.getSelectedValues()).toEqual(['bacon'])
    })

    it('should keep the selection of an option that was hidden', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selected: 'tomato' })

      item(el, 'tomato').setAttribute('hidden', '')
      listBox.update()

      expect(listBox.getSelectedValues()).toEqual(['tomato'])
    })

    it('should drop the highlight when the active option disappears', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      listBox.setActive('tomato')
      item(el, 'tomato').remove()
      listBox.update()

      expect(listBox.getActive()).toBeNull()
    })

    it('should leave the empty state of a list on the page to its status row', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
        announcer.remove()
      }

      try {
        const el = setMarkup('', [])
        const listBox = new ListBox(el)

        listBox.update()
        vi.advanceTimersByTime(1000)

        expect(el.querySelector('.list-box-empty').textContent).toEqual('No results found')
        expect(document.querySelector('[data-coreui-live-announcer]')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('should show the empty state when nothing is left to navigate', () => {
      const el = setMarkup('', [
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>'
      ])
      const listBox = new ListBox(el)
      const empty = el.querySelector('.list-box-empty')

      expect(empty.textContent).toEqual('')
      expect(empty.hasAttribute('hidden')).toBeFalse()
      expect(empty.getAttribute('role')).toEqual('status')
      expect(list(el).contains(empty)).toBeFalse()
      expect(el.querySelector('.list-box-loading').nextElementSibling).toBe(empty)

      item(el, 'lettuce').setAttribute('hidden', '')
      listBox.update()

      expect(el.querySelector('.list-box-empty')).toBe(empty)
      expect(empty.textContent).toEqual('No results found')

      const observer = new MutationObserver(() => {})
      observer.observe(empty, { characterData: true, childList: true, subtree: true })
      listBox.update()
      expect(observer.takeRecords()).toHaveSize(0)
      observer.disconnect()
    })

    it('should write the empty state from emptyLabel, leave it out for an empty label, and remove it on dispose', () => {
      const el = setMarkup('', ['<div class="list-box-option" data-coreui-value="lettuce" hidden>Lettuce</div>'])
      const listBox = new ListBox(el, { emptyLabel: 'No vegetables' })

      expect(el.querySelectorAll('.list-box-empty')).toHaveSize(1)
      expect(el.querySelector('.list-box-empty').textContent).toEqual('No vegetables')
      expect(el.querySelector('.list-box-empty').textContent).not.toEqual('')

      listBox.dispose()
      expect(el.querySelector('.list-box-empty')).toBeNull()

      // eslint-disable-next-line no-new
      new ListBox(el, { emptyLabel: '' })
      expect(el.querySelector('.list-box-empty')).toBeNull()
    })

    it('should leave the empty row out when the options sit on the list box element itself', () => {
      fixtureEl.innerHTML = '<div class="list-box"><div class="list-box-option" data-coreui-value="a" hidden>A</div></div>'
      const el = fixtureEl.querySelector('.list-box')
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(el.querySelector('.list-box-empty')).toBeNull()
      expect(el.parentElement.querySelector('.list-box-empty')).toBeNull()
    })

    it('should show the empty state when only disabled options are left on the screen', () => {
      const el = setMarkup('', [
        '<div class="list-box-option" data-coreui-value="lettuce" hidden>Lettuce</div>',
        '<div class="list-box-option disabled" data-coreui-value="ham">Ham</div>'
      ])
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(el.querySelector('.list-box-empty').textContent).not.toEqual('')
    })
  })

  describe('first, last, next, prev and setActive', () => {
    it('should move the highlight', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      listBox.first()
      expect(listBox.getActive()).toEqual('lettuce')

      listBox.last()
      expect(listBox.getActive()).toEqual('cheese')

      listBox.prev()
      expect(listBox.getActive()).toEqual('onion')

      listBox.next()
      expect(listBox.getActive()).toEqual('cheese')

      listBox.setActive('tomato')
      expect(listBox.getActive()).toEqual('tomato')
      expect(item(el, 'tomato')).toHaveClass('active')
    })
  })

  describe('focusActive', () => {
    it('should focus the highlighted option', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      listBox.setActive('onion')
      listBox.focusActive()

      expect(document.activeElement).toEqual(item(el, 'onion'))
    })

    it('should focus the first navigable option when nothing is highlighted', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      listBox.focusActive()

      expect(listBox.getActive()).toEqual('lettuce')
      expect(document.activeElement).toEqual(item(el, 'lettuce'))
    })

    it('should leave the focus alone when the list drives a field', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div>'
      ].join('')

      const field = fixtureEl.querySelector('#field')
      const listBox = new ListBox(fixtureEl.querySelector('.list-box'), { activeDescendant: '#field' })

      field.focus()
      listBox.focusActive()

      expect(document.activeElement).toEqual(field)
      expect(listBox.getActive()).toBeNull()
      expect(field.hasAttribute('aria-activedescendant')).toBeFalse()
    })
  })

  describe('dispose', () => {
    it('should remove the checkbox indicators it added to the options, the section labels and the select all button', () => {
      const el = setMarkup('', [
        '<div class="list-box-section">',
        '<div class="list-box-section-label">Veggies</div>',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
        '</div>'
      ], selectAllMarkup)
      const elements = el.querySelectorAll('*').length
      const listBox = new ListBox(el, { indicator: 'checkbox', sectionsSelectable: true, selectionMode: 'multiple' })

      expect(el.querySelectorAll('.list-box-option-indicator')).toHaveSize(4)

      listBox.dispose()

      expect(el.querySelectorAll('*').length).toEqual(elements)
    })

    it('should leave the indicators alone when it did not add any', () => {
      const el = setMarkup('', ['<div class="list-box-option" data-coreui-value="a"><span class="check list-box-option-indicator"></span>A</div>'])

      new ListBox(el).dispose()

      expect(el.querySelectorAll('.list-box-option-indicator')).toHaveSize(1)
    })

    it('should remove the header, counter, search field and list it built', () => {
      fixtureEl.innerHTML = '<div class="list-box"></div>'
      const el = fixtureEl.querySelector('.list-box')

      new ListBox(el, { counter: true, options: [{ value: 'a', label: 'A' }], search: true }).dispose()

      expect(el.childElementCount).toEqual(0)

      // eslint-disable-next-line no-new
      new ListBox(el, { options: [{ value: 'a', label: 'A' }] })

      expect(el.querySelector('[data-coreui-list-box-counter], .list-box-header, .list-box-search')).toBeNull()
    })

    it('should give a page list its own children back after setOptions rendered into it', () => {
      fixtureEl.innerHTML = '<div class="list-box"><div class="list-box-options" aria-label="Fruit"><div class="list-box-option" data-coreui-value="x">X</div></div></div>'
      const el = fixtureEl.querySelector('.list-box')
      const list = el.querySelector('.list-box-options')
      const listBox = new ListBox(el)

      listBox.setOptions([{ value: 'a', label: 'A' }])
      listBox.setOptions([{ value: 'b', label: 'B' }])
      listBox.dispose()

      expect([...list.querySelectorAll('.list-box-option')].map(option => option.dataset.coreuiValue)).toEqual(['x'])
    })

    it('should remove a counter it added to a header from the markup', () => {
      fixtureEl.innerHTML = '<div class="list-box"><div class="list-box-header"><span>Fruit</span></div><div class="list-box-options" aria-label="Fruit"><div class="list-box-option" data-coreui-value="a">A</div></div></div>'
      const el = fixtureEl.querySelector('.list-box')

      new ListBox(el, { counter: true }).dispose()

      expect(el.querySelector('.list-box-header').innerHTML).toEqual('<span>Fruit</span>')
    })

    it('should give a page list its own children back after rendering options into it', () => {
      fixtureEl.innerHTML = '<div class="list-box"><div class="list-box-options" aria-label="Fruit"><span class="page-note">Pick one</span></div></div>'
      const el = fixtureEl.querySelector('.list-box')
      const list = el.querySelector('.list-box-options')

      new ListBox(el, { options: [{ value: 'a', label: 'A' }] }).dispose()

      expect(list.innerHTML).toEqual('<span class="page-note">Pick one</span>')
    })

    it('should stop reacting and clean the field up', () => {
      fixtureEl.innerHTML = [
        '<input type="text" id="field">',
        '<div class="list-box">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div>'
      ].join('')

      const field = fixtureEl.querySelector('#field')
      const el = fixtureEl.querySelector('.list-box')
      const listBox = new ListBox(el, { activeDescendant: field })

      listBox.setActive('lettuce')
      expect(field.getAttribute('aria-activedescendant')).not.toBeNull()

      listBox.dispose()

      expect(ListBox.getInstance(el)).toBeNull()
      expect(el.hasAttribute('data-coreui-indicator')).toBeFalse()
      expect(field.getAttribute('aria-activedescendant')).toBeNull()
      expect(field.getAttribute('aria-controls')).toBeNull()

      keydown(field, 'ArrowDown')
      expect(field.getAttribute('aria-activedescendant')).toBeNull()
    })
  })

  describe('options', () => {
    const setEmptyMarkup = (attrs = '') => {
      fixtureEl.innerHTML = `<div class="list-box"${attrs}></div>`
      return fixtureEl.querySelector('.list-box')
    }

    it('should take an empty options array as an empty list, not as a cue to read the markup', () => {
      const el = setMarkup('', ['<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>'])
      const listBox = new ListBox(el, { options: [] })

      expect(el.querySelectorAll('.list-box-option')).toHaveSize(0)
      expect(listBox.getOptions()).toEqual([])
      expect(el.querySelector('.list-box-empty').textContent).not.toEqual('')
    })

    it('should disable every option of a disabled group', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, {
        options: [
          { label: 'Meat', disabled: true, options: [{ value: 'ham', label: 'Ham' }] },
          { value: 'lettuce', label: 'Lettuce' }
        ]
      })

      click(item(el, 'ham'))

      expect(item(el, 'ham').getAttribute('aria-disabled')).toEqual('true')
      expect(listBox.getSelectedValues()).toEqual([])
      expect(listBox.getOptions()[0].disabled).toBeTrue()
    })

    it('should enable the options of a group again when setOptions drops the group flag', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, { options: [{ label: 'Meat', disabled: true, options: [{ value: 'ham', label: 'Ham' }] }] })
      const items = listBox.getOptions()

      items[0].disabled = false
      listBox.setOptions(items)

      expect(item(el, 'ham').hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should render flat options and create the options element', () => {
      const el = setEmptyMarkup()
      const listBox = new ListBox(el, {
        options: [
          { value: 'lettuce', label: 'Lettuce' },
          { value: 'tomato', label: 'Tomato' }
        ]
      })

      expect(list(el)).not.toBeNull()
      expect(list(el).getAttribute('role')).toEqual('listbox')
      expect(el.querySelectorAll('.list-box-option')).toHaveSize(2)
      expect(item(el, 'lettuce').textContent).toEqual('Lettuce')
      expect(item(el, 'tomato').getAttribute('role')).toEqual('option')
      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should render sections', () => {
      const el = setEmptyMarkup()
      // eslint-disable-next-line no-new
      new ListBox(el, {
        options: [
          { label: 'Veggies', options: [{ value: 'lettuce', label: 'Lettuce' }] },
          { label: 'Protein', options: [{ value: 'ham', label: 'Ham' }] }
        ]
      })

      const sections = el.querySelectorAll('.list-box-section')

      expect(sections).toHaveSize(2)
      expect(sections[0].getAttribute('role')).toEqual('group')

      const label = sections[0].querySelector('.list-box-section-label')

      expect(label.textContent).toEqual('Veggies')
      expect(sections[0].getAttribute('aria-labelledby')).toEqual(label.id)
      expect(sections[0].querySelector('.list-box-option')).toEqual(item(el, 'lettuce'))
    })

    it('should render a description', () => {
      const el = setEmptyMarkup()
      // eslint-disable-next-line no-new
      new ListBox(el, {
        options: [{ value: 'free', label: 'Free', description: 'One project' }]
      })

      expect(item(el, 'free').querySelector('.list-box-option-label').textContent).toEqual('Free')
      expect(item(el, 'free').querySelector('.list-box-option-description').textContent).toEqual('One project')
    })

    it('should render a disabled option', () => {
      const el = setEmptyMarkup()
      const listBox = new ListBox(el, {
        options: [
          { value: 'lettuce', label: 'Lettuce' },
          { value: 'tomato', label: 'Tomato', disabled: true }
        ]
      })

      expect(item(el, 'tomato').classList.contains('disabled')).toBeTrue()
      expect(item(el, 'tomato').getAttribute('aria-disabled')).toEqual('true')

      listBox.select('tomato')
      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should take the initial selection from the options', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, {
        options: [
          { value: 'lettuce', label: 'Lettuce', selected: true },
          { value: 'tomato', label: 'Tomato' },
          { value: 'onion', label: 'Onion', selected: true }
        ]
      })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'onion'])
      expect(item(el, 'lettuce').getAttribute('aria-selected')).toEqual('true')
    })

    it('should take a disabled option marked selected into the initial selection', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, {
        options: [
          { value: 'lettuce', label: 'Lettuce', selected: true },
          {
            value: 'ham', label: 'Ham', disabled: true, selected: true
          }
        ]
      })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'ham'])
      expect(item(el, 'ham')).toHaveClass('selected')
    })

    it('should replace the markup already present in the options', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, {
        options: [{ value: 'ham', label: 'Ham' }]
      })

      expect(el.querySelectorAll('.list-box-option')).toHaveSize(1)
      expect(item(el, 'lettuce')).toBeNull()
      expect(listBox.getOptions()).toEqual([{ value: 'ham', label: 'Ham' }])
    })

    it('should keep the empty state element when rendering', () => {
      fixtureEl.innerHTML = [
        '<div class="list-box">',
        '<div class="list-box-options" aria-label="Results">',
        '<div class="list-box-empty">No results</div>',
        '</div>',
        '</div>'
      ].join('')

      const el = fixtureEl.querySelector('.list-box')
      const listBox = new ListBox(el, { options: [{ value: 'ham', label: 'Ham' }] })

      expect(el.querySelector('.list-box-empty').textContent).toEqual('')

      listBox.setOptions([])
      expect(el.querySelectorAll('.list-box-option')).toHaveSize(0)
      expect(el.querySelector('.list-box-empty').textContent).not.toEqual('')
    })

    it('should normalize the options', () => {
      const el = setEmptyMarkup()
      const listBox = new ListBox(el, {
        options: [
          { value: 'lettuce' },
          { label: 'Tomato' },
          {
            label: 'Protein', options: [{
              value: 'ham', label: 'Ham', description: 'Cured', disabled: true
            }]
          }
        ]
      })

      expect(listBox.getOptions()).toEqual([
        { value: 'lettuce', label: 'lettuce' },
        { value: 'Tomato', label: 'Tomato' },
        {
          label: 'Protein', options: [{
            value: 'ham', label: 'Ham', description: 'Cured', disabled: true
          }]
        }
      ])
    })

    it('should keep the selection of the values the new options no longer carry', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, {
        options: [
          { value: 'lettuce', label: 'Lettuce' },
          { value: 'tomato', label: 'Tomato' },
          { value: 'onion', label: 'Onion' }
        ]
      })

      listBox.selectAll()
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion'])

      const changed = []
      el.addEventListener('change.coreui.list-box', event => changed.push(event.value))

      listBox.setOptions([
        { value: 'tomato', label: 'Tomato' },
        { value: 'cheese', label: 'Cheese' }
      ])

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion'])
      expect(changed).toEqual([])
      expect(item(el, 'tomato').classList.contains('selected')).toBeTrue()
      expect(item(el, 'cheese').classList.contains('selected')).toBeFalse()
    })

    it('should replace a value the new options no longer carry in single selection mode', () => {
      const el = setEmptyMarkup()
      const listBox = new ListBox(el, { options: [{ value: 'lettuce', label: 'Lettuce' }], selected: 'lettuce' })
      const events = []

      el.addEventListener('deselected.coreui.list-box', event => events.push(`deselected:${event.value}`))
      el.addEventListener('change.coreui.list-box', event => events.push(`change:${event.value}`))

      listBox.setOptions([{ value: 'tomato', label: 'Tomato' }])
      click(item(el, 'tomato'))

      expect(listBox.getSelectedValues()).toEqual(['tomato'])
      expect(events).toEqual(['deselected:lettuce', 'change:tomato'])
    })

    it('should count the values the new options no longer carry against the selection limit', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, {
        options: [
          { value: 'lettuce', label: 'Lettuce' },
          { value: 'tomato', label: 'Tomato' }
        ],
        selectionLimit: 2
      })
      const reported = []

      el.addEventListener('selectionLimit.coreui.list-box', event => reported.push(event.value))

      listBox.selectAll()
      listBox.setOptions([{ value: 'onion', label: 'Onion' }])
      click(item(el, 'onion'))

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(reported).toEqual(['onion'])
    })

    it('should clear the values the new options no longer carry', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, { options: [{ value: 'lettuce', label: 'Lettuce' }], selected: 'lettuce' })
      const changed = []

      listBox.setOptions([{ value: 'tomato', label: 'Tomato' }])
      el.addEventListener('change.coreui.list-box', event => changed.push(event.value))
      listBox.clear()

      expect(listBox.getSelectedValues()).toEqual([])
      expect(changed).toEqual([[]])
    })

    it('should deselect a value the new options no longer carry', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, { options: [{ value: 'lettuce', label: 'Lettuce' }], selected: 'lettuce' })
      const changed = []

      listBox.setOptions([{ value: 'tomato', label: 'Tomato' }])
      el.addEventListener('change.coreui.list-box', event => changed.push(event.value))
      listBox.deselect('lettuce')

      expect(listBox.getSelectedValues()).toEqual([])
      expect(changed).toEqual([[]])
    })

    it('should keep the held value over an option marked selected in single selection mode', () => {
      const el = setEmptyMarkup()
      const listBox = new ListBox(el, { options: [{ value: 'lettuce', label: 'Lettuce' }], selected: 'lettuce' })
      const changed = []

      el.addEventListener('change.coreui.list-box', event => changed.push(event.value))
      listBox.setOptions([{ value: 'tomato', label: 'Tomato', selected: true }])

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
      expect(changed).toEqual([])
    })

    it('should keep a selected value that comes back disabled', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, { options: [{ value: 'lettuce', label: 'Lettuce' }], selected: 'lettuce' })

      listBox.setOptions([{ value: 'lettuce', label: 'Lettuce', disabled: true }])

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
      expect(item(el, 'lettuce').classList.contains('selected')).toBeTrue()
    })

    it('should fire change when setOptions marks a value that was not selected', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, { options: [{ value: 'lettuce', label: 'Lettuce' }], selected: 'lettuce' })
      const changed = []

      el.addEventListener('change.coreui.list-box', event => changed.push(event.value))
      listBox.setOptions([{ value: 'tomato', label: 'Tomato', selected: true }])

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
      expect(changed).toEqual([['lettuce', 'tomato']])
    })

    it('should keep the selection mode when setOptions marks several options', () => {
      const items = [
        { value: 'lettuce', label: 'Lettuce', selected: true },
        { value: 'tomato', label: 'Tomato', selected: true }
      ]
      const single = new ListBox(setEmptyMarkup(), { options: [] })

      single.setOptions(items)
      expect(single.getSelectedValues()).toEqual(['lettuce'])

      const none = new ListBox(setEmptyMarkup(' data-coreui-selection-mode="none"'), { options: [] })

      none.setOptions(items)
      expect(none.getSelectedValues()).toEqual([])
    })

    it('should take a disabled option marked selected into the selection on setOptions', () => {
      const el = setEmptyMarkup(' data-coreui-selection-mode="multiple"')
      const listBox = new ListBox(el, { options: [{ value: 'lettuce', label: 'Lettuce' }] })

      listBox.setOptions([
        { value: 'lettuce', label: 'Lettuce', selected: true },
        {
          value: 'ham', label: 'Ham', disabled: true, selected: true
        }
      ])

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'ham'])
    })

    it('should not fire change when the selection survived the rebuild', () => {
      const el = setEmptyMarkup()
      const listBox = new ListBox(el, {
        options: [{ value: 'lettuce', label: 'Lettuce' }],
        selected: 'lettuce'
      })

      const spy = jasmine.createSpy('change')
      el.addEventListener('change.coreui.list-box', spy)

      listBox.setOptions([
        { value: 'lettuce', label: 'Lettuce' },
        { value: 'tomato', label: 'Tomato' }
      ])

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
      expect(spy).not.toHaveBeenCalled()
    })

    it('should escape the labels by default and sanitize them with html', () => {
      const el = setEmptyMarkup()
      const listBox = new ListBox(el, {
        options: [{ value: 'a', label: '<span>Ok</span>' }]
      })

      expect(item(el, 'a').textContent).toEqual('<span>Ok</span>')
      expect(item(el, 'a').querySelector('span')).toBeNull()

      listBox.dispose()

      const html = setEmptyMarkup()
      // eslint-disable-next-line no-new
      new ListBox(html, {
        html: true,
        options: [{ value: 'a', label: '<span>Ok</span><script>alert(1)</script>' }]
      })

      expect(item(html, 'a').querySelector('span').textContent).toEqual('Ok')
      expect(item(html, 'a').querySelector('script')).toBeNull()
    })

    it('should keep unsanitized html when sanitize is false', () => {
      const el = setEmptyMarkup()
      // eslint-disable-next-line no-new
      new ListBox(el, {
        html: true,
        options: [{ value: 'a', label: '<em>Ok</em>' }],
        sanitize: false
      })

      expect(item(el, 'a').querySelector('em').textContent).toEqual('Ok')
    })
  })

  describe('counter', () => {
    it('should count the selection in the header', () => {
      const el = setMarkup('', null, selectAllMarkup)
      const listBox = new ListBox(el, { counter: true, selectionMode: 'multiple' })
      const counter = el.querySelector('[data-coreui-list-box-counter]')

      expect(counter.parentElement.classList.contains('list-box-header')).toBeTrue()
      expect(counter.previousElementSibling.classList.contains('list-box-select-all')).toBeTrue()
      expect(counter.classList.contains('list-box-subtitle')).toBeTrue()
      expect(counter.textContent).toEqual('0/4 selected')

      listBox.select('tomato')

      expect(counter.textContent).toEqual('1/4 selected')

      listBox.deselect('tomato')

      expect(counter.textContent).toEqual('0/4 selected')
    })

    it('should count both sides against the visible, enabled options', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { counter: true, search: true, selectionMode: 'multiple' })
      const counter = el.querySelector('[data-coreui-list-box-counter]')

      listBox.select('tomato')
      listBox.select('onion')

      expect(counter.textContent).toEqual('2/4 selected')

      type(searchField(el), 'on')

      expect(item(el, 'tomato').hasAttribute('hidden')).toBeTrue()
      expect(counter.textContent).toEqual('1/1 selected')
      expect(listBox.getSelectedValues()).toEqual(['tomato', 'onion'])

      type(searchField(el), 'ham')

      expect(counter.textContent).toEqual('0/0 selected')
    })

    it('should follow the options it was given', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { counter: true, selectedLabel: (count, total) => `${count}/${total} picked`, selectionMode: 'multiple' })
      const counter = el.querySelector('[data-coreui-list-box-counter]')

      listBox.setOptions([{ value: 'ada', label: 'Ada' }, { value: 'bob', label: 'Bob', selected: true }])

      expect(counter.textContent).toEqual('1/2 picked')
    })

    it('should take the count text from a string with placeholders', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, {
        counter: true,
        selectedLabel: 'wybrano {count} z {total}',
        selectionMode: 'multiple'
      })

      listBox.select('tomato')

      expect(el.querySelector('[data-coreui-list-box-counter]').textContent).toEqual('wybrano 1 z 4')
    })

    it('should build the header when the markup has none', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ListBox(el, { counter: true })

      const header = el.querySelector('.list-box-header')

      expect(header).not.toBeNull()
      expect(el.firstElementChild).toEqual(header)
      expect(header.querySelector('[data-coreui-list-box-counter]')).not.toBeNull()
    })

    it('should use the counter the markup already carries', () => {
      const el = setMarkup('', null, [
        '<div class="list-box-header">',
        '<span class="list-box-subtitle" data-coreui-list-box-counter></span>',
        '</div>'
      ].join(''))
      // eslint-disable-next-line no-new
      new ListBox(el, { counter: true })

      expect(el.querySelectorAll('[data-coreui-list-box-counter]').length).toEqual(1)
      expect(el.querySelector('[data-coreui-list-box-counter]').tagName).toEqual('SPAN')
    })
  })

  describe('search', () => {
    it('should build the search field between the header and the options', () => {
      const el = setMarkup('', null, selectAllMarkup)
      // eslint-disable-next-line no-new
      new ListBox(el, { search: true, searchPlaceholder: 'Filter' })

      const field = searchField(el)

      expect(field).not.toBeNull()
      expect(field.previousElementSibling.classList.contains('list-box-header')).toBeTrue()
      expect(field.nextElementSibling.classList.contains('list-box-options')).toBeTrue()
      expect(field.placeholder).toEqual('Filter')
      expect(field.getAttribute('aria-label')).toEqual('Search options')
      expect(field.getAttribute('aria-controls')).toEqual(list(el).id)
    })

    it('should use the search field the markup already carries', () => {
      const el = setMarkup()
      list(el).insertAdjacentHTML(
        'beforebegin',
        '<input class="form-control list-box-search" type="search" data-coreui-list-box-search aria-label="Find">'
      )
      // eslint-disable-next-line no-new
      new ListBox(el, { search: true })

      expect(el.querySelectorAll('[data-coreui-list-box-search]').length).toEqual(1)
      expect(searchField(el).getAttribute('aria-label')).toEqual('Find')
    })

    it('should filter the options with the built-in search', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { search: true })

      type(searchField(el), 'to')

      expect(item(el, 'tomato').hasAttribute('hidden')).toBeFalse()
      expect(item(el, 'lettuce').hasAttribute('hidden')).toBeTrue()
      expect(listBox.getActive()).toBeNull()

      type(searchField(el), '')

      expect(item(el, 'lettuce').hasAttribute('hidden')).toBeFalse()
    })

    it.each([
      ['without a match', true, 'zzz'],
      ['with a match', true, 'to'],
      ['with an external search', 'external', 'to'],
      ['in a field from the markup', true, 'to', '<input type="search" data-coreui-list-box-search>']
    ])('should keep Enter in the search field from submitting the form %s', async (_, search, text, field = '') => {
      const el = setMarkup()
      list(el).insertAdjacentHTML('beforebegin', field)
      const form = document.createElement('form')
      const submit = vi.fn(event => event.preventDefault())
      el.replaceWith(form)
      form.append(el, Object.assign(document.createElement('button'), { type: 'submit' }))
      form.addEventListener('submit', submit)
      const listBox = new ListBox(el, { search })

      searchField(el).focus()
      await userEvent.keyboard(text)
      await userEvent.keyboard('{Enter}')

      expect(submit).not.toHaveBeenCalled()
      expect(searchField(el).value).toEqual(text)
      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should let select all take only the options left by the search', () => {
      const el = setMarkup('', null, selectAllMarkup)
      const listBox = new ListBox(el, { search: true, selectionMode: 'multiple' })

      type(searchField(el), 'on')
      listBox.selectAll()

      expect(listBox.getSelectedValues()).toEqual(['onion'])
    })

    it.each([true, 'external'])('should show the list from the top when the user types, with search: %s', search => {
      const el = setMarkup()
      const listBox = new ListBox(el, { search })
      const list = el.querySelector('[role="listbox"]')

      list.style.cssText = 'max-height: 30px; overflow-y: auto'
      listBox.setActive('onion')
      list.scrollTop = 40
      expect(list.scrollTop).toBe(40)

      type(searchField(el), 'o')

      expect(list.scrollTop).toBe(0)
      expect(listBox.getActive()).toBe('onion')
    })

    it('should keep the start of a shift-click range when the user types', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { search: true, selectionMode: 'multiple' })

      click(item(el, 'lettuce'))
      type(searchField(el), 't')
      type(searchField(el), '')
      click(item(el, 'onion'), { shiftKey: true })

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion'])
    })

    it('should not filter in external search mode and report the query', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ListBox(el, { search: 'external' })
      const spy = jasmine.createSpy('search')

      el.addEventListener('search.coreui.list-box', event => spy(event.query))
      type(searchField(el), 'zzz')

      expect(spy).toHaveBeenCalledWith('zzz')
      expect(item(el, 'lettuce').hasAttribute('hidden')).toBeFalse()
      expect(item(el, 'tomato').hasAttribute('hidden')).toBeFalse()
    })

    it('should disable the search field with the list box', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new ListBox(el, { disabled: true, search: true })

      expect(searchField(el).disabled).toBeTrue()
    })
  })

  describe('searchNormalize', () => {
    const accentedMarkup = [
      '<div class="list-box-option" data-coreui-value="zoe">Zo\u00EB</div>',
      '<div class="list-box-option" data-coreui-value="rene">Ren\u00E9e</div>',
      '<div class="list-box-option" data-coreui-value="ana">Ana</div>'
    ]

    it('should match an accented label from an unaccented query', () => {
      const el = setMarkup('', accentedMarkup)
      const listBox = new ListBox(el, { searchNormalize: true })

      listBox.filter('zoe')

      expect(item(el, 'zoe').hasAttribute('hidden')).toBeFalse()
      expect(item(el, 'rene').hasAttribute('hidden')).toBeTrue()
    })

    it('should match an unaccented label from an accented query', () => {
      const el = setMarkup('', accentedMarkup)
      const listBox = new ListBox(el, { searchNormalize: true })

      listBox.filter('an\u00E1')

      expect(item(el, 'ana').hasAttribute('hidden')).toBeFalse()
    })

    it('should normalize the built-in search field too', () => {
      const el = setMarkup('', accentedMarkup)
      // eslint-disable-next-line no-new
      new ListBox(el, { search: true, searchNormalize: true })

      type(searchField(el), 'renee')

      expect(item(el, 'rene').hasAttribute('hidden')).toBeFalse()
      expect(item(el, 'zoe').hasAttribute('hidden')).toBeTrue()
    })

    it('should keep the accents apart when it is off', () => {
      const el = setMarkup('', accentedMarkup)
      const listBox = new ListBox(el)

      listBox.filter('zoe')

      expect(item(el, 'zoe').hasAttribute('hidden')).toBeTrue()
    })
  })

  describe('filter', () => {
    const sectionsMarkup = [
      '<div class="list-box-section">',
      '<div class="list-box-section-label">Veggies</div>',
      '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
      '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
      '</div>',
      '<div class="list-box-section">',
      '<div class="list-box-section-label">Meat</div>',
      '<div class="list-box-option" data-coreui-value="ham">Ham</div>',
      '</div>'
    ]

    it('should hide the options that do not match the query', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      listBox.filter('TO')

      expect(item(el, 'tomato').hasAttribute('hidden')).toBeFalse()
      expect(item(el, 'lettuce').hasAttribute('hidden')).toBeTrue()
    })

    it('should show every option again when the query is null', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      listBox.filter('to')
      listBox.filter(null)

      expect(item(el, 'lettuce').hasAttribute('hidden')).toBeFalse()
      expect(item(el, 'tomato').hasAttribute('hidden')).toBeFalse()
    })

    it('should hide a section left without a matching option', () => {
      const el = setMarkup('', sectionsMarkup)
      const listBox = new ListBox(el)

      listBox.filter('ham')

      expect(el.querySelectorAll('.list-box-section')[0].hasAttribute('hidden')).toBeTrue()
      expect(el.querySelectorAll('.list-box-section')[1].hasAttribute('hidden')).toBeFalse()
    })

    it('should show the empty state and narrow the select all scope', () => {
      const el = setMarkup('', sectionsMarkup, selectAllMarkup)
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      listBox.filter('ham')
      listBox.selectAll()

      expect(listBox.getSelectedValues()).toEqual(['ham'])
      expect(el.querySelector('.list-box-empty').textContent).toEqual('')

      listBox.filter('zzz')

      expect(el.querySelector('.list-box-empty').textContent).not.toEqual('')
    })

    it('should keep a hidden option out of the keyboard navigation', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      listBox.filter('to')
      keydown(list(el), 'ArrowDown')

      expect(listBox.getActive()).toEqual('tomato')
    })

    it('should show the results from the top when the query changes, and only then', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      list(el).style.cssText = 'max-height: 10px; overflow-anchor: none; overflow-y: auto'
      listBox.setActive('onion')
      list(el).scrollTop = 6
      listBox.filter(' ')
      expect(list(el).scrollTop).toBe(6)

      listBox.filter('o')
      expect(list(el).scrollTop).toBe(0)

      list(el).scrollTop = 6
      listBox.filter('O')
      expect(list(el).scrollTop).toBe(6)

      listBox.filter(null)
      expect(list(el).scrollTop).toBe(0)
    })

    it('should keep the focused option in view when a query arrives after the focus entered the list', () => {
      const el = setMarkup()
      const listBox = new ListBox(el)

      list(el).style.cssText = 'max-height: 10px; overflow-anchor: none; overflow-y: auto'
      item(el, 'onion').focus()
      listBox.filter('o')

      expect(document.activeElement).toBe(item(el, 'onion'))
      expect(item(el, 'onion').getBoundingClientRect().top).toBeLessThan(list(el).getBoundingClientRect().bottom)
    })

    it('should keep the option highlighted from a field in view while the query matches it', () => {
      const el = setMarkup()
      const field = document.createElement('input')
      el.before(field)
      const listBox = new ListBox(el, { activeDescendant: field })

      list(el).style.cssText = 'max-height: 10px; overflow-anchor: none; overflow-y: auto'
      listBox.setActive('onion')
      listBox.filter('on')
      listBox.filter('o')

      expect(listBox.getActive()).toBe('onion')
      expect(item(el, 'onion').getBoundingClientRect().top).toBeLessThan(list(el).getBoundingClientRect().bottom)

      listBox.filter('t')

      expect(listBox.getActive()).toBeNull()
      expect(list(el).scrollTop).toBe(0)
    })
  })

  describe('sectionsSelectable', () => {
    const setSections = (attrs = '') => setMarkup(attrs, [
      '<div class="list-box-section">',
      '<div class="list-box-section-label">Veggies</div>',
      '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
      '<div class="list-box-option" data-coreui-value="tomato">Tomato</div>',
      '</div>',
      '<div class="list-box-section">',
      '<div class="list-box-section-label">Meat</div>',
      '<div class="list-box-option" data-coreui-value="ham">Ham</div>',
      '</div>'
    ])

    const label = (element, index) => element.querySelectorAll('.list-box-section-label')[index]

    it('should disable a section label with no option to take and keep it out of the tab and arrow-key order', () => {
      const el = setMarkup('', [
        '<div class="list-box-section">',
        '<div class="list-box-section-label">Meat</div>',
        '<div class="list-box-option disabled" data-coreui-value="ham">Ham</div>',
        '</div>',
        '<div class="list-box-section">',
        '<div class="list-box-section-label">Veggies</div>',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div>'
      ])
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true })
      const visited = []

      expect(label(el, 0).getAttribute('aria-disabled')).toEqual('true')
      expect(label(el, 0).getAttribute('tabindex')).toEqual('-1')
      expect(label(el, 1).getAttribute('tabindex')).toEqual('0')

      list(el).focus()
      for (let step = 0; step < 3; step++) {
        keydown(list(el), 'ArrowDown')
        visited.push(listBox.getActive())
      }

      expect(visited).not.toContain(label(el, 0).dataset.coreuiValue)

      item(el, 'ham').classList.remove('disabled')
      listBox.update()
      expect(label(el, 0).hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should take back the aria-disabled it wrote on a section label when it is disposed', () => {
      const el = setMarkup('', [
        '<div class="list-box-section">',
        '<div class="list-box-section-label">Meat</div>',
        '<div class="list-box-option disabled" data-coreui-value="ham">Ham</div>',
        '</div>'
      ])
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true })

      expect(label(el, 0).getAttribute('aria-disabled')).toEqual('true')

      listBox.dispose()

      expect(label(el, 0).hasAttribute('aria-disabled')).toBeFalse()
    })

    it('should read the state of a section with nothing to take without the selection limit', () => {
      const el = setMarkup('', [
        '<div class="list-box-section">',
        '<div class="list-box-section-label">Meat</div>',
        '<div class="list-box-option disabled" data-coreui-value="ham">Ham</div>',
        '<div class="list-box-option disabled" data-coreui-value="bacon">Bacon</div>',
        '</div>'
      ])
      // eslint-disable-next-line no-new
      new ListBox(el, {
        selectionMode: 'multiple', sectionsSelectable: true, selectionLimit: 1, selected: ['ham']
      })

      expect(label(el, 0).getAttribute('aria-pressed')).toEqual('mixed')
    })

    it('should keep an aria-disabled the page wrote on a section label', () => {
      const el = setMarkup('', [
        '<div class="list-box-section">',
        '<div class="list-box-section-label" aria-disabled="true">Veggies</div>',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div>'
      ])
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true })

      listBox.update()

      expect(label(el, 0).getAttribute('aria-disabled')).toEqual('true')
    })

    it('should show the state of the disabled options on the label of a section with nothing to take', () => {
      const el = setMarkup('', [
        '<div class="list-box-section">',
        '<div class="list-box-section-label">Meat</div>',
        '<div class="list-box-option disabled" data-coreui-value="ham">Ham</div>',
        '</div>'
      ])
      // eslint-disable-next-line no-new
      new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true, selected: ['ham'] })

      expect(label(el, 0).getAttribute('aria-pressed')).toEqual('true')
    })

    it('should press a section label once values off the screen use up the limit, and clear its visible values', () => {
      const el = setSections()
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true, selectionLimit: 2 })

      listBox.select('ham')
      item(el, 'ham').hidden = true
      listBox.select('lettuce')

      expect(label(el, 0).getAttribute('aria-pressed')).toEqual('true')

      click(label(el, 0))

      expect(listBox.getSelectedValues()).toEqual(['ham'])
    })

    it('should turn the section label into a tri-state button', () => {
      const el = setSections()
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true })

      expect(label(el, 0).getAttribute('role')).toEqual('button')
      expect(label(el, 0).getAttribute('aria-pressed')).toEqual('false')

      listBox.select('lettuce')
      expect(label(el, 0).getAttribute('aria-pressed')).toEqual('mixed')
      expect(label(el, 0).classList.contains('indeterminate')).toBeTrue()

      listBox.select('tomato')
      expect(label(el, 0).getAttribute('aria-pressed')).toEqual('true')
      expect(label(el, 0).classList.contains('selected')).toBeTrue()
    })

    it('should take the tab stop when it comes first', () => {
      const el = setSections()
      new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true }) // eslint-disable-line no-new

      expect(label(el, 0).getAttribute('tabindex')).toEqual('0')
      expect(item(el, 'lettuce').getAttribute('tabindex')).toEqual('-1')
    })

    it('should toggle the visible options of its own section', () => {
      const el = setSections()
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true })

      click(label(el, 0))
      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])

      click(label(el, 0))
      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should leave a filtered out option alone', () => {
      const el = setSections()
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true })

      listBox.filter('lettuce')
      click(label(el, 0))

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
    })

    it('should sit in the arrow key order', () => {
      const el = setSections()
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true })

      keydown(list(el), 'ArrowDown')
      expect(listBox.getActive()).toEqual(label(el, 0).id)

      keydown(list(el), 'ArrowDown')
      expect(listBox.getActive()).toEqual('lettuce')

      keydown(list(el), 'End')
      expect(listBox.getActive()).toEqual('ham')
    })

    it('should toggle the section from the keyboard', () => {
      const el = setSections()
      const listBox = new ListBox(el, { selectionMode: 'multiple', sectionsSelectable: true })

      keydown(list(el), 'ArrowDown')
      keydown(list(el), ' ')

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato'])
    })

    it('should stop at the selection limit', () => {
      const el = setSections()
      const listBox = new ListBox(el, { selectionLimit: 1, selectionMode: 'multiple', sectionsSelectable: true })
      const spy = jasmine.createSpy('selectionLimit')

      el.addEventListener('selectionLimit.coreui.list-box', spy)
      click(label(el, 0))

      expect(listBox.getSelectedValues()).toEqual(['lettuce'])
      expect(spy).toHaveBeenCalled()
    })

    it('should leave the section labels alone when it is off', () => {
      const el = setSections()
      // eslint-disable-next-line no-new
      new ListBox(el, { selectionMode: 'multiple' })

      expect(label(el, 0).getAttribute('role')).toBeNull()
      expect(label(el, 0).hasAttribute('data-coreui-section-toggle')).toBeFalse()
    })
  })

  describe('loading', () => {
    const setLoadingMarkup = (attrs = '') => {
      fixtureEl.innerHTML = [
        `<div class="list-box"${attrs}>`,
        '<div class="list-box-options" aria-label="Results">',
        '<div class="list-box-option" data-coreui-value="lettuce">Lettuce</div>',
        '</div>',
        '</div>'
      ].join('')

      return fixtureEl.querySelector('.list-box')
    }

    it('should reflect the loading option on init', () => {
      const el = setLoadingMarkup(' data-coreui-loading="true"')
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(el.classList.contains('loading')).toBeTrue()
      expect(list(el).getAttribute('aria-busy')).toEqual('true')
    })

    it('should toggle the loading state and hide the empty state while loading', () => {
      const el = setLoadingMarkup()
      const listBox = new ListBox(el)
      const empty = el.querySelector('.list-box-empty')

      expect(el.classList.contains('loading')).toBeFalse()
      expect(list(el).getAttribute('aria-busy')).toBeNull()

      listBox.setOptions([])
      expect(empty.textContent).not.toEqual('')

      listBox.setLoading(true)
      expect(el.classList.contains('loading')).toBeTrue()
      expect(list(el).getAttribute('aria-busy')).toEqual('true')
      expect(empty.textContent).toEqual('')

      listBox.setOptions([{ value: 'ham', label: 'Ham' }])
      listBox.setLoading(false)

      expect(el.classList.contains('loading')).toBeFalse()
      expect(list(el).getAttribute('aria-busy')).toBeNull()
      expect(empty.textContent).toEqual('')
    })

    it('should let a script change the selection while loading', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { selectionMode: 'multiple' })

      listBox.select('lettuce')
      listBox.setLoading(true)
      listBox.select('tomato')
      listBox.deselect('lettuce')

      expect(listBox.getSelectedValues()).toEqual(['tomato'])

      listBox.clear()

      expect(listBox.getSelectedValues()).toEqual([])
    })

    it('should keep its options usable by click and keyboard while loading', () => {
      const el = setMarkup(' data-coreui-selection-mode="multiple"', null, selectAllMarkup)
      const listBox = new ListBox(el, { loading: true })

      click(item(el, 'lettuce'))
      listBox.setActive('tomato')
      keydown(list(el), ' ')
      el.querySelector('[data-coreui-select-all]').click()

      expect(listBox.getSelectedValues()).toEqual(['lettuce', 'tomato', 'onion', 'cheese'])
    })

    it('should keep a hidden loading row next to the options and show it while loading', () => {
      const el = setLoadingMarkup()
      const listBox = new ListBox(el)
      const region = el.querySelector('.list-box-loading')

      expect(region.hasAttribute('role')).toBeFalse()
      expect(region.previousElementSibling).toBe(list(el))
      expect(region.textContent).toEqual('Loading…')
      expect(region.querySelector('.spinner-border').getAttribute('aria-hidden')).toEqual('true')
      expect(region.querySelector('.spinner-border').classList).toContain('spinner-sm')
      expect(region.querySelector('.spinner-border').classList).not.toContain('spinner-border-sm')
      expect(region.hidden).toBeTrue()

      listBox.setLoading(true)

      expect(region.hidden).toBeFalse()

      listBox.setOptions([{ value: 'ham', label: 'Ham' }])

      expect(el.querySelector('.list-box-loading')).toBe(region)
      expect(region.hidden).toBeFalse()

      listBox.setLoading(false)

      expect(region.hidden).toBeTrue()
    })

    it('should announce the loading label while it loads in the page, once per wait', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      const el = setLoadingMarkup(' data-coreui-loading-label="Fetching users"')
      const listBox = new ListBox(el)
      const announced = text => [...document.querySelectorAll('[data-coreui-live-announcer] [aria-live="polite"] > *')].filter(node => node.textContent.trim() === text).length
      const settle = async () => {
        await Promise.resolve()
        vi.advanceTimersByTime(100)
      }

      try {
        listBox.setLoading(true)
        listBox.setLoading(true)
        await settle()

        expect(announced('Fetching users')).toEqual(1)

        listBox.setLoading(false)

        expect(announced('Fetching users')).toEqual(0)

        listBox.setLoading(true)
        await settle()

        expect(announced('Fetching users')).toEqual(1)

        listBox.setLoading(false)
        listBox.setLoading(true)
        listBox.setLoading(false)
        await settle()

        expect(announced('Fetching users')).toEqual(0)
      } finally {
        vi.useRealTimers()

        for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
          announcer.remove()
        }
      }
    })

    it('should announce a list that starts loading in the page, and stay quiet while it is out of it', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      const announced = text => [...document.querySelectorAll('[data-coreui-live-announcer] [aria-live="polite"] > *')].filter(node => node.textContent === text).length
      const settle = async () => {
        await Promise.resolve()
        vi.advanceTimersByTime(100)
      }

      try {
        // eslint-disable-next-line no-new
        new ListBox(setLoadingMarkup(' data-coreui-loading="true" data-coreui-loading-label="Fetching users"'))
        await settle()

        expect(announced('Fetching users')).toEqual(1)

        const detached = document.createElement('div')
        detached.innerHTML = '<div class="list-box-options" aria-label="Results"><div class="list-box-option" data-coreui-value="ham">Ham</div></div>'
        const listBox = new ListBox(detached, { loadingLabel: 'Fetching ham' })
        listBox.setLoading(true)
        await settle()

        expect(announced('Fetching ham')).toEqual(0)

        fixtureEl.append(detached)
        listBox.update()
        await settle()

        expect(announced('Fetching ham')).toEqual(1)
      } finally {
        vi.useRealTimers()

        for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
          announcer.remove()
        }
      }
    })

    it('should put no loading row outside a host that is the list itself', () => {
      fixtureEl.innerHTML = '<div class="list-box" aria-label="Results"><div class="list-box-option" data-coreui-value="a">A</div></div>'
      const listBox = new ListBox(fixtureEl.firstElementChild)

      listBox.setLoading(true)

      expect(fixtureEl.querySelector('.list-box-loading')).toBeNull()
    })

    it('should say the loading label it is given', () => {
      const el = setLoadingMarkup(' data-coreui-loading="true" data-coreui-loading-label="Fetching users"')
      // eslint-disable-next-line no-new
      new ListBox(el)

      expect(el.querySelector('.list-box-loading').textContent).toEqual('Fetching users')
    })

    it('should remove its loading row on dispose', () => {
      const el = setLoadingMarkup(' data-coreui-loading="true"')
      const listBox = new ListBox(el)

      listBox.dispose()

      expect(el.querySelector('.list-box-loading')).toBeNull()
    })

    it('should drop the loading class on dispose', () => {
      const el = setLoadingMarkup(' data-coreui-loading="true"')
      const listBox = new ListBox(el)

      listBox.dispose()
      expect(el.classList.contains('loading')).toBeFalse()
    })
  })

  describe('jQueryInterface', () => {
    it('should create a list box and call a method', () => {
      const el = setMarkup()

      jQueryMock.fn.listBox = ListBox.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.listBox.call(jQueryMock)
      expect(ListBox.getInstance(el)).not.toBeNull()

      jQueryMock.fn.listBox.call(jQueryMock, 'select', 'tomato')
      expect(ListBox.getInstance(el).getSelectedValues()).toEqual(['tomato'])
    })

    it('should throw an error on undefined method', () => {
      const el = setMarkup()

      jQueryMock.fn.listBox = ListBox.jQueryInterface
      jQueryMock.elements = [el]

      expect(() => {
        jQueryMock.fn.listBox.call(jQueryMock, 'noMethod')
      }).toThrowError(TypeError, 'No method named "noMethod"')
    })
  })

  describe('setOptions input', () => {
    it('should throw a TypeError for a value that is not an array', () => {
      const listBox = new ListBox(setMarkup())

      expect(() => listBox.setOptions('x')).toThrowError(TypeError)
    })

    it('should empty the list with null', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { options: [{ value: 'ham', label: 'Ham' }] })

      expect(el.querySelectorAll('.list-box-option')).toHaveSize(1)

      listBox.setOptions(null)

      expect(el.querySelectorAll('.list-box-option')).toHaveSize(0)
    })
  })

  describe('total', () => {
    const counter = el => el.querySelector('.list-box-subtitle, .list-box-header')?.textContent

    it('should show the given total in the counter and follow setTotal', () => {
      const el = setMarkup()
      const listBox = new ListBox(el, { counter: true, total: 120 })

      expect(counter(el)).toContain('/120')

      listBox.setTotal(7)
      expect(counter(el)).toContain('/7')

      listBox.setTotal(null)
      expect(counter(el)).not.toContain('/7')
    })

    it('should throw a TypeError for a total that is not a number', () => {
      const listBox = new ListBox(setMarkup())

      expect(() => listBox.setTotal('x')).toThrowError(TypeError)
    })
  })
})
