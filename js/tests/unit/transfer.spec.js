import { vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import ListBox from '../../src/list-box.js'
import Transfer from '../../src/transfer.js'
import { announce } from '../../src/util/announce.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

describe('Transfer', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  const options = values => values
    .map(value => `<div class="list-box-option" data-coreui-value="${value}">${value}</div>`)
    .join('')

  const setMarkup = (attrs = '', source = ['one', 'two', 'three'], target = ['four'], search = false) => {
    const searchInput = search ?
      '<input class="form-control list-box-search" type="search" data-coreui-list-box-search>' :
      ''

    fixtureEl.innerHTML = [
      `<div class="transfer"${attrs}>`,
      '<div class="list-box transfer-list" data-coreui-transfer-list="source">',
      '<div class="list-box-header">',
      '<button type="button" class="list-box-select-all" data-coreui-select-all></button>',
      '</div>',
      searchInput,
      '<div class="list-box-options">',
      options(source),
      '</div>',
      '</div>',
      '<div class="transfer-actions">',
      '<button type="button" class="btn btn-subtle btn-sm" data-coreui-transfer-move="target-all"></button>',
      '<button type="button" class="btn btn-subtle btn-sm" data-coreui-transfer-move="target"></button>',
      '<button type="button" class="btn btn-subtle btn-sm" data-coreui-transfer-move="source"></button>',
      '<button type="button" class="btn btn-subtle btn-sm" data-coreui-transfer-move="source-all"></button>',
      '</div>',
      '<div class="list-box transfer-list" data-coreui-transfer-list="target">',
      '<div class="list-box-header">',
      '<button type="button" class="list-box-select-all" data-coreui-select-all></button>',
      '</div>',
      searchInput,
      '<div class="list-box-options">',
      options(target),
      '</div>',
      '</div>',
      '</div>'
    ].join('')

    return fixtureEl.querySelector('.transfer')
  }

  const side = (el, name) => el.querySelector(`[data-coreui-transfer-list="${name}"]`)
  const moveButton = (el, name) => el.querySelector(`[data-coreui-transfer-move="${name}"]`)
  const counter = (el, name) => side(el, name).querySelector('[data-coreui-list-box-counter]')
  const searchField = (el, name) => side(el, name).querySelector('[data-coreui-list-box-search]')
  const option = (el, name, value) => side(el, name).querySelector(`[data-coreui-value="${value}"]`)

  const click = element => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  }

  const type = (element, value) => {
    element.value = value
    element.dispatchEvent(new Event('input', { bubbles: true }))
  }

  it('should take care of element either passed as a CSS selector or DOM element', () => {
    const el = setMarkup()

    expect(new Transfer('.transfer')._element).toEqual(el)
    expect(new Transfer(el)._element).toEqual(el)
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Transfer.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Transfer.DATA_KEY).toEqual('coreui.transfer')
    })
  })

  describe('NAME', () => {
    it('should return plugin name', () => {
      expect(Transfer.NAME).toEqual('transfer')
    })
  })

  describe('Default', () => {
    it('should return default configuration', () => {
      expect(Transfer.Default).toEqual({
        allowList: jasmine.any(Object),
        ariaMoveAllToSourceLabel: 'Move all to available',
        ariaMoveAllToTargetLabel: 'Move all to chosen',
        ariaMoveToSourceLabel: 'Move to available',
        ariaMoveToTargetLabel: 'Move to chosen',
        ariaMovedAnnouncement: '{count} moved to {title}',
        disabled: false,
        emptyLabel: 'No results found',
        html: false,
        indicator: 'checkbox',
        options: null,
        loading: false,
        loadingLabel: 'Loading…',
        moveAllToSourceIcon: jasmine.any(String),
        moveAllToTargetIcon: jasmine.any(String),
        moveToSourceIcon: jasmine.any(String),
        moveToTargetIcon: jasmine.any(String),
        oneWay: false,
        sanitize: true,
        sanitizeFn: null,
        search: false,
        searchPlaceholder: 'Search',
        selectedLabel: jasmine.any(Function),
        sourceTitle: 'Available',
        targetTitle: 'Chosen',
        total: null,
        typeahead: true,
        value: []
      })
    })
  })

  describe('DefaultType', () => {
    it('should return default type configuration', () => {
      expect(Transfer.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('constructor', () => {
    it('should build two multiple list boxes and name them after the titles', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
      expect(transfer.getTarget()).toEqual(['four'])
      expect(side(el, 'source').querySelector('.list-box-options').getAttribute('role')).toEqual('listbox')
      expect(side(el, 'source').querySelector('.list-box-options').getAttribute('aria-label')).toEqual('Available')
      expect(side(el, 'target').querySelector('.list-box-options').getAttribute('aria-label')).toEqual('Chosen')
      expect(transfer._sides.source.listBox._config.selectionMode).toEqual('multiple')
      expect(transfer._sides.source.listBox._config.indicator).toEqual('checkbox')
    })

    it('should write the titles into the empty select all buttons', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new Transfer(el)

      expect(side(el, 'source').querySelector('.list-box-select-all').textContent).toEqual('Available')
      expect(side(el, 'target').querySelector('.list-box-select-all').textContent).toEqual('Chosen')
    })

    it('should keep a select all label that the markup already carries', () => {
      const el = setMarkup()
      side(el, 'source').querySelector('.list-box-select-all').textContent = 'Everything'
      // eslint-disable-next-line no-new
      new Transfer(el)

      expect(side(el, 'source').querySelector('.list-box-select-all').textContent).toEqual('Everything')
    })

    it('should name the move buttons and point them at the list they fill', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new Transfer(el)

      expect(moveButton(el, 'target').getAttribute('aria-label')).toEqual('Move to chosen')
      expect(moveButton(el, 'source').getAttribute('aria-label')).toEqual('Move to available')
      expect(moveButton(el, 'target-all').getAttribute('aria-label')).toEqual('Move all to chosen')
      expect(moveButton(el, 'source-all').getAttribute('aria-label')).toEqual('Move all to available')
      expect(moveButton(el, 'target').getAttribute('aria-controls'))
        .toEqual(side(el, 'target').querySelector('.list-box-options').id)
    })

    it('should put a chevron in every empty move button', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new Transfer(el)

      for (const kind of ['target', 'source', 'target-all', 'source-all']) {
        expect(moveButton(el, kind).querySelector('svg')).not.toBeNull()
      }
    })

    it('should keep the content a move button already has', () => {
      const el = setMarkup()
      moveButton(el, 'target').textContent = 'Add'
      // eslint-disable-next-line no-new
      new Transfer(el)

      expect(moveButton(el, 'target').textContent).toEqual('Add')
    })

    it('should show its loading label only in the list that loads', () => {
      const el = setMarkup()
      const transfer = new Transfer(el, { loadingLabel: 'Fetching' })

      transfer.setLoading(true, 'source')

      expect([...el.querySelectorAll('.list-box-loading')].map(row => [row.textContent, row.hidden])).toEqual([['Fetching', false], ['Fetching', true]])
    })

    it('should add no live region of its own', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new Transfer(el)

      expect(el.querySelector('[role="status"]:not(.list-box-empty), [role="log"], [role="alert"], [aria-live]')).toBeNull()
    })

    it('should initialize on page load with the data api', () => {
      setMarkup(' data-coreui-transfer')

      const el = fixtureEl.querySelector('[data-coreui-transfer]')
      const transfer = Transfer.getOrCreateInstance(el)

      expect(transfer).not.toBeNull()
      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
    })

    it('should throw when a list is missing', () => {
      fixtureEl.innerHTML = '<div class="transfer"></div>'

      expect(() => new Transfer(fixtureEl.querySelector('.transfer')))
        .toThrowError(TypeError, 'Transfer requires a [data-coreui-transfer-list="source"] element')
    })
  })

  describe('getSelectedValues', () => {
    it('should name the lists it accepts when given anything else', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      expect(() => transfer.getSelectedValues()).toThrowError(
        TypeError, 'TRANSFER: Method "getSelectedValues" expects one of source, target, but received "undefined".'
      )
      expect(() => transfer.getSelectedValues('left')).toThrowError(TypeError)
    })
  })

  describe('moving', () => {
    it('should move when the click lands on the chevron inside the button', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      click(moveButton(el, 'target-all').querySelector('svg'))

      expect(transfer.getTarget()).toContain('one')
    })

    it('should move the selected options to the target list', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer._sides.source.listBox.select('one')
      transfer._sides.source.listBox.select('three')
      click(moveButton(el, 'target'))

      expect(transfer.getSource()).toEqual(['two'])
      expect(transfer.getTarget()).toEqual(['four', 'one', 'three'])
      expect(transfer.getSelectedValues('source')).toEqual([])
    })

    it('should move the selected options back to the source list', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer._sides.target.listBox.select('four')
      click(moveButton(el, 'source'))

      expect(transfer.getSource()).toEqual(['one', 'two', 'three', 'four'])
      expect(transfer.getTarget()).toEqual([])
    })

    it('should return a value to its original place in the source', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToTarget(['two'])

      expect(transfer.getSource()).toEqual(['one', 'three'])
      expect(transfer.getTarget()).toEqual(['four', 'two'])

      transfer.moveToSource(['two'])

      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
    })

    it('should leave a disabled option in the target list alone', () => {
      const el = setMarkup()
      option(el, 'target', 'four').classList.add('disabled')
      const transfer = new Transfer(el)

      transfer.moveToSource(['four'])
      transfer.moveAllToSource()

      expect(transfer.getTarget()).toEqual(['four'])
      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
    })

    it('should turn the move button off when the selected option is disabled', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer._sides.source.listBox.select('two')

      expect(moveButton(el, 'target').disabled).toBeFalse()

      option(el, 'source', 'two').classList.add('disabled')
      transfer.update()

      expect(moveButton(el, 'target').disabled).toBeTrue()

      click(moveButton(el, 'target'))

      expect(transfer.getTarget()).toEqual(['four'])
    })

    it('should leave a disabled option behind', () => {
      const el = setMarkup()
      option(el, 'source', 'two').classList.add('disabled')
      const transfer = new Transfer(el)

      transfer.moveToTarget(['two'])

      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
      expect(transfer.getTarget()).toEqual(['four'])
    })

    it('should return several values to their original places at once', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToTarget(['three', 'one'])

      expect(transfer.getTarget()).toEqual(['four', 'one', 'three'])

      transfer.moveToSource(['three', 'one'])

      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
      expect(transfer.getTarget()).toEqual(['four'])
    })

    it('should send a value that started in the target back after its own neighbours', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToSource(['four'])

      expect(transfer.getSource()).toEqual(['one', 'two', 'three', 'four'])
    })

    it('should move the values passed to the api without a selection', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToTarget(['two'])

      expect(transfer.getSource()).toEqual(['one', 'three'])
      expect(transfer.getTarget()).toEqual(['four', 'two'])
    })

    it('should append to the target in the order the values arrive', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToTarget(['three', 'one'])

      expect(transfer.getTarget()).toEqual(['four', 'one', 'three'])

      transfer.moveToSource(['one'])
      transfer.moveToTarget(['one'])

      expect(transfer.getTarget()).toEqual(['four', 'three', 'one'])
    })

    it('should take the text of an option that carries no value', () => {
      const el = setMarkup()
      side(el, 'source').querySelector('.list-box-options')
        .insertAdjacentHTML('beforeend', '<div class="list-box-option">five</div>')
      const transfer = new Transfer(el)

      transfer.moveToTarget(['five'])

      expect(transfer.getTarget()).toEqual(['four', 'five'])
    })

    it('should give the focus back to an option that moves from code while it has it', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      option(el, 'source', 'one').focus()
      transfer.moveToTarget(['one'])

      expect(document.activeElement).toEqual(option(el, 'target', 'one'))
    })

    it('should move an option a deselect listener holds on to and leave it unchecked on both sides', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      const source = side(el, 'source')

      source.addEventListener('deselect.coreui.list-box', event => event.preventDefault())
      ListBox.getInstance(source).select('one')
      transfer.moveToTarget()

      expect(transfer.getTarget()).toEqual(['four', 'one'])
      expect(transfer.getSelectedValues('source')).toEqual([])
      expect(option(el, 'target', 'one').getAttribute('aria-selected')).toEqual('false')

      transfer.moveToSource(['one'])

      expect(transfer.getSelectedValues('source')).toEqual([])
      expect(option(el, 'source', 'one').getAttribute('aria-selected')).toEqual('false')
    })

    it.each([
      ['markup', () => {
        const el = setMarkup()
        return { el, transfer: new Transfer(el) }
      }],
      ['options', () => {
        const el = setMarkup('', [], [])
        return { el, transfer: new Transfer(el, { options: ['one', 'two', 'three'].map(value => ({ value, label: value })) }) }
      }]
    ])('should keep the rest of the source selection on a move of other values (%s)', (_, start) => {
      const { el, transfer } = start()

      ListBox.getInstance(side(el, 'source')).selectAll(['two', 'three'])
      transfer.moveToTarget(['two'])

      expect(transfer.getSelectedValues('source')).toEqual(['three'])
    })

    it('should send no select, deselect or change of the list boxes for a move', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      const events = []

      ListBox.getInstance(side(el, 'source')).select('one')
      ListBox.getInstance(side(el, 'target')).select('four')

      for (const name of ['change', 'deselect', 'deselected', 'select', 'selected']) {
        el.addEventListener(`${name}.coreui.list-box`, () => events.push(name))
      }

      el.addEventListener('change.coreui.transfer', () => events.push(['transfer', transfer.getSelectedValues('source'), transfer.getSelectedValues('target')]))
      transfer.moveToTarget()

      expect(events).toEqual([['transfer', [], []]])
    })

    it('should do nothing when nothing is selected', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      const spy = jasmine.createSpy('moved')

      el.addEventListener('moved.coreui.transfer', spy)
      click(moveButton(el, 'target'))

      expect(spy).not.toHaveBeenCalled()
      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
    })

    it('should not move anything when the transfer is disabled', () => {
      const el = setMarkup()
      const transfer = new Transfer(el, { disabled: true })

      transfer.moveToTarget(['one'])

      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
    })
  })

  describe('oneWay', () => {
    it('should hide and disable both buttons that move back', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new Transfer(el, { oneWay: true })

      for (const kind of ['source', 'source-all']) {
        expect(moveButton(el, kind).hasAttribute('hidden')).toBeTrue()
        expect(moveButton(el, kind).disabled).toBeTrue()
      }
    })

    it('should refuse to move back', () => {
      const el = setMarkup()
      const transfer = new Transfer(el, { oneWay: true })

      transfer.moveToSource(['four'])
      transfer.moveAllToSource()

      expect(transfer.getTarget()).toEqual(['four'])
      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
    })
  })

  describe('moving everything', () => {
    it('should move every option of the list without a selection', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      click(moveButton(el, 'target-all'))

      expect(transfer.getSource()).toEqual([])
      expect(transfer.getTarget()).toEqual(['four', 'one', 'two', 'three'])
    })

    it('should leave the disabled options behind', () => {
      const el = setMarkup()
      option(el, 'source', 'two').classList.add('disabled')
      const transfer = new Transfer(el)

      transfer.moveAllToTarget()

      expect(transfer.getSource()).toEqual(['two'])
    })

    it('should move only what the search left on screen', () => {
      const el = setMarkup('', ['one', 'two', 'three'], ['four'], true)
      const transfer = new Transfer(el)

      type(searchField(el, 'source'), 'three')
      click(moveButton(el, 'target-all'))

      expect(transfer.getSource()).toEqual(['one', 'two'])
      expect(transfer.getTarget()).toEqual(['four', 'three'])
    })

    it('should turn the all button off when the list has nothing to give', () => {
      const el = setMarkup('', [], ['four'])
      // eslint-disable-next-line no-new
      new Transfer(el)

      expect(moveButton(el, 'target-all').disabled).toBeTrue()
      expect(moveButton(el, 'source-all').disabled).toBeFalse()
    })
  })

  describe('move buttons', () => {
    it('should enable a move button only while its list has a selection', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      expect(moveButton(el, 'target').disabled).toBeTrue()
      expect(moveButton(el, 'source').disabled).toBeTrue()

      transfer._sides.source.listBox.select('one')

      expect(moveButton(el, 'target').disabled).toBeFalse()
      expect(moveButton(el, 'source').disabled).toBeTrue()

      transfer._sides.target.listBox.select('four')

      expect(moveButton(el, 'source').disabled).toBeFalse()
    })

    it('should move the focus to the moved option when the button it came from turns off', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer._sides.source.listBox.select('one')
      moveButton(el, 'target').focus()
      click(moveButton(el, 'target'))

      expect(moveButton(el, 'target').disabled).toBeTrue()
      expect(document.activeElement).toEqual(option(el, 'target', 'one'))
    })

    it('should move the focus to the moved option when the button it came from turns off inside a shadow root', () => {
      const el = setMarkup()
      const host = document.createElement('div')
      fixtureEl.append(host)
      const root = host.attachShadow({ mode: 'open' })
      root.append(el)
      const transfer = new Transfer(el)

      transfer._sides.source.listBox.select('one')
      moveButton(el, 'target').focus()
      click(moveButton(el, 'target'))

      expect(root.activeElement).toEqual(option(el, 'target', 'one'))
    })

    it('should leave the focus alone when the move came from somewhere else', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      const selectAll = side(el, 'source').querySelector('.list-box-select-all')

      selectAll.focus()
      transfer.moveToTarget(['one'])

      expect(document.activeElement).toEqual(selectAll)
    })

    it('should disable both buttons when the transfer is disabled', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new Transfer(el, { disabled: true })

      expect(moveButton(el, 'target').disabled).toBeTrue()
      expect(moveButton(el, 'source').disabled).toBeTrue()
    })
  })

  describe('events', () => {
    it('should fire move with the direction and the values, then moved', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      const order = []

      el.addEventListener('move.coreui.transfer', event => order.push(`move:${event.direction}:${event.values.join(',')}`))
      el.addEventListener('moved.coreui.transfer', event => order.push(`moved:${event.values.join(',')}`))

      transfer.moveToTarget(['one'])

      expect(order).toEqual(['move:target:one', 'moved:one'])
    })

    it('should not move when the move event is prevented', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      el.addEventListener('move.coreui.transfer', event => event.preventDefault())
      transfer.moveToTarget(['one'])

      expect(transfer.getSource()).toEqual(['one', 'two', 'three'])
      expect(transfer.getTarget()).toEqual(['four'])
    })

    it('should leave the dom event target alone', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      let target = null

      el.addEventListener('change.coreui.transfer', event => {
        target = event.target
      })

      transfer.moveToTarget(['one'])

      expect(target).toEqual(el)
    })

    it('should report both lists on change', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      let payload = null

      el.addEventListener('change.coreui.transfer', event => {
        payload = { source: event.source, value: event.value }
      })

      transfer.moveToTarget(['one'])

      expect(payload).toEqual({ source: ['two', 'three'], value: ['four', 'one'] })
    })
  })

  describe('options', () => {
    it('should put options whose values are numbers in the target list', () => {
      const transfer = new Transfer(setMarkup('', [], []), {
        options: [{ value: 1, label: 'Ada' }, { value: 2, label: 'Bob' }],
        value: [2]
      })

      expect(transfer.getSource()).toEqual(['1'])
      expect(transfer.getTarget()).toEqual(['2'])
    })

    const users = [
      { value: 'ada', label: 'Ada' },
      { value: 'bob', label: 'Bob' },
      { value: 'cleo', label: 'Cleo' }
    ]

    it('should write its emptyLabel into the empty state of both lists', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new Transfer(el, { emptyLabel: 'Nothing here', options: [] })

      const rows = el.querySelectorAll('.list-box-empty')
      expect(rows).toHaveSize(2)
      expect([...rows].map(row => row.textContent)).toEqual(['Nothing here', 'Nothing here'])
    })

    it('should take an empty options array as empty lists, not as a cue to read the markup', () => {
      const el = setMarkup()
      const transfer = new Transfer(el, { options: [] })

      expect(transfer.getSource()).toEqual([])
      expect(transfer.getTarget()).toEqual([])
    })

    it('should build both lists from the options and the value', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, value: ['cleo', 'ada'] })

      expect(transfer.getSource()).toEqual(['bob'])
      expect(transfer.getTarget()).toEqual(['cleo', 'ada'])
      expect(option(el, 'source', 'bob').textContent).toEqual('Bob')
    })

    it('should keep the options of a disabled group disabled on both sides and out of the move', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, {
        options: [{ label: 'Closed', disabled: true, options: [{ value: 'a', label: 'A', selected: true }, { value: 'b', label: 'B' }] }],
        value: ['b']
      })

      expect(transfer.getSelectedValues('source')).toEqual([])
      expect(option(el, 'target', 'b').getAttribute('aria-disabled')).toEqual('true')

      transfer.moveToSource(['b'])

      expect(transfer.getTarget()).toEqual(['b'])
    })

    it('should not offer a disabled option for moving', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, {
        options: [{
          value: 'billing', label: 'Billing', disabled: true, selected: true
        }, ...users]
      })

      expect(transfer.getSelectedValues('source')).toEqual([])
      expect(option(el, 'source', 'billing').getAttribute('aria-selected')).toEqual('false')
      expect(moveButton(el, 'target').disabled).toBeTrue()

      transfer.moveToTarget(['billing'])

      expect(transfer.getTarget()).toEqual([])
    })

    it('should return the configured options', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users })

      expect(transfer.getOptions()).toEqual(users)
    })

    it('should keep a group together in the source list', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, {
        options: [{ label: 'Crew', options: users }],
        value: ['bob']
      })

      expect(transfer.getSource()).toEqual(['ada', 'cleo'])
      expect(side(el, 'source').querySelector('.list-box-section-label').textContent).toEqual('Crew')
    })

    it('should build the options element when the markup has none', () => {
      fixtureEl.innerHTML = [
        '<div class="transfer">',
        '<div class="list-box transfer-list" data-coreui-transfer-list="source"></div>',
        '<div class="list-box transfer-list" data-coreui-transfer-list="target"></div>',
        '</div>'
      ].join('')
      const el = fixtureEl.querySelector('.transfer')
      const transfer = new Transfer(el, { options: users, value: ['ada'] })

      expect(transfer.getSource()).toEqual(['bob', 'cleo'])
      expect(transfer.getTarget()).toEqual(['ada'])
    })

    it('should put a value returned to the source back in the options order', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, value: ['ada'] })

      transfer.moveToSource(['ada'])

      expect(transfer.getSource()).toEqual(['ada', 'bob', 'cleo'])
    })

    it('should keep the target when the options change', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, value: ['cleo'] })

      transfer.setOptions([...users, { value: 'dan', label: 'Dan' }])

      expect(transfer.getTarget()).toEqual(['cleo'])
      expect(transfer.getSource()).toEqual(['ada', 'bob', 'dan'])
    })

    it('should drop a target value that the new options no longer carry', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, value: ['cleo'] })

      transfer.setOptions([{ value: 'ada', label: 'Ada' }])

      expect(transfer.getTarget()).toEqual([])
      expect(transfer.getSource()).toEqual(['ada'])
    })

    it('should empty both lists with null', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, value: ['cleo'] })

      transfer.setOptions(null)

      expect(transfer.getTarget()).toEqual([])
      expect(transfer.getSource()).toEqual([])
      expect(el.querySelectorAll('.list-box-option')).toHaveSize(0)
    })

    it('should parse a label as markup only with the html option', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { html: true, options: [{ value: 'ada', label: '<b>Ada</b>' }] })

      expect(option(el, 'source', 'ada').querySelector('b')).not.toBeNull()
      expect(transfer.getSource()).toEqual(['ada'])
    })

    it('should keep the target selection through setOptions while the options still carry it', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, value: ['cleo'] })

      transfer.moveToTarget(['ada'])

      const chosen = option(el, 'target', 'cleo')

      chosen.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      click(chosen)

      expect(transfer.getSelectedValues('target')).toEqual(['cleo'])

      transfer.setOptions([...users, { value: 'dan', label: 'Dan' }])

      expect(transfer.getTarget()).toEqual(['cleo', 'ada'])
      expect(transfer.getSelectedValues('target')).toEqual(['cleo'])
      expect(transfer.getSelectedValues('source')).toEqual([])
      expect(option(el, 'target', 'cleo').getAttribute('aria-selected')).toEqual('true')
    })

    it('should leave nothing selected after setOptions on a disabled transfer', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { disabled: true, options: [{ value: 'ada', label: 'Ada', selected: true }, { value: 'bob', label: 'Bob' }] })

      expect(transfer.getSelectedValues('source')).toEqual(['ada'])

      transfer.setOptions([{ value: 'cleo', label: 'Cleo' }])

      expect(transfer.getSelectedValues('source')).toEqual([])
    })

    it('should let a target option be toggled after an external re-fetch', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, search: 'external', value: ['cleo'] })

      type(searchField(el, 'source'), 'a')
      transfer.setOptions(users)

      const target = option(el, 'target', 'cleo')

      target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      click(target)

      expect(transfer.getSelectedValues('target')).toEqual(['cleo'])
      expect(target.hasAttribute('aria-disabled')).toBeFalse()
      expect(side(el, 'target').classList.contains('loading')).toBeFalse()

      transfer.moveToSource(['cleo'])

      expect(transfer.getTarget()).toEqual([])
      expect(transfer.getSource()).toEqual(['ada', 'bob', 'cleo'])
    })

    it('should honour a selected option on the first render only', () => {
      const el = setMarkup('', [], [])
      const marked = [{ value: 'ada', label: 'Ada', selected: true }, { value: 'bob', label: 'Bob' }]
      const transfer = new Transfer(el, { options: marked })

      expect(transfer.getSelectedValues('source')).toEqual(['ada'])

      ListBox.getInstance(side(el, 'source')).deselect('ada')
      transfer.setOptions(marked)

      expect(transfer.getSelectedValues('source')).toEqual([])
    })

    const sections = () => [
      { label: 'Engineering', options: [{ value: 'ada', label: 'Ada' }, { value: 'grace', label: 'Grace' }] },
      { label: 'Design', options: [{ value: 'ray', label: 'Ray' }, { value: 'dieter', label: 'Dieter' }] }
    ]

    const layout = el => [...side(el, 'source').querySelector('.list-box-options').children].map(node => (
      node.classList.contains('list-box-section') ?
        `${node.querySelector('.list-box-section-label').textContent}:${[...node.querySelectorAll('.list-box-option')].map(item => item.dataset.coreuiValue).join(',')}` :
        node.dataset.coreuiValue
    ))

    it('should put an option moved back into its own section and leave no empty section behind', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: sections() })

      transfer.moveToTarget(['ray', 'dieter'])
      expect(layout(el)).toEqual(['Engineering:ada,grace'])

      transfer.moveToSource(['dieter'])
      expect(layout(el)).toEqual(['Engineering:ada,grace', 'Design:dieter'])

      transfer.moveToSource(['ray'])
      expect(layout(el)).toEqual(['Engineering:ada,grace', 'Design:ray,dieter'])
    })

    it('should put the last option of a section back into that section, not the next one', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, {
        options: [
          { label: 'A', options: [{ value: 'a1', label: 'a1' }, { value: 'a2', label: 'a2' }] },
          { label: 'B', options: [{ value: 'b1', label: 'b1' }] }
        ]
      })

      transfer.moveToTarget(['a2'])
      transfer.moveToSource(['a2'])

      expect(layout(el)).toEqual(['A:a1,a2', 'B:b1'])
    })

    it('should keep the options of each list box in step with the moves', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users })
      const values = name => ListBox.getInstance(side(el, name)).getOptions().map(item => item.value)

      transfer.moveToTarget(['ada'])

      expect(values('source')).toEqual(['bob', 'cleo'])
      expect(values('target')).toEqual(['ada'])
    })

    it('should put the focus on the moved option when the button it came from turns off', () => {
      const el = setMarkup('', [], [])
      // eslint-disable-next-line no-new
      new Transfer(el, { options: users })
      const button = moveButton(el, 'target')

      ListBox.getInstance(side(el, 'source')).select('ada')
      button.focus()
      click(button)

      expect(document.activeElement).toEqual(option(el, 'target', 'ada'))
    })

    it('should put the focus on the first moved option the search of the destination shows', () => {
      const el = setMarkup('', [], [])
      // eslint-disable-next-line no-new
      new Transfer(el, { options: users, search: true })
      const button = moveButton(el, 'target')

      type(searchField(el, 'target'), 'cle')
      ListBox.getInstance(side(el, 'source')).selectAll(['ada', 'cleo'])
      button.focus()
      click(button)

      expect(document.activeElement).toEqual(option(el, 'target', 'cleo'))
    })

    it.each([
      ['an option that stays', 'bob', 'target', 'bob'],
      ['the option that moves', 'ada', 'source', 'ada']
    ])('should keep the focus on %s when a move from code rebuilds the lists', (_, focused, from, expected) => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, value: ['bob'] })

      option(el, from, focused).focus()
      transfer.moveToTarget(['ada'])

      expect(document.activeElement).toEqual(option(el, 'target', expected))
    })

    it.each([
      ['the same values', items => items.map(item => ({ ...item }))],
      ['other values', items => [...items, { value: 'dan', label: 'Dan' }]]
    ])('should keep the selection and send no change of the list boxes on setOptions with %s', (_, next) => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, search: 'external' })
      const changes = []

      ListBox.getInstance(side(el, 'source')).select('ada')
      el.addEventListener('change.coreui.list-box', event => changes.push(event.target.dataset.coreuiTransferList))
      transfer.setOptions(next(users))

      expect(transfer.getSelectedValues('source')).toEqual(['ada'])
      expect(changes).toEqual([])
    })

    it('should forget the selection of a value that leaves the options or turns disabled', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, search: 'external' })

      ListBox.getInstance(side(el, 'source')).selectAll(['ada', 'bob'])
      transfer.setOptions([{ value: 'bob', label: 'Bob', disabled: true }, { value: 'cleo', label: 'Cleo' }])

      expect(transfer.getSelectedValues('source')).toEqual([])

      transfer.setOptions(users)

      expect(transfer.getSelectedValues('source')).toEqual([])
      expect(option(el, 'source', 'ada').getAttribute('aria-selected')).toEqual('false')
    })

    it('should not check an option marked selected in setOptions after a start from the markup', () => {
      const el = setMarkup()
      const transfer = new Transfer(el, { search: 'external' })
      const changes = []

      el.addEventListener('change.coreui.list-box', () => changes.push('change'))
      transfer.setOptions([{ value: 'ada', label: 'Ada', selected: true }])

      expect(transfer.getSelectedValues('source')).toEqual([])
      expect(changes).toEqual([])
    })

    it('should clear the destination selection after a move', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, value: ['cleo'] })

      const chosen = option(el, 'target', 'cleo')

      chosen.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      click(chosen)
      transfer.moveToTarget(['ada'])

      expect(transfer.getSelectedValues('target')).toEqual([])
    })

    it('should release both lists when setLoading is called without a side', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users, loading: true })

      expect(side(el, 'source').classList.contains('loading')).toBeTrue()
      expect(side(el, 'target').classList.contains('loading')).toBeTrue()

      transfer.setLoading(false)

      expect(side(el, 'source').classList.contains('loading')).toBeFalse()
      expect(side(el, 'target').classList.contains('loading')).toBeFalse()
    })

    it('should mark a loading list as busy', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, { options: users })

      transfer.setLoading(true, 'source')

      expect(side(el, 'source').querySelector('.list-box-options').getAttribute('aria-busy')).toEqual('true')
      expect(side(el, 'target').querySelector('.list-box-options').hasAttribute('aria-busy')).toBeFalse()

      transfer.setLoading(true)

      expect(side(el, 'target').querySelector('.list-box-options').getAttribute('aria-busy')).toEqual('true')

      transfer.setLoading(false)

      expect(side(el, 'source').querySelector('.list-box-options').hasAttribute('aria-busy')).toBeFalse()
    })
  })

  describe('search', () => {
    it('should hide the options that do not match', () => {
      const el = setMarkup('', ['one', 'two', 'three'], ['four'], true)
      // eslint-disable-next-line no-new
      new Transfer(el)

      type(searchField(el, 'source'), 'o')

      expect(option(el, 'source', 'one').hasAttribute('hidden')).toBeFalse()
      expect(option(el, 'source', 'two').hasAttribute('hidden')).toBeFalse()
      expect(option(el, 'source', 'three').hasAttribute('hidden')).toBeTrue()
    })

    it('should let select all take only the options left by the search', () => {
      const el = setMarkup('', ['one', 'two', 'three'], ['four'], true)
      const transfer = new Transfer(el)

      type(searchField(el, 'source'), 'three')
      click(side(el, 'source').querySelector('.list-box-select-all'))

      expect(transfer.getSelectedValues('source')).toEqual(['three'])
    })

    it('should match the label of a described option', () => {
      const el = setMarkup('', ['one'], ['four'], true)
      side(el, 'source').querySelector('.list-box-options').innerHTML = [
        '<div class="list-box-option" data-coreui-value="one">',
        '<span class="list-box-option-label">Alpha</span>',
        '<span class="list-box-option-description">Beta</span>',
        '</div>'
      ].join('')
      const transfer = new Transfer(el)

      type(searchField(el, 'source'), 'beta')

      expect(option(el, 'source', 'one').hasAttribute('hidden')).toBeTrue()

      type(searchField(el, 'source'), 'alpha')

      expect(option(el, 'source', 'one').hasAttribute('hidden')).toBeFalse()
      expect(transfer.getSource()).toEqual(['one'])
    })

    it('should not filter in external search mode and report the query', () => {
      const el = setMarkup('', [], [])
      const transfer = new Transfer(el, {
        options: [{ value: 'ada', label: 'Ada' }, { value: 'bob', label: 'Bob' }],
        search: 'external'
      })
      const spy = jasmine.createSpy('search')

      el.addEventListener('search.coreui.transfer', event => spy(event.side, event.query))
      type(searchField(el, 'source'), 'zzz')

      expect(spy).toHaveBeenCalledWith('source', 'zzz')
      expect(option(el, 'source', 'ada').hasAttribute('hidden')).toBeFalse()
      expect(option(el, 'source', 'bob').hasAttribute('hidden')).toBeFalse()
      expect(transfer.getSource()).toEqual(['ada', 'bob'])
    })

    it('should report the side the external search was typed in', () => {
      const el = setMarkup('', [], [])
      // eslint-disable-next-line no-new
      new Transfer(el, { options: [{ value: 'ada', label: 'Ada' }], search: 'external', value: ['ada'] })
      const spy = jasmine.createSpy('search')

      el.addEventListener('search.coreui.transfer', event => spy(event.side, event.query))
      type(searchField(el, 'target'), 'ad')

      expect(spy).toHaveBeenCalledWith('target', 'ad')
    })

    it('should keep Enter in both search fields from submitting the form', async () => {
      const el = setMarkup()
      const form = document.createElement('form')
      const submit = vi.fn(event => event.preventDefault())
      el.replaceWith(form)
      form.append(el, Object.assign(document.createElement('button'), { type: 'submit' }))
      form.addEventListener('submit', submit)
      // eslint-disable-next-line no-new
      new Transfer(el, { search: true })

      for (const name of ['source', 'target']) {
        searchField(el, name).focus()
        // eslint-disable-next-line no-await-in-loop
        await userEvent.keyboard('o{Enter}')

        expect(searchField(el, name).value).toEqual('o')
      }

      expect(submit).not.toHaveBeenCalled()
    })

    it('should build the search field when the search option is on', () => {
      const el = setMarkup()
      // eslint-disable-next-line no-new
      new Transfer(el, { search: true, searchPlaceholder: 'Filter' })

      expect(searchField(el, 'source')).not.toBeNull()
      expect(searchField(el, 'source').placeholder).toEqual('Filter')
      expect(searchField(el, 'source').getAttribute('aria-label')).toEqual('Filter Available')
    })
  })

  describe('counter', () => {
    it('should read the selection against the visible options', () => {
      const el = setMarkup('', ['one', 'two', 'three'], ['four'], true)
      const transfer = new Transfer(el)

      expect(counter(el, 'source').textContent).toEqual('0/3 selected')

      transfer._sides.source.listBox.select('one')

      expect(counter(el, 'source').textContent).toEqual('1/3 selected')

      type(searchField(el, 'source'), 'three')

      expect(counter(el, 'source').textContent).toEqual('0/1 selected')
    })

    it('should follow the moved options', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToTarget(['one'])

      expect(counter(el, 'source').textContent).toEqual('0/2 selected')
      expect(counter(el, 'target').textContent).toEqual('0/2 selected')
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

    it('should announce the move with the count and the destination title', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToTarget(['one', 'two'])
      transfer.moveToSource(['four'])
      vi.advanceTimersByTime(100)

      expect(messages()).toEqual(['2 moved to Chosen', '1 moved to Available'])
    })

    it('should announce the same move twice in a row', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToTarget(['one'])
      transfer.moveToTarget(['two'])
      vi.advanceTimersByTime(100)

      expect(messages()).toEqual(['1 moved to Chosen', '1 moved to Chosen\u00A0'])
    })

    it('should announce in the modal dialog around it, which the page cannot see into', () => {
      const el = setMarkup()
      const host = document.createElement('div')
      fixtureEl.append(host)
      const dialog = document.createElement('dialog')
      host.attachShadow({ mode: 'open' }).append(dialog)
      dialog.append(el)
      const transfer = new Transfer(el)
      dialog.showModal()

      try {
        transfer.moveToTarget(['one'])
        vi.advanceTimersByTime(100)

        expect(dialog.querySelector(':scope > [data-coreui-live-announcer] [aria-live="polite"]').textContent).toEqual('1 moved to Chosen')
        expect(messages()).toEqual([])
      } finally {
        dialog.close()
      }
    })

    it('should announce the move before the change listeners run', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      el.addEventListener('change.coreui.transfer', () => {
        announce('Saved')
      })

      transfer.moveToTarget(['one'])
      vi.advanceTimersByTime(100)

      expect(messages()).toEqual(['1 moved to Chosen', 'Saved'])
    })

    it('should keep a dollar sign in the title', () => {
      const el = setMarkup()
      const transfer = new Transfer(el, { targetTitle: 'Price $$ and $&' })

      transfer.moveToTarget(['one'])
      vi.advanceTimersByTime(100)

      expect(messages()).toEqual(['1 moved to Price $$ and $&'])
    })

    it('should replace every placeholder in ariaMovedAnnouncement', () => {
      const el = setMarkup()
      const transfer = new Transfer(el, { ariaMovedAnnouncement: '{title}: {count} added, {count} in all to {title}' })

      transfer.moveToTarget(['one'])
      vi.advanceTimersByTime(100)

      expect(messages()).toEqual(['Chosen: 1 added, 1 in all to Chosen'])
    })
  })

  describe('update', () => {
    it('should place an option added later after the ones already there', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      side(el, 'source').querySelector('.list-box-options')
        .insertAdjacentHTML('afterbegin', '<div class="list-box-option" data-coreui-value="five">five</div>')
      transfer.update()
      transfer.moveToTarget(['five'])
      transfer.moveToSource(['five'])

      expect(transfer.getSource()).toEqual(['one', 'two', 'three', 'five'])
    })

    it('should take options added to the dom', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      side(el, 'source').querySelector('.list-box-options')
        .insertAdjacentHTML('beforeend', '<div class="list-box-option" data-coreui-value="five">five</div>')
      transfer.update()

      expect(transfer.getSource()).toEqual(['one', 'two', 'three', 'five'])
      expect(counter(el, 'source').textContent).toEqual('0/4 selected')
    })
  })

  describe('dispose', () => {
    it('should remove the option containers it built for its options', () => {
      fixtureEl.innerHTML = [
        '<div class="transfer">',
        '<div class="list-box transfer-list" data-coreui-transfer-list="source"></div>',
        '<div class="list-box transfer-list" data-coreui-transfer-list="target"></div>',
        '</div>'
      ].join('')
      const el = fixtureEl.querySelector('.transfer')

      new Transfer(el, { options: [{ value: 'a', label: 'A' }] }).dispose()

      expect(el.querySelectorAll('.list-box-options')).toHaveSize(0)
    })

    it('should remove the checkbox indicators from both lists, also on options it moved', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)

      transfer.moveToTarget(['one'])

      expect(el.querySelectorAll('.list-box-option-indicator')).toHaveSize(6)

      transfer.dispose()

      expect(option(el, 'target', 'one')).not.toBeNull()
      expect(el.querySelector('.list-box-option-indicator')).toBeNull()
    })

    it('should keep the chevrons it wrote into the empty move buttons', () => {
      const el = setMarkup()

      new Transfer(el).dispose()

      for (const button of el.querySelectorAll('[data-coreui-transfer-move]')) {
        expect(button.querySelector('svg')).not.toBeNull()
      }
    })

    it('should destroy both list boxes', () => {
      const el = setMarkup()
      const transfer = new Transfer(el)
      const sourceList = side(el, 'source')

      transfer.dispose()

      expect(Transfer.getInstance(el)).toBeNull()
      expect(sourceList).not.toBeNull()
    })
  })

  describe('jQueryInterface', () => {
    it('should create a transfer and call a method', () => {
      const el = setMarkup()

      jQueryMock.fn.transfer = Transfer.jQueryInterface
      jQueryMock.elements = [el]

      jQueryMock.fn.transfer.call(jQueryMock)
      expect(Transfer.getInstance(el)).not.toBeNull()

      jQueryMock.fn.transfer.call(jQueryMock, 'moveToTarget', ['one'])
      expect(Transfer.getInstance(el).getTarget()).toEqual(['four', 'one'])
    })

    it('should throw an error on undefined method', () => {
      const el = setMarkup()

      jQueryMock.fn.transfer = Transfer.jQueryInterface
      jQueryMock.elements = [el]

      expect(() => {
        jQueryMock.fn.transfer.call(jQueryMock, 'noMethod')
      }).toThrowError(TypeError, 'No method named "noMethod"')
    })
  })

  describe('setOptions input', () => {
    it('should throw a TypeError for a value that is not an array', () => {
      const transfer = new Transfer(setMarkup())

      expect(() => transfer.setOptions('x')).toThrowError(/Option "options"/)
    })

    it('should keep a selection through setOptions with the same values on a disabled transfer', () => {
      const users = [{ value: 'ada', label: 'Ada' }, { value: 'bob', label: 'Bob' }]
      const transfer = new Transfer(setMarkup(), { disabled: true, options: users })
      const list = transfer._sides.source.listBox

      list._store.commit(['ada'])
      transfer.setOptions(users)

      expect(list.getSelectedValues()).toEqual(['ada'])
    })
  })

  describe('total', () => {
    const text = (transfer, side) => transfer._sides[side].element.querySelector('.list-box-header').textContent

    it('should apply the total to the available list only', () => {
      const transfer = new Transfer(setMarkup(), { total: 120 })

      expect(text(transfer, 'source')).toContain('/120')
      expect(text(transfer, 'target')).not.toContain('/120')

      transfer.setTotal(7)
      expect(text(transfer, 'source')).toContain('/7')

      transfer.setTotal(null)
      expect(text(transfer, 'source')).not.toContain('/7')
    })
  })
})
