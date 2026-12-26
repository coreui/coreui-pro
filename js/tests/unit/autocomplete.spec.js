import { userEvent } from 'vitest/browser'
import { vi } from 'vitest'
import Autocomplete from '../../src/autocomplete.js'
import Dialog from '../../src/dialog.js'
import EventHandler from '../../src/dom/event-handler.js'
import Form from '../../src/form.js'
import {
  captureErrors, clearFixture, createEvent, getFixture, jQueryMock
} from '../helpers/fixture.js'

describe('Autocomplete', () => {
  const holdSelection = (autocomplete, options) => {
    for (const option of options) {
      autocomplete._known.set(String(option.value), option)
    }

    autocomplete._store.commit(options.map(option => String(option.value)))
  }

  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Autocomplete.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('Default', () => {
    it('should return plugin default config', () => {
      expect(Autocomplete.Default).toEqual(jasmine.any(Object))
    })
  })

  describe('DefaultType', () => {
    it('should return plugin default type config', () => {
      expect(Autocomplete.DefaultType).toEqual(jasmine.any(Object))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Autocomplete.DATA_KEY).toEqual('coreui.autocomplete')
    })
  })

  describe('constructor', () => {
    it('should take a disabled preselected option, as a native select does', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{
          label: 'X', value: 'x', selected: true, disabled: true
        }, { label: 'Y', value: 'y' }]
      })

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['x'])
      expect(autocomplete._inputElement.value).toBe('X')
    })

    it('should apply a preselected option without firing change or input', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const seen = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', () => seen.push('change'))
      autocompleteEl.addEventListener('input.coreui.autocomplete', () => seen.push('input'))

      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1', selected: true }, { label: 'Option 2', value: '2' }]
      })

      expect(seen).toEqual([])
      expect(autocomplete._inputElement.value).toBe('Option 1')
      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['1'])
    })

    it('should name the field by the aria-label or aria-labelledby on the host', () => {
      fixtureEl.innerHTML = [
        '<h2 id="country-heading">Shipping country</h2>',
        '<div id="labelled" aria-labelledby="country-heading"></div>',
        '<div id="named" aria-label="Country"></div>'
      ].join('')
      const labelled = new Autocomplete(fixtureEl.querySelector('#labelled'), { options: ['Poland'] })
      const named = new Autocomplete(fixtureEl.querySelector('#named'), { options: ['Poland'] })

      expect(labelled._inputElement.getAttribute('aria-labelledby')).toBe('country-heading')
      expect(labelled._element.hasAttribute('aria-labelledby')).toBeFalse()
      expect(named._inputElement.getAttribute('aria-label')).toBe('Country')
      expect(named._element.hasAttribute('aria-label')).toBeFalse()
    })

    it('should move the other aria attributes on the host to the field and keep its own', () => {
      fixtureEl.innerHTML = '<div aria-activedescendant="stale" aria-errormessage="country-error" aria-expanded="true" aria-hidden="true" aria-required="true"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('div'), { options: ['Poland'] })

      expect(autocomplete._inputElement.getAttribute('aria-errormessage')).toBe('country-error')
      expect(autocomplete._inputElement.getAttribute('aria-required')).toBe('true')
      expect(autocomplete._inputElement.getAttribute('aria-expanded')).toBe('false')
      expect(autocomplete._inputElement.hasAttribute('aria-activedescendant')).toBeFalse()
      expect(autocomplete._inputElement.hasAttribute('aria-hidden')).toBeFalse()
      expect(autocomplete._element.getAttribute('aria-hidden')).toBe('true')
      expect(autocomplete._element.hasAttribute('aria-required')).toBeFalse()
    })

    it('should name the field by a label pointing at its id', () => {
      fixtureEl.innerHTML = '<label for="country">Country</label><div data-coreui-id="country"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('div'), { options: ['Poland'] })

      expect([...autocomplete._inputElement.labels].map(label => label.textContent)).toEqual(['Country'])
    })

    it('should take care of element either passed as a CSS selector or DOM element', () => {
      fixtureEl.innerHTML = [
        '<div class="autocomplete" data-coreui-autocomplete>',
        '</div>'
      ].join('')

      const autocompleteEl = fixtureEl.querySelector('[data-coreui-autocomplete]')
      const autocompleteBySelector = new Autocomplete('[data-coreui-autocomplete]', { options: [] })
      expect(autocompleteBySelector._element).toEqual(autocompleteEl)

      const autocompleteByElement = new Autocomplete(autocompleteEl, { options: [] })
      expect(autocompleteByElement._element).toEqual(autocompleteEl)
    })

    it('should create autocomplete with default options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl)

      expect(autocomplete._config.allowOnlyDefinedOptions).toBe(false)
      expect(autocomplete._config.cleaner).toBe(false)
      expect(autocomplete._config.disabled).toBe(false)
      expect(autocomplete._config.options).toEqual([])
      expect(autocomplete._config.placeholder).toBe(null)
    })

    it('should create autocomplete with custom options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const config = {
        allowOnlyDefinedOptions: true,
        cleaner: true,
        disabled: false,
        placeholder: 'Select an option',
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' }
        ]
      }
      const autocomplete = new Autocomplete(autocompleteEl, config)

      expect(autocomplete._config.allowOnlyDefinedOptions).toBe(true)
      expect(autocomplete._config.cleaner).toBe(true)
      expect(autocomplete._config.disabled).toBe(false)
      expect(autocomplete._config.placeholder).toBe('Select an option')
      expect(autocomplete._config.options).toEqual(config.options)
    })

    it('should create autocomplete structure with input element', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      expect(autocompleteEl.classList.contains('autocomplete')).toBe(true)
      expect(autocomplete._inputElement).toBeTruthy()
      expect(autocomplete._inputElement.tagName).toBe('INPUT')
      expect(autocomplete._inputElement.getAttribute('role')).toBe('combobox')
      expect(autocomplete._inputElement.getAttribute('aria-autocomplete')).toBe('list')
      expect(autocomplete._inputElement.getAttribute('aria-haspopup')).toBe('listbox')
      expect(autocomplete._inputElement.getAttribute('aria-controls')).toBeNull()
    })

    it('should point aria-controls at the list only while the list is in the document', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), { options: ['Option 1', 'Option 2'] })
      const input = autocomplete._inputElement

      autocomplete.show()

      expect(document.getElementById(input.getAttribute('aria-controls'))).toBe(autocomplete._menu.querySelector('[role="listbox"]'))
      expect(input.getAttribute('aria-owns')).toBeNull()

      autocomplete.hide()

      expect(input.getAttribute('aria-controls')).toBeNull()

      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })

      expect(autocomplete._menu.isConnected).toBeFalse()
      expect(input.getAttribute('aria-controls')).toBeNull()

      autocomplete.setOptions(['Option 3'])

      expect(input.getAttribute('aria-controls')).toBeNull()
    })

    it('should point a moved list through aria-controls only, with no aria-owns', () => {
      fixtureEl.innerHTML = '<div style="overflow: hidden"><div class="autocomplete"></div></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), { options: ['Option 1'] })
      const input = autocomplete._inputElement

      autocomplete.show()

      expect(autocomplete._menu.parentElement).toBe(document.body)
      expect(document.getElementById(input.getAttribute('aria-controls'))).not.toBeNull()
      expect(input.getAttribute('aria-owns')).toBeNull()
    })

    it('should render each option with role="option"', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ value: 1, label: 'One' }, { value: 2, label: 'Two' }]
      })

      const optionEls = autocomplete._optionsElement.querySelectorAll('.list-box-option')
      expect(optionEls.length).toBe(2)
      for (const optionEl of optionEls) {
        expect(optionEl.getAttribute('role')).toBe('option')
        expect(optionEl.getAttribute('aria-selected')).toBe('false')
      }
    })

    it('should create autocomplete with cleaner button when cleaner option is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { cleaner: true, options: [] })

      expect(autocomplete._cleanerElement).toBeTruthy()
      expect(autocomplete._cleanerElement.classList.contains('form-control-cleaner')).toBe(true)
    })

    it('should create autocomplete with indicator button when indicator option is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { pickerIcon: true, options: [] })

      expect(autocomplete._indicatorElement).toBeTruthy()
      expect(autocomplete._indicatorElement.classList.contains('form-control-action')).toBe(true)
      expect(autocomplete._indicatorElement.tabIndex).toBe(-1)
    })

    it('should create autocomplete with options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const options = [
        { label: 'Option 1', value: '1' },
        { label: 'Option 2', value: '2' }
      ]
      const autocomplete = new Autocomplete(autocompleteEl, { options })

      expect(autocomplete._options).toEqual(options)
      expect(autocomplete._optionsElement).toBeTruthy()
      expect(autocomplete._optionsElement.classList.contains('list-box-options')).toBe(true)
    })

    it('should create disabled autocomplete', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        disabled: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      expect(autocompleteEl.classList.contains('disabled')).toBe(true)
      expect(autocomplete._inputElement.disabled).toBeTrue()
      expect(autocomplete._inputElement.tabIndex).toBe(-1)
    })

    it('should create the cleaner hidden when disabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        disabled: true,
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })

      expect(autocomplete._cleanerElement.style.display).toBe('none')
    })

    it('should disable the indicator when disabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        disabled: true,
        pickerIcon: true,
        options: []
      })

      expect(autocomplete._indicatorElement.disabled).toBe(true)
    })

    it('should use custom id when provided', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        id: 'my-custom-id',
        options: []
      })

      expect(autocomplete._inputElement.id).toBe('my-custom-id')
    })

    it('should set required attribute on input when required is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        required: true,
        options: []
      })

      expect(autocomplete._inputElement.required).toBeTrue()
    })

    it('should set placeholder on input', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        placeholder: 'Type here...',
        options: []
      })

      expect(autocomplete._inputElement.placeholder).toBe('Type here...')
    })

    it('should set name attribute on input', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        name: 'my-input',
        options: []
      })

      expect(autocomplete._inputElement.getAttribute('name')).toBe('my-input')
    })

    it('should add is-invalid class when invalid is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { // eslint-disable-line no-unused-vars
        invalid: true,
        options: []
      })

      expect(autocompleteEl.classList.contains('is-invalid')).toBe(true)
    })

    it('should add is-valid class when valid is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { // eslint-disable-line no-unused-vars
        valid: true,
        options: []
      })

      expect(autocompleteEl.classList.contains('is-valid')).toBe(true)
    })

    it('should keep a validation class written in the markup without taking it as a state', () => {
      fixtureEl.innerHTML = '<div class="autocomplete is-invalid"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      expect(autocompleteEl.classList.contains('is-invalid')).toBeTrue()
      expect(autocomplete._inputElement.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should set optionsMaxHeight on the options container', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        optionsMaxHeight: 200,
        options: [{ label: 'Option 1', value: '1' }]
      })

      expect(autocomplete._optionsElement.style.maxHeight).toBe('200px')
      expect(autocomplete._optionsElement.style.overflowY).toBe('auto')
    })

    it('should not set maxHeight when optionsMaxHeight is auto', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        optionsMaxHeight: 'auto',
        options: [{ label: 'Option 1', value: '1' }]
      })

      expect(autocomplete._optionsElement.style.maxHeight).toBe('')
    })

    it('should pre-select option when value config matches', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        value: '2',
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' }
        ]
      })

      expect(autocomplete._selectedOptions().length).toBe(1)
      expect(autocomplete._selectedOptions()[0].value).toBe('2')
      expect(autocomplete._inputElement.value).toBe('Option 2')
    })

    it('should pre-select option when selected property is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2', selected: true }
        ]
      })

      expect(autocomplete._selectedOptions().length).toBe(1)
      expect(autocomplete._selectedOptions()[0].value).toBe('2')
    })

    it('should handle string options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Apple', 'Banana', 'Cherry']
      })

      expect(autocomplete._options[0].label).toBe('Apple')
      expect(autocomplete._options[0].value).toBe('Apple')
      expect(autocomplete._options[1].label).toBe('Banana')
      expect(autocomplete._options[1].value).toBe('Banana')
    })

    it('should handle options as comma-separated string via configAfterMerge', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: 'Apple, Banana, Cherry'
      })

      expect(autocomplete._options[0].label).toBe('Apple')
      expect(autocomplete._options[0].value).toBe('Apple')
      expect(autocomplete._options[1].label).toBe('Banana')
      expect(autocomplete._options[2].label).toBe('Cherry')
    })

    it('should turn globalSearch on by default and search externally only for search external', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      expect(autocomplete._config.globalSearch).toBe(true)
      expect(autocomplete._isExternalSearch()).toBe(false)

      autocomplete.dispose()

      expect(new Autocomplete(autocompleteEl, { options: [], search: 'external' })._isExternalSearch()).toBe(true)
    })

    it('should create hint input while disabled, for the field to hint once enabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        disabled: true,
        showHints: true,
        options: []
      })

      expect(autocomplete._inputHintElement).not.toBeNull()
    })

    it('should create hint input when showHints is true and not disabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: []
      })

      expect(autocomplete._inputHintElement).toBeTruthy()
      expect(autocomplete._inputHintElement.classList.contains('autocomplete-input-hint')).toBe(true)
      expect(autocomplete._inputHintElement.readOnly).toBe(true)
      expect(autocomplete._inputHintElement.tabIndex).toBe(-1)
      expect(autocomplete._inputHintElement.hasAttribute('name')).toBeFalse()
    })

    it('should not submit a field the page did not name', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="autocomplete"></div></form>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: ['Angular'] })

      autocomplete._inputElement.value = 'Angular'

      expect(autocomplete._inputElement.hasAttribute('name')).toBeFalse()
      expect([...new FormData(fixtureEl.querySelector('#form')).keys()]).toEqual([])
    })

    it('should submit the configured name once when showHints is true', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="autocomplete"></div></form>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        name: 'tech',
        showHints: true,
        options: ['Angular']
      })

      autocomplete._inputElement.value = 'Angular'

      const formData = new FormData(fixtureEl.querySelector('#form'))

      expect(autocomplete._inputHintElement).not.toBeNull()
      expect(formData.getAll('tech')).toEqual(['Angular'])
    })

    it('should submit nothing extra when showHints is true and no name is set', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="autocomplete"></div></form>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: ['Angular']
      })

      const keys = [...new FormData(fixtureEl.querySelector('#form')).keys()]

      expect(autocomplete._inputHintElement).not.toBeNull()
      expect(keys).toEqual([])
    })

    it('should take a tab stop the page wrote off the host, so the field is the only one', () => {
      fixtureEl.innerHTML = '<div class="autocomplete" tabindex="0"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      // eslint-disable-next-line no-new
      new Autocomplete(autocompleteEl, { options: [] })

      expect(autocompleteEl.hasAttribute('tabindex')).toBe(false)
    })

    it('should refuse a search option given as an array', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'

      expect(() => new Autocomplete(fixtureEl.querySelector('.autocomplete'), { search: ['external'] })).toThrowError(TypeError)
    })

    it('should leave the host without a tab stop of its own', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      new Autocomplete(autocompleteEl, { options: [] }) // eslint-disable-line no-new

      expect(autocompleteEl.hasAttribute('tabindex')).toBe(false)
    })

    it('should put the focus in the field when the frame is clicked', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [{ label: 'Option 1', value: '1' }] })

      autocompleteEl.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(document.activeElement).toBe(autocomplete._inputElement)
    })
  })

  describe('validation', () => {
    const OPTIONS = [{ label: 'Option 1', value: '1' }, { label: 'Option 2', value: '2' }]
    const settle = () => new Promise(resolve => {
      setTimeout(resolve)
    })
    const mountInForm = (config = {}, { attributes = '', classes = '' } = {}) => {
      fixtureEl.innerHTML = `<form ${attributes}><div class="autocomplete ${classes}"></div><div class="invalid-feedback">Pick a country.</div><button type="submit">Send</button></form>`
      const form = fixtureEl.querySelector('form')
      form.addEventListener('submit', event => event.preventDefault())
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { name: 'country', options: OPTIONS, ...config })

      return {
        autocomplete, element, form, input: autocomplete._inputElement
      }
    }

    const typeInto = (input, text) => {
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }

    it('should keep a given state while a native reset empties the search', async () => {
      const { autocomplete, element, form, input } = mountInForm()
      const seen = []

      typeInto(input, 'Opt')
      autocomplete.setValidationState('invalid')
      element.addEventListener('input.coreui.autocomplete', () => seen.push([element.classList.contains('is-invalid'), input.getAttribute('aria-invalid')]))
      form.reset()
      await settle()

      expect(seen).toEqual([[true, 'true']])
    })

    it('should show validationState on the frame and the field, describe the field with the message while it is invalid, and let the form submit', () => {
      const { autocomplete, element, form, input } = mountInForm({ validationState: 'invalid' })
      const { id } = fixtureEl.querySelector('.invalid-feedback')

      expect(element).toHaveClass('is-invalid')
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(input.getAttribute('aria-describedby')).toBe(id)
      expect(form.checkValidity()).toBeTrue()

      autocomplete.setValidationState('warning')

      expect(element.className).toContain('is-warning')
      expect(element).not.toHaveClass('is-invalid')
      expect(input.hasAttribute('aria-invalid')).toBeFalse()
      expect(input.hasAttribute('aria-describedby')).toBeFalse()
      expect(form.checkValidity()).toBeTrue()
    })

    it('should take validationState from a data attribute and let it win over the deprecated aliases', () => {
      fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-validation-state="valid"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      new Autocomplete(element, { invalid: true, options: OPTIONS }) // eslint-disable-line no-new

      expect(element).toHaveClass('is-valid')
      expect(element).not.toHaveClass('is-invalid')
    })

    it('should show a given state while disabled without blocking the submit', () => {
      const { element, form } = mountInForm({ disabled: true, validationState: 'invalid' })

      expect(element).toHaveClass('is-invalid')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should change only the state on setValidationState', () => {
      const { autocomplete, element, input } = mountInForm({ validationState: 'valid' })
      const items = autocomplete._options
      input.value = 'Opt'

      autocomplete.setValidationState('invalid')

      expect(autocomplete._options).toBe(items)
      expect(input.value).toBe('Opt')
      expect(element).toHaveClass('is-invalid')
      expect(element).not.toHaveClass('is-valid')

      autocomplete.setValidationState(null)

      expect(element).not.toHaveClass('is-valid')
      expect(element).not.toHaveClass('is-invalid')
    })

    it.each([
      ['typing', ({ input }) => typeInto(input, 'x')],
      ['a pick of a different option', ({ autocomplete }) => autocomplete._onOptionSelected('2')],
      ['the cleaner', ({ autocomplete }) => autocomplete._cleanerElement.click()],
      ['Backspace on the selected option', ({ input }) => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))],
      ['Delete on the selected option', ({ input }) => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))]
    ])('should keep a given state through %s, and leave a state class the markup carried', (_, act) => {
      for (const pageClass of ['', 'is-invalid']) {
        const mounted = mountInForm({ cleaner: true, value: '1', validationState: 'invalid' }, { classes: pageClass })

        act(mounted)

        expect(mounted.element).toHaveClass('is-invalid')
        expect(mounted.input.getAttribute('aria-invalid')).toBe('true')
        expect(mounted.form.checkValidity()).toBeTrue()

        mounted.autocomplete.dispose()

        expect(mounted.element.classList.contains('is-invalid')).toBe(Boolean(pageClass))
      }
    })

    it.each([['Escape', 'escape'], ['a click outside', 'click'], ['leaving the field', 'blur']])('should keep a given state when %s empties a field that takes only defined options', async (_, how) => {
      const { element, input } = mountInForm({ allowOnlyDefinedOptions: true, validationState: 'invalid' })
      input.focus()
      await userEvent.keyboard('Op')
      Autocomplete.getInstance(element).setValidationState('invalid')

      if (how === 'escape') {
        await userEvent.keyboard('{Escape}{Escape}')
      } else if (how === 'click') {
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      } else {
        input.blur()
      }

      expect(input.value).toBe('')
      expect(element).toHaveClass('is-invalid')
    })

    it('should keep a given state when Escape leaves an empty field empty', async () => {
      const { element, input } = mountInForm({ allowOnlyDefinedOptions: true, validationState: 'invalid' })
      input.focus()

      await userEvent.keyboard('{Escape}')

      expect(element).toHaveClass('is-invalid')
    })

    it('should keep a given state through changes from code and through user actions that change nothing', () => {
      const { autocomplete, element, input } = mountInForm({ value: '1', validationState: 'invalid' }, { classes: 'is-invalid' })

      autocomplete._onOptionSelected('1')
      autocomplete.setOptions([...OPTIONS, { label: 'Option 3', value: '3' }])
      autocomplete.setValue('2')
      autocomplete.clear()
      autocomplete.setValue(null)

      expect(element).toHaveClass('is-invalid')
      expect(input.getAttribute('aria-invalid')).toBe('true')

      autocomplete.dispose()

      expect(element).toHaveClass('is-invalid')
    })

    it('should keep the state at change.coreui.autocomplete and drop it at once when the page clears it there', () => {
      const { autocomplete, element, input } = mountInForm({ validationState: 'invalid' })
      const seen = []

      element.addEventListener('change.coreui.autocomplete', () => {
        seen.push(element.classList.contains('is-invalid'))
        autocomplete.setValidationState(null)
        seen.push(element.classList.contains('is-invalid'))
      }, { once: true })
      autocomplete._onOptionSelected('2')

      expect(seen).toEqual([true, false])
      expect(element).not.toHaveClass('is-invalid')
      expect(input.hasAttribute('aria-invalid')).toBeFalse()
    })

    const clickOption = (autocomplete, value) => {
      autocomplete.show()
      autocomplete._optionsElement.querySelector(`.list-box-option[data-coreui-value="${value}"]`).click()
    }

    const giveStateForRejectedText = ({ autocomplete, element, input }, { symmetric = false } = {}) => {
      const rejected = input.value
      const seen = []
      const followText = event => {
        seen.push([event.type.split('.')[0], input.value])

        if (symmetric) {
          autocomplete.setValidationState(input.value === rejected ? 'invalid' : null)
        } else if (input.value !== rejected) {
          autocomplete.setValidationState(null)
        }
      }

      autocomplete.setValidationState('invalid')
      element.addEventListener('change.coreui.autocomplete', followText)
      element.addEventListener('input.coreui.autocomplete', followText)

      return seen
    }

    const typeText = async (input, text) => {
      input.focus()
      await userEvent.keyboard(text)
    }

    it.each([
      ['an open and an outside close', {}, async ({ autocomplete }) => {
        autocomplete.show()
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
      }, []],
      ['Tab out of the open panel', { text: 'Opt' }, async ({ autocomplete }) => {
        expect(autocomplete._isShown()).toBeTrue()
        await userEvent.keyboard('{Tab}')
      }, []],
      ['Enter on unchanged text', { text: 'Opt' }, async () => {
        await userEvent.keyboard('{Enter}')
      }, [['input', 'Opt']]],
      ['a pick of the already selected option', {}, async ({ autocomplete }) => clickOption(autocomplete, '1'), []],
      ['a native reset to the same value', {}, async ({ form }) => {
        form.reset()
        await settle()
      }, []]
    ])('keeps a given state through %s when the page clears it only for a changed text', async (_, { text }, act, events) => {
      const check = async symmetric => {
        const mounted = mountInForm(text ? { cleaner: true } : { cleaner: true, value: '1' })

        if (text) {
          await typeText(mounted.input, text)
        }

        const seen = giveStateForRejectedText(mounted, { symmetric })

        await act(mounted)

        expect(seen).toEqual(events)
        expect(mounted.element).toHaveClass('is-invalid')
        expect(mounted.input.getAttribute('aria-invalid')).toBe('true')
        mounted.autocomplete.dispose()
      }

      await check(false)
      await check(true)
    })

    it.each([
      ['typing', async ({ input }) => {
        input.focus()
        input.setSelectionRange(input.value.length, input.value.length)
        await userEvent.keyboard('x')
      }, [['change', 'Option 1x'], ['input', 'Option 1x']]],
      ['a pick of another option', async ({ autocomplete }) => clickOption(autocomplete, '2'), [['change', 'Option 2'], ['input', 'Option 2']]],
      ['the cleaner', async ({ autocomplete }) => autocomplete._cleanerElement.click(), [['input', ''], ['change', '']]],
      ['Backspace that removes the selection', async ({ input }) => {
        input.focus()
        input.setSelectionRange(input.value.length, input.value.length)
        await userEvent.keyboard('{Backspace}')
      }, [['change', 'Option 1'], ['input', 'Option ']]],
      ['Delete that removes the selection', async ({ input }) => {
        input.focus()
        input.setSelectionRange(0, 0)
        await userEvent.keyboard('{Delete}')
      }, [['change', 'Option 1'], ['input', 'ption 1']]],
      ['Backspace over the whole selected label', async ({ input }) => {
        input.focus()
        input.select()
        await userEvent.keyboard('{Backspace}')
      }, [['change', 'Option 1'], ['input', '']]]
    ])('clears a given state on %s when the page clears it only for a changed text', async (_, act, events) => {
      const check = async symmetric => {
        const mounted = mountInForm({ cleaner: true, value: '1' })
        const seen = giveStateForRejectedText(mounted, { symmetric })

        await act(mounted)

        expect(seen).toEqual(events)
        expect(mounted.element).not.toHaveClass('is-invalid')
        expect(mounted.input.hasAttribute('aria-invalid')).toBeFalse()
        mounted.autocomplete.dispose()
      }

      await check(false)
      await check(true)
    })

    it.each([
      ['the user types a character and deletes it', async ({ input }) => {
        input.focus()
        input.setSelectionRange(input.value.length, input.value.length)
        await userEvent.keyboard('x{Backspace}')
        await userEvent.keyboard('{Tab}')
        await settle()
      }, [['change', 'Option 1x'], ['input', 'Option 1x'], ['input', 'Option 1'], ['change', 'Option 1'], ['input', 'Option 1']]],
      ['a native reset restores the rejected value', async ({ autocomplete, form }) => {
        clickOption(autocomplete, '2')
        form.reset()
        await settle()
      }, [['change', 'Option 2'], ['input', 'Option 2'], ['change', 'Option 1']]]
    ])('shows a given state again when %s brings the rejected text back', async (_, act, events) => {
      const mounted = mountInForm({ cleaner: true, value: '1' })
      const seen = giveStateForRejectedText(mounted, { symmetric: true })

      await act(mounted)

      expect(seen).toEqual(events)
      expect(mounted.input.value).toBe('Option 1')
      expect(mounted.element).toHaveClass('is-invalid')
      expect(mounted.input.getAttribute('aria-invalid')).toBe('true')
    })

    describe('with allowOnlyDefinedOptions', () => {
      const mountRejected = () => mountInForm({ allowOnlyDefinedOptions: true, cleaner: true, value: '1' })

      const leave = async () => {
        await userEvent.keyboard('{Tab}')
        await settle()
      }

      const clickOutside = async input => {
        input.blur()
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
        await settle()
      }

      const replaceText = async (input, text) => {
        input.focus()
        input.select()
        await userEvent.keyboard(text)
      }

      it.each([
        ['an open and an outside close', async ({ autocomplete }) => {
          autocomplete.show()
          document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
          await settle()
        }, []],
        ['an open and Escape, then leaving the field', async ({ input }) => {
          input.focus()
          await userEvent.keyboard('{ArrowDown}')
          await userEvent.keyboard('{Escape}')
          await leave()
        }, []],
        ['Delete that removes no text, then leaving the field', async ({ input }) => {
          input.focus()
          input.setSelectionRange(input.value.length, input.value.length)
          await userEvent.keyboard('{Delete}')
          await leave()
        }, [['change', 'Option 1'], ['change', 'Option 1'], ['input', 'Option 1']]],
        ['Backspace that removes no text, then leaving the field', async ({ input }) => {
          input.focus()
          input.setSelectionRange(0, 0)
          await userEvent.keyboard('{Backspace}')
          await leave()
        }, [['change', 'Option 1'], ['change', 'Option 1'], ['input', 'Option 1']]],
        ['a native reset to the same value', async ({ form }) => {
          form.reset()
          await settle()
        }, []]
      ])('keeps a given state through %s when the page clears it only for a changed text', async (_, act, events) => {
        const check = async symmetric => {
          const mounted = mountRejected()
          const seen = giveStateForRejectedText(mounted, { symmetric })

          await act(mounted)

          expect(seen).toEqual(events)
          expect(mounted.input.value).toBe('Option 1')
          expect(mounted.element).toHaveClass('is-invalid')
          expect(mounted.input.getAttribute('aria-invalid')).toBe('true')
          mounted.autocomplete.dispose()
        }

        await check(false)
        await check(true)
      })

      it.each([
        ['one more character, then leaving the field that empties it', async ({ input }) => {
          input.focus()
          input.setSelectionRange(input.value.length, input.value.length)
          await userEvent.keyboard('x')
          await leave()
        }, [['change', 'Option 1x'], ['input', 'Option 1x'], ['input', ''], ['change', '']], ''],
        ['text that names no option, then Escape that empties it', async ({ input }) => {
          await replaceText(input, 'Zed')
          await userEvent.keyboard('{Escape}')
          await settle()
        }, [['change', 'Z'], ['input', 'Z'], ['input', 'Ze'], ['input', 'Zed'], ['input', '']], ''],
        ['text that names no option, then a click outside that empties it', async ({ input }) => {
          await replaceText(input, 'Zed')
          await clickOutside(input)
        }, [['change', 'Z'], ['input', 'Z'], ['input', 'Ze'], ['input', 'Zed'], ['input', ''], ['change', '']], ''],
        ['a pick of another option', async ({ autocomplete }) => clickOption(autocomplete, '2'), [['change', 'Option 2'], ['input', 'Option 2']], 'Option 2'],
        ['the cleaner', async ({ autocomplete }) => autocomplete._cleanerElement.click(), [['input', ''], ['change', '']], '']
      ])('clears a given state on %s when the page clears it only for a changed text', async (_, act, events, text) => {
        const check = async symmetric => {
          const mounted = mountRejected()
          const seen = giveStateForRejectedText(mounted, { symmetric })

          await act(mounted)

          expect(seen).toEqual(events)
          expect(mounted.input.value).toBe(text)
          expect(mounted.element).not.toHaveClass('is-invalid')
          expect(mounted.input.hasAttribute('aria-invalid')).toBeFalse()
          mounted.autocomplete.dispose()
        }

        await check(false)
        await check(true)
      })

      const mountEmpty = () => mountInForm({ allowOnlyDefinedOptions: true, cleaner: true })

      it.each([
        ['leaving the field empties a text that names no option', mountEmpty, async ({ input }) => {
          await typeText(input, 'Zed')
          await leave()
        }, [['input', 'Z'], ['input', 'Ze'], ['input', 'Zed'], ['input', ''], ['change', '']], ''],
        ['Escape empties a text that names no option', mountEmpty, async ({ input }) => {
          await typeText(input, 'Zed')
          await userEvent.keyboard('{Escape}')
          await settle()
        }, [['input', 'Z'], ['input', 'Ze'], ['input', 'Zed'], ['input', '']], ''],
        ['the user types a character and deletes it', mountRejected, async ({ input }) => {
          input.focus()
          input.setSelectionRange(input.value.length, input.value.length)
          await userEvent.keyboard('x{Backspace}')
          await leave()
        }, [['change', 'Option 1x'], ['input', 'Option 1x'], ['input', 'Option 1'], ['change', 'Option 1'], ['input', 'Option 1']], 'Option 1'],
        ['a native reset restores the rejected value', mountRejected, async ({ autocomplete, form }) => {
          clickOption(autocomplete, '2')
          form.reset()
          await settle()
        }, [['change', 'Option 2'], ['input', 'Option 2'], ['change', 'Option 1']], 'Option 1']
      ])('shows a given state again when %s brings the rejected text back', async (_, mount, act, events, text) => {
        const mounted = mount()
        const seen = giveStateForRejectedText(mounted, { symmetric: true })

        await act(mounted)

        expect(seen).toEqual(events)
        expect(mounted.input.value).toBe(text)
        expect(mounted.element).toHaveClass('is-invalid')
        expect(mounted.input.getAttribute('aria-invalid')).toBe('true')
      })
    })

    it('should keep a state the page gives on the change Backspace reports through the input of the same key', async () => {
      const { autocomplete, element, input } = mountInForm({ value: '1', validationState: 'invalid' })

      element.addEventListener('change.coreui.autocomplete', () => autocomplete.setValidationState('invalid'), { once: true })
      input.focus()
      input.setSelectionRange(input.value.length, input.value.length)
      await userEvent.keyboard('{Backspace}')

      expect(input.value).toBe('Option ')
      expect(element).toHaveClass('is-invalid')
    })

    it('should show what a validation reports on the frame and the field, and leave the field to itself when the form plugin marks the controls', () => {
      const { element, form, input } = mountInForm({ required: true }, { attributes: 'data-coreui-validate novalidate' })

      Form.getOrCreateInstance(form).validate()

      const { id } = fixtureEl.querySelector('.invalid-feedback')

      expect(element).toHaveClass('is-invalid')
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(input.getAttribute('aria-describedby')).toBe(id)
      expect(input.className).toBe('form-control')

      typeInto(input, 'Option 1')

      expect(element).not.toHaveClass('is-invalid')
      expect(input.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should not read aria-invalid on the element, nor a state class the page writes', () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete" aria-invalid="true"></div></form>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { options: OPTIONS })

      element.classList.add('is-invalid')
      autocomplete._onOptionSelected('2')

      expect(autocomplete._inputElement.hasAttribute('aria-invalid')).toBeFalse()
      expect(element.getAttribute('aria-invalid')).toBe('true')
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should keep the description the page gives its input and add the message only while it is invalid', () => {
      const { autocomplete, input } = mountInForm()
      const observer = new MutationObserver(() => {})
      input.setAttribute('aria-describedby', 'help')

      autocomplete.setValidationState('invalid')
      const { id } = fixtureEl.querySelector('.invalid-feedback')

      expect(input.getAttribute('aria-describedby')).toBe(`help ${id}`)

      observer.observe(input, { attributeFilter: ['aria-describedby', 'aria-invalid'] })
      autocomplete.setOptions(OPTIONS)
      input.dispatchEvent(new Event('focusout'))

      expect(observer.takeRecords()).toHaveSize(0)
      observer.disconnect()

      typeInto(input, 'x')

      expect(input.getAttribute('aria-describedby')).toBe(`help ${id}`)

      autocomplete.setValidationState(null)

      expect(input.getAttribute('aria-describedby')).toBe('help')
    })

    it('should describe the input with the message named in data-coreui-invalid-feedback on the element', () => {
      fixtureEl.innerHTML = '<form><p id="ac-message">Pick a country.</p><div class="autocomplete" data-coreui-invalid-feedback="ac-message"></div></form>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), { options: OPTIONS, validationState: 'invalid' })

      expect(autocomplete._inputElement.getAttribute('aria-describedby')).toBe('ac-message')
    })

    it.each([['leaving the field', 'blur'], ['Enter', 'enter']])('should keep a given state when %s picks the option the text already names', (_, how) => {
      for (const disabled of [false, true]) {
        const { autocomplete, element, input } = mountInForm({ options: [{ label: 'Option 1', value: '1', disabled }, { label: 'Option 2', value: '2' }] })
        typeInto(input, 'Option 1')
        autocomplete.setValidationState('invalid')

        if (how === 'blur') {
          input.dispatchEvent(new FocusEvent('blur'))
        } else {
          input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        }

        expect(element).toHaveClass('is-invalid')
        autocomplete.dispose()
      }
    })

    it.each([['leaving the field', 'blur'], ['Enter', 'enter']])('should take the option a label with spaces around it names on %s, and hint from the trimmed start', (_, how) => {
      const { autocomplete, input } = mountInForm({ allowOnlyDefinedOptions: true, options: ['Apple', 'Banana'], showHints: true })

      typeInto(input, '  app')

      expect(autocomplete._inputHintElement.value).toBe('  apple')

      typeInto(input, 'Apple ')

      if (how === 'blur') {
        input.dispatchEvent(new FocusEvent('blur'))
      } else {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      }

      expect(autocomplete._selectedOptions().map(option => option.label)).toEqual(['Apple'])
    })

    it.each([['leaving the field', 'blur'], ['Enter', 'enter']])('should open on a padded query, hint nothing for spaces alone and confirm a label padded on its own side on %s', (_, how) => {
      const { autocomplete, input } = mountInForm({ allowOnlyDefinedOptions: true, options: [{ label: 'Apple ', value: 'apple' }, 'Banana'], showHints: true })

      typeInto(input, '   ')

      expect(autocomplete._inputHintElement.value).toBe('')

      typeInto(input, '  app')

      expect(autocomplete._isShown()).toBeTrue()

      typeInto(input, 'apple')

      if (how === 'blur') {
        input.dispatchEvent(new FocusEvent('blur'))
      } else {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      }

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['apple'])
    })

    it('should keep a given state when an input leaves the text as it was', () => {
      const { autocomplete, element, input } = mountInForm()
      typeInto(input, 'Germany')
      autocomplete.setValidationState('invalid')

      typeInto(input, 'Germany')

      expect(element).toHaveClass('is-invalid')

      autocomplete._onOptionSelected('1')
      autocomplete.setValidationState('invalid')
      typeInto(input, 'Option 1')

      expect(element).toHaveClass('is-invalid')
    })

    it('should keep a given state at input.coreui.autocomplete when the cleaner empties the field', () => {
      const { autocomplete, element, input } = mountInForm({ cleaner: true, value: '1', validationState: 'invalid' })
      const seen = []

      element.addEventListener('input.coreui.autocomplete', () => seen.push([element.classList.contains('is-invalid'), input.getAttribute('aria-invalid')]))
      autocomplete._cleanerElement.click()

      expect(seen[0]).toEqual([true, 'true'])
    })

    it('should keep a state the page gives on input.coreui.autocomplete when Escape empties a field that takes only defined options', async () => {
      const { autocomplete, element, input } = mountInForm({ allowOnlyDefinedOptions: true })

      element.addEventListener('input.coreui.autocomplete', event => {
        if (event.value === '') {
          autocomplete.setValidationState('invalid')
        }
      })
      input.focus()
      await userEvent.keyboard('Op')
      await userEvent.keyboard('{Escape}{Escape}')

      expect(input.value).toBe('')
      expect(element).toHaveClass('is-invalid')
    })

    it('should keep a given state when setValidationState rejects the state', () => {
      const { autocomplete, element, input } = mountInForm({ validationState: 'invalid' })

      expect(() => autocomplete.setValidationState(1)).toThrowError(TypeError)

      input.dispatchEvent(new Event('focusout'))

      expect(element).toHaveClass('is-invalid')
      expect(input.getAttribute('aria-invalid')).toBe('true')
    })

    it('should not report the free text a native reset clears, also when the page gives a state right after it', async () => {
      const { autocomplete, element, form, input } = mountInForm()
      const changes = []
      typeInto(input, 'foo')
      element.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))

      form.reset()
      autocomplete.setValidationState('invalid')
      await settle()

      expect(changes).toEqual([])
      expect(element).toHaveClass('is-invalid')

      typeInto(input, 'foo')

      expect(element).toHaveClass('is-invalid')
    })

    it('should settle its state before it reports a value that arrives with late options after a reset', async () => {
      const { autocomplete, element, form } = mountInForm({ options: [], required: true, value: '3' }, { attributes: 'data-coreui-validate' })
      const seen = []

      form.reset()
      await settle()
      form.checkValidity()

      expect(element).toHaveClass('is-invalid')

      element.addEventListener('change.coreui.autocomplete', () => seen.push(element.classList.contains('is-invalid')))
      autocomplete.setOptions([{ label: 'Option 3', value: '3' }])

      expect(seen).toEqual([false])
    })

    it.each([['before the reset', 'before'], ['in a reset listener', 'listener'], ['right after form.reset()', 'after']])('should put back the value it started with on a native reset and keep a state given %s', async (_, when) => {
      const { autocomplete, element, form, input } = mountInForm({ value: '1' })
      const giveState = () => autocomplete.setValidationState('invalid')

      autocomplete._onOptionSelected('2')

      if (when === 'before') {
        giveState()
      } else if (when === 'listener') {
        form.addEventListener('reset', giveState)
      }

      form.reset()

      if (when === 'after') {
        giveState()
      }

      await settle()

      expect(input.value).toBe('Option 1')
      expect(element).toHaveClass('is-invalid')
    })

    it('should keep a given state through a native reset', async () => {
      const { element, form } = mountInForm({ validationState: 'valid', value: '1' })

      form.reset()
      await settle()

      expect(element).toHaveClass('is-valid')
    })
  })

  describe('opening keys', () => {
    const fruits = (selected = null) => ['Apple', 'Banana', 'Cherry'].map(label => ({ label, value: label[0].toLowerCase(), selected: label === selected }))
    const mount = config => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), config)
      const input = fixtureEl.querySelector('[role="combobox"]')

      input.focus()

      return { autocomplete, input }
    }

    const press = (input, key, init = {}) => {
      const event = new KeyboardEvent('keydown', {
        key, bubbles: true, cancelable: true, ...init
      })
      input.dispatchEvent(event)
      return event
    }

    const activeText = input => document.getElementById(input.getAttribute('aria-activedescendant'))?.textContent

    it('should open on the first option with ArrowDown and on the last with ArrowUp', () => {
      for (const [key, init, label] of [['ArrowDown', {}, 'Apple'], ['ArrowUp', {}, 'Cherry'], ['ArrowDown', { altKey: true }, 'Apple'], ['ArrowUp', { altKey: true }, 'Cherry']]) {
        const { autocomplete, input } = mount({ options: fruits() })
        const event = press(input, key, init)

        expect(event.defaultPrevented).withContext(key).toBeTrue()
        expect(autocomplete._isShown()).withContext(key).toBeTrue()
        expect(activeText(input)).withContext(key).toContain(label)

        autocomplete.dispose()
      }
    })

    it('should open on the selected option with either arrow', () => {
      for (const key of ['ArrowDown', 'ArrowUp']) {
        const { autocomplete, input } = mount({ options: fruits('Banana') })
        const event = press(input, key)

        expect(event.defaultPrevented).withContext(key).toBeTrue()
        expect(activeText(input)).withContext(key).toContain('Banana')

        autocomplete.dispose()
      }
    })

    it('should leave arrows with Ctrl, Meta or Shift and composing arrows to the field', () => {
      for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { isComposing: true }, { keyCode: 229 }]) {
        const { autocomplete, input } = mount({ options: fruits() })
        const event = press(input, 'ArrowDown', init)

        expect(event.defaultPrevented).withContext(JSON.stringify(init)).toBeFalse()
        expect(autocomplete._isShown()).withContext(JSON.stringify(init)).toBeFalse()

        autocomplete.dispose()
      }
    })

    it('should not open on Home, End or other keys that do not change the text', () => {
      const { autocomplete, input } = mount({ options: fruits() })

      for (const key of ['Home', 'End', 'PageUp', 'Shift', 'Backspace', 'a', ' ']) {
        expect(press(input, key).defaultPrevented).withContext(key).toBeFalse()
        expect(autocomplete._isShown()).withContext(key).toBeFalse()
      }

      input.value = 'a'
      input.dispatchEvent(new Event('input', { bubbles: true }))

      expect(autocomplete._isShown()).toBeTrue()
      expect(input.hasAttribute('aria-activedescendant')).toBeFalse()
    })

    it('should let an arrow through when there is nothing to show', () => {
      const { autocomplete, input } = mount({ options: [] })
      const event = press(input, 'ArrowDown')

      expect(event.defaultPrevented).toBeFalse()
      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should open on F4 without a highlight', () => {
      for (const selected of [null, 'Banana']) {
        const { autocomplete, input } = mount({ options: fruits(selected) })
        const event = press(input, 'F4')

        expect(event.defaultPrevented).withContext(String(selected)).toBeTrue()
        expect(autocomplete._isShown()).withContext(String(selected)).toBeTrue()
        expect(input.hasAttribute('aria-activedescendant')).withContext(String(selected)).toBeFalse()

        autocomplete.dispose()
      }
    })

    it('should leave F4 with a modifier to the browser', () => {
      for (const init of [{ ctrlKey: true }, { altKey: true }, { shiftKey: true }, { metaKey: true }]) {
        const { autocomplete, input } = mount({ options: fruits() })
        const event = press(input, 'F4', init)

        expect(event.defaultPrevented).withContext(JSON.stringify(init)).toBeFalse()
        expect(autocomplete._isShown()).withContext(JSON.stringify(init)).toBeFalse()

        autocomplete.dispose()
      }
    })

    it('should move the focus to the field when the list button opens the panel', () => {
      const { autocomplete, input } = mount({ options: fruits(), pickerIcon: true })

      autocomplete._indicatorElement.focus()
      autocomplete._indicatorElement.click()

      expect(autocomplete._isShown()).toBeTrue()
      expect(document.activeElement).toBe(input)
    })

    it('should keep the focus in the field when the list button is pressed', () => {
      const { autocomplete } = mount({ options: fruits('Banana'), pickerIcon: true })
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })

      autocomplete._indicatorElement.dispatchEvent(event)

      expect(event.defaultPrevented).toBeTrue()
    })

    it('should keep the focus on the list button when the page refuses the open', () => {
      const { autocomplete } = mount({ options: fruits(), pickerIcon: true })

      autocomplete._element.addEventListener('show.coreui.autocomplete', event => event.preventDefault())
      autocomplete._indicatorElement.focus()
      autocomplete._indicatorElement.click()

      expect(autocomplete._isShown()).toBeFalse()
      expect(document.activeElement).toBe(autocomplete._indicatorElement)
    })

    it('should prevent the key when the page refuses the open', () => {
      const { autocomplete, input } = mount({ options: fruits() })

      fixtureEl.querySelector('.autocomplete').addEventListener('show.coreui.autocomplete', event => event.preventDefault())

      expect(press(input, 'ArrowDown').defaultPrevented).toBeTrue()
      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should let Alt+ArrowDown through when there is nothing to show', () => {
      const { autocomplete, input } = mount({ options: [] })
      const event = press(input, 'ArrowDown', { altKey: true })

      expect(event.defaultPrevented).toBeFalse()
      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should open with ArrowDown wherever the caret is', () => {
      for (const caret of [0, 3, 6]) {
        const { autocomplete, input } = mount({ options: fruits('Banana') })

        input.setSelectionRange(caret, caret)
        press(input, 'ArrowDown')

        expect(autocomplete._isShown()).withContext(String(caret)).toBeTrue()
        expect(activeText(input)).withContext(String(caret)).toContain('Banana')

        autocomplete.dispose()
      }
    })

    it('should open as without a value when the selected option is disabled or filtered out', () => {
      for (const [key, label] of [['ArrowDown', 'Apple'], ['ArrowUp', 'Cherry']]) {
        const { autocomplete, input } = mount({ options: fruits().map(option => ({ ...option, disabled: option.label === 'Banana' })) })

        autocomplete.setValue('b')
        press(input, key)

        expect(activeText(input)).withContext(`disabled ${key}`).toContain(label)

        autocomplete.dispose()
      }

      for (const [key, label] of [['ArrowDown', 'Apple'], ['ArrowUp', 'Apricot']]) {
        const { autocomplete, input } = mount({ options: [...fruits('Banana'), { label: 'Apricot', value: 'p' }] })

        autocomplete.search('ap')
        press(input, key)

        expect(activeText(input)).withContext(`filtered ${key}`).toContain(label)

        autocomplete.dispose()
      }
    })

    it('should open without a highlight when every option is disabled', () => {
      const { autocomplete, input } = mount({ options: fruits().map(option => ({ ...option, disabled: true })) })
      const event = press(input, 'ArrowDown')

      expect(event.defaultPrevented).toBeTrue()
      expect(autocomplete._isShown()).toBeTrue()
      expect(input.hasAttribute('aria-activedescendant')).toBeFalse()
    })

    it('should drop the wait when the user pastes into the field', async () => {
      const { autocomplete, input } = mount({ loading: true, options: [], searchNoResultsLabel: 'No results' })

      press(input, 'ArrowDown')
      input.value = 'che'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      autocomplete.setOptions(fruits('Banana'))
      autocomplete.setLoading(false)
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(input.hasAttribute('aria-activedescendant')).toBeFalse()
    })

    it('should show its loadingLabel in the loading row', () => {
      const { autocomplete, input } = mount({ loading: true, loadingLabel: 'Fetching fruit', options: fruits() })

      press(input, 'ArrowDown')

      expect(autocomplete._menu.querySelector('.list-box-loading').textContent).toContain('Fetching fruit')
    })

    for (const [key, selected, label] of [['ArrowDown', null, 'Apple'], ['ArrowUp', null, 'Cherry'], ['ArrowDown', 'Banana', 'Banana']]) {
      it(`should land on the option the key points at once the options arrive while loading (${key}, ${selected ?? 'no value'})`, async () => {
        const { autocomplete, input } = mount({ loading: true, options: [], searchNoResultsLabel: 'No results' })

        press(input, key)
        expect(autocomplete._isShown()).toBeTrue()
        expect(input.hasAttribute('aria-activedescendant')).toBeFalse()

        autocomplete.setOptions(fruits(selected))
        autocomplete.setLoading(false)
        await new Promise(resolve => {
          setTimeout(resolve)
        })

        expect(activeText(input)).toContain(label)
      })
    }
  })

  describe('picking the selected option again', () => {
    it('should close and fire no change on Enter and on a click', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        options: [{ label: 'Apple', value: 'a' }, { label: 'Banana', value: 'b', selected: true }]
      })
      const input = fixtureEl.querySelector('[role="combobox"]')
      const changes = []
      fixtureEl.querySelector('.autocomplete').addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      const press = key => input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

      input.focus()
      press('ArrowDown')
      expect(document.getElementById(input.getAttribute('aria-activedescendant')).textContent).toContain('Banana')
      press('Enter')

      expect(autocomplete._isShown()).toBeFalse()
      expect(input.value).toEqual('Banana')

      autocomplete.show();
      [...document.querySelectorAll('.list-box-option')].find(option => option.textContent.includes('Banana')).click()

      expect(autocomplete._isShown()).toBeFalse()
      expect(input.value).toEqual('Banana')
      expect(changes).toEqual([])
    })
  })

  describe('toggle', () => {
    it('should toggle autocomplete visibility', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      expect(autocomplete._isShown()).toBe(false)
      autocomplete.toggle()
      expect(autocomplete._isShown()).toBe(true)
      autocomplete.toggle()
      expect(autocomplete._isShown()).toBe(false)
    })

    it('should not toggle if disabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        disabled: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.toggle()
      expect(autocomplete._isShown()).toBe(false)
    })
  })

  describe('show', () => {
    // The panel keys its own display and entry transition on this class, so a
    // panel opened only through an ancestor's class is laid out and invisible.
    it('should mark the popup itself as shown', () => {
      fixtureEl.innerHTML = '<div></div>'
      const element = fixtureEl.querySelector('div')
      const instance = new Autocomplete(element, { options: [{ value: 1, label: 'One' }] })

      instance.show()

      expect(instance._menu.classList.contains('show')).toBe(true)

      instance.hide()

      expect(instance._menu.classList.contains('show')).toBe(false)
    })

    it('should show the autocomplete dropdown', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('shown.coreui.autocomplete', () => {
          expect(autocomplete._isShown()).toBe(true)
          expect(autocompleteEl.classList.contains('show')).toBe(true)
          expect(autocomplete._inputElement.getAttribute('aria-expanded')).toBe('true')
          resolve()
        })

        autocomplete.show()
      })
    })

    it('should trigger show event', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('show.coreui.autocomplete', () => {
          expect().nothing()
          resolve()
        })

        autocomplete.show()
      })
    })

    it('should take the first Escape for itself inside a dialog and leave the second to it', async () => {
      fixtureEl.innerHTML = '<dialog class="dialog dialog-instant" id="dialog"><div class="autocomplete"></div></dialog>'
      const dialogEl = fixtureEl.querySelector('#dialog')
      const dialog = new Dialog(dialogEl)
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const hidden = new Promise(resolve => {
        dialogEl.addEventListener('hidden.coreui.dialog', resolve)
      })

      await dialog.show()
      autocomplete._inputElement.focus()
      autocomplete.show()
      expect(autocomplete._isShown()).toBeTrue()

      await userEvent.keyboard('{Escape}')
      expect(autocomplete._isShown()).toBeFalse()
      expect(dialogEl.open).toBeTrue()

      await userEvent.keyboard('{Escape}')
      await hidden
      expect(dialogEl.open).toBeFalse()

      autocomplete.dispose()
      dialog.dispose()
    })

    it('should not show when the show event is prevented', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const shown = jasmine.createSpy('shown')
      autocompleteEl.addEventListener('show.coreui.autocomplete', event => event.preventDefault())
      autocompleteEl.addEventListener('shown.coreui.autocomplete', shown)

      autocomplete.show()

      expect(autocomplete._isShown()).toBeFalse()
      expect(shown).not.toHaveBeenCalled()
    })

    it('should not show if disabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        disabled: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      expect(autocomplete._isShown()).toBe(false)
    })

    it('should not show if already shown', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      const isShown = autocomplete._isShown()
      autocomplete.show()
      expect(autocomplete._isShown()).toBe(isShown)
    })

    it('should not show if no matching options and no searchNoResultsLabel', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._search = 'nonexistent'
      autocomplete.show()
      expect(autocomplete._isShown()).toBe(false)
    })

    it('should show if no matching options but searchNoResultsLabel is set', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        searchNoResultsLabel: 'No results',
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._search = 'nonexistent'
      autocomplete.show()
      expect(autocomplete._isShown()).toBe(true)
    })

    describe('no-results announcement', () => {
      const announced = () => [...document.querySelectorAll('[data-coreui-live-announcer] [aria-live="polite"] > *')].map(node => node.textContent)

      const mountEmpty = config => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
          options: [{ label: 'Angular', value: '1' }],
          searchNoResultsLabel: 'No results',
          ...config
        })
        const input = autocomplete._inputElement

        return {
          autocomplete,
          type(text) {
            input.value = text
            input.dispatchEvent(new Event('input', { bubbles: true }))
          }
        }
      }

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

        for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
          announcer.remove()
        }
      })

      afterEach(() => {
        vi.useRealTimers()
      })

      it('should announce the text of a list that opens with it, on every opening', () => {
        const { autocomplete, type } = mountEmpty()

        type('zzz')
        expect(autocomplete._menu.querySelector('.list-box-empty').hasAttribute('role')).toBeFalse()
        expect(announced()).toEqual([])

        vi.advanceTimersByTime(600)
        expect(announced()).toEqual(['No results'])

        autocomplete.hide()
        vi.advanceTimersByTime(1000)
        expect(announced()).toEqual([])

        autocomplete.show()
        vi.advanceTimersByTime(600)
        expect(announced()).toEqual(['No results\u00A0'])
      })

      it('should announce the text once when it comes up in an open list', () => {
        const { autocomplete, type } = mountEmpty()

        autocomplete.show()
        vi.advanceTimersByTime(600)
        expect(announced()).toEqual([])

        type('z')
        vi.advanceTimersByTime(600)
        const message = document.querySelector('[data-coreui-live-announcer] [aria-live="polite"] > *')
        type('zz')
        vi.advanceTimersByTime(600)
        expect(announced()).toEqual(['No results'])
        expect(message.isConnected).toBeTrue()
      })

      it('should stay quiet when the options come or the list closes before the text is read', () => {
        const { autocomplete, type } = mountEmpty({ options: [], search: 'external' })

        type('ang')
        vi.advanceTimersByTime(400)
        autocomplete.setOptions([{ label: 'Angular', value: '1' }])
        vi.advanceTimersByTime(1000)
        expect(announced()).toEqual([])

        autocomplete.setOptions([])
        vi.advanceTimersByTime(100)
        autocomplete.hide()
        vi.advanceTimersByTime(1000)
        expect(announced()).toEqual([])
      })

      it('should drop the text of a panel that is closing and announce it when the panel opens again', () => {
        const { autocomplete, type } = mountEmpty()

        type('zzz')
        autocomplete._menu.style.transition = 'opacity 1s'
        vi.advanceTimersByTime(400)
        autocomplete.hide()
        vi.advanceTimersByTime(600)
        expect(autocomplete._menu.isConnected).toBeTrue()
        expect(announced()).toEqual([])

        autocomplete.show()
        vi.advanceTimersByTime(600)
        expect(announced()).toEqual(['No results'])
      })

      it('should announce the loading text instead while the options load', () => {
        const { autocomplete, type } = mountEmpty({ options: [], search: 'external' })

        type('ang')
        autocomplete.setLoading(true)
        vi.advanceTimersByTime(1000)
        expect(announced()).toEqual(['Loading…'])

        autocomplete.setLoading(false)
        vi.advanceTimersByTime(600)
        expect(announced()).toEqual(['No results'])
      })

      it('should drop a waiting text on dispose', () => {
        const { autocomplete, type } = mountEmpty()

        type('zzz')
        autocomplete.dispose()
        vi.advanceTimersByTime(1000)
        expect(announced()).toEqual([])
      })
    })

    it('should render searchNoResultsLabel as text, not markup', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        searchNoResultsLabel: '<img src=x onerror="window.xss = true">',
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      autocomplete._search = 'nonexistent'
      autocomplete._filterOptionsList()

      const placeholder = autocomplete._menu.querySelector('.list-box-empty')
      expect(placeholder.querySelector('img')).toBeNull()
      expect(placeholder.textContent).toBe('<img src=x onerror="window.xss = true">')
    })

    it('should show the default text for searchNoResultsLabel true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        searchNoResultsLabel: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      autocomplete._search = 'nonexistent'
      autocomplete._filterOptionsList()

      expect(autocomplete._menu.querySelector('.list-box-empty').textContent).toBe('No results found')
    })

    it('should show with container mode', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><div id="container"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const containerEl = fixtureEl.querySelector('#container')
      const autocomplete = new Autocomplete(autocompleteEl, {
        container: containerEl,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      await autocomplete._updateFloatingPosition()
      expect(autocomplete._menu.classList.contains('show')).toBe(true)
      expect(autocomplete._menu.style.getPropertyValue('--cui-anchor-width')).not.toBe('')
    })
  })

  describe('hide', () => {
    it('should hide the autocomplete dropdown', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('shown.coreui.autocomplete', () => {
          autocomplete.hide()
        })

        autocompleteEl.addEventListener('hidden.coreui.autocomplete', () => {
          expect(autocomplete._isShown()).toBe(false)
          expect(autocompleteEl.classList.contains('show')).toBe(false)
          expect(autocomplete._inputElement.getAttribute('aria-expanded')).toBe('false')
          resolve()
        })

        autocomplete.show()
      })
    })

    it('should trigger hide event', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('shown.coreui.autocomplete', () => {
          autocomplete.hide()
        })

        autocompleteEl.addEventListener('hide.coreui.autocomplete', () => {
          expect().nothing()
          resolve()
        })

        autocomplete.show()
      })
    })

    it('should stay open when the hide event is prevented', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const hidden = jasmine.createSpy('hidden')
      autocompleteEl.addEventListener('hide.coreui.autocomplete', event => event.preventDefault())
      autocompleteEl.addEventListener('hidden.coreui.autocomplete', hidden)

      autocomplete.show()
      autocomplete.hide()

      expect(autocomplete._isShown()).toBeTrue()
      expect(hidden).not.toHaveBeenCalled()
    })

    it('should not fire hide events for a menu that is not shown', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const spy = jasmine.createSpy('hide')
      autocompleteEl.addEventListener('hide.coreui.autocomplete', spy)
      autocompleteEl.addEventListener('hidden.coreui.autocomplete', spy)

      autocomplete.hide()

      expect(spy).not.toHaveBeenCalled()
    })

    it('should clear input hint element when hiding', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      autocomplete._inputHintElement.value = 'hint text'
      autocomplete.hide()
      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should hide without positioning if it was never created', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._anchoredPosition = null
      autocomplete._element.classList.add('show')
      autocomplete.hide()
      expect(autocomplete._isShown()).toBe(false)
    })

    it('should remove show class from menu in container mode', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><div id="container"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const containerEl = fixtureEl.querySelector('#container')
      const autocomplete = new Autocomplete(autocompleteEl, {
        container: containerEl,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      expect(autocomplete._menu.classList.contains('show')).toBe(true)
      autocomplete.hide()
      expect(autocomplete._menu.classList.contains('show')).toBe(false)
    })
  })

  describe('clear', () => {
    it('should clear all selections and input', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })

      autocomplete._inputElement.value = 'some text'
      holdSelection(autocomplete, [...autocomplete._selectedOptions(), { label: 'Option 1', value: '1' }])

      autocomplete.clear()

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._search).toBe('')
    })

    it('should report a clear that empties the field once, and one on an empty field never', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })
      const values = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => values.push(event.value))
      autocomplete.clear()
      autocomplete.clear()

      expect(values).toEqual([null])
    })

    it('should report a clear that empties typed text once', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [{ label: 'Option 1', value: '1' }] })
      const values = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => values.push(event.value))
      autocomplete._inputElement.value = 'Opt'
      autocomplete._inputElement.dispatchEvent(new Event('input', { bubbles: true }))
      autocomplete.clear()
      autocomplete.clear()

      expect(values).toEqual([null])
    })

    it('should trigger changed event with null value', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }],
          value: '1'
        })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value).toBeNull()
          resolve()
        })

        autocomplete.clear()
      })
    })
  })

  describe('search', () => {
    it('should set search term and trigger input event', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('input.coreui.autocomplete', event => {
          expect(event.value).toBe('test')
          resolve()
        })

        autocomplete.search('test')
        expect(autocomplete._search).toBe('test')
      })
    })

    it('should convert search term to lowercase', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.search('TEST')
      expect(autocomplete._search).toBe('test')
    })

    it('should set empty search for empty input', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.search('')
      expect(autocomplete._search).toBe('')
    })

    it('should not filter options list when external search is configured', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        search: 'external',
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' }
        ]
      })

      autocomplete.show()
      const spy = spyOn(autocomplete, '_filterOptionsList')
      autocomplete.search('app')

      expect(spy).not.toHaveBeenCalled()
    })

    it('should filter options list when not external search', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' }
        ]
      })

      autocomplete.show()
      const spy = spyOn(autocomplete, '_filterOptionsList')
      autocomplete.search('app')

      expect(spy).toHaveBeenCalled()
    })
  })

  describe('setters', () => {
    const OPTIONS_AB = [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }]
    const mount = (config = {}) => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { options: OPTIONS_AB, ...config })
      const events = []
      for (const type of ['input', 'change', 'change.coreui.autocomplete']) {
        element.addEventListener(type, () => events.push(type))
      }

      return {
        autocomplete, element, events, form: fixtureEl.querySelector('form')
      }
    }

    it('should not fire change from setValue after a form reset that found no value', async () => {
      const { autocomplete, events, form } = mount()

      autocomplete._applySelection(OPTIONS_AB[0])
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })
      events.length = 0
      autocomplete.setValue('b')

      expect(autocomplete._selectedOptions()[0]?.value).toEqual('b')
      expect(events).toEqual([])
    })

    it('should take a value setValue gives before the options carry it once setOptions brings them, without an event', () => {
      const { autocomplete, events } = mount({ options: [{ label: 'A', value: 'a' }] })

      autocomplete.setValue('c')
      autocomplete.setOptions([{ label: 'A', value: 'a' }, { label: 'C', value: 'c' }])

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['c'])
      expect(events).toEqual([])
    })

    it.each([
      ['a pick', autocomplete => autocomplete._onOptionSelected('a'), ['a'], 'A'],
      ['typing', autocomplete => {
        autocomplete._inputElement.value = 'x'
        autocomplete._inputElement.dispatchEvent(new Event('input', { bubbles: true }))
      }, [], 'x'],
      ['clear()', autocomplete => autocomplete.clear(), [], ''],
      ['setValue(null)', autocomplete => autocomplete.setValue(null), [], '']
    ])('should end the wait of a setValue value on %s, so options that bring it later do not replace what the user did', (_, act, selected, text) => {
      const { autocomplete } = mount({ options: [{ label: 'A', value: 'a' }] })

      autocomplete.setValue('c')
      act(autocomplete)
      autocomplete.setOptions([{ label: 'A', value: 'a' }, { label: 'C', value: 'c' }])

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(selected)
      expect(autocomplete._inputElement.value).toBe(text)
    })

    it.each([
      ['the start value', async () => {}],
      ['the value a form reset waits for', async (autocomplete, form) => {
        autocomplete._onOptionSelected('a')
        form.reset()
        await new Promise(resolve => {
          setTimeout(resolve)
        })
      }]
    ])('should end the wait of %s on a pick, so options that bring it later do not replace it', async (_, prepare) => {
      const { autocomplete, form } = mount({ options: [{ label: 'A', value: 'a' }], value: 'c' })

      await prepare(autocomplete, form)

      expect(autocomplete._selectedOptions()).toEqual([])

      autocomplete._onOptionSelected('a')
      autocomplete.setOptions([{ label: 'A', value: 'a' }, { label: 'C', value: 'c' }])

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['a'])
    })

    it('should drop a selected disabled option on setValue, as a native select takes a value from a script', () => {
      const { autocomplete } = mount({ cleaner: true, options: [{ label: 'A', value: 'a', disabled: true }, { label: 'B', value: 'b' }], value: 'a' })

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['a'])
      expect(autocomplete._cleanerElement.style.display).toBe('')

      autocomplete.setValue(null)

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._cleanerElement.style.display).toBe('none')
    })

    it.each([
      ['clear()', autocomplete => autocomplete.clear(), 'none'],
      ['the cleaner', autocomplete => autocomplete._cleanerElement.click(), 'none'],
      ['typing', autocomplete => {
        autocomplete._inputElement.value = 'x'
        autocomplete._inputElement.dispatchEvent(new Event('input', { bubbles: true }))
      }, ''],
      ['Backspace', autocomplete => autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true })), '']
    ])('should drop a selected disabled option on %s and report it once', (_, act, cleanerDisplay) => {
      const { autocomplete, element } = mount({ cleaner: true, options: [{ label: 'A', value: 'a', disabled: true }, { label: 'B', value: 'b' }], value: 'a' })
      const reported = []

      element.addEventListener('change.coreui.autocomplete', event => reported.push(event.value))
      act(autocomplete)

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._cleanerElement.style.display).toBe(cleanerDisplay)
      expect(reported).toEqual([null])
    })

    it('should drop a selected disabled option on a form reset that goes back to no value', async () => {
      const { autocomplete, form } = mount({ cleaner: true, options: [{ label: 'A', value: 'a', disabled: true }, { label: 'B', value: 'b' }] })

      autocomplete.setValue('a')
      expect(autocomplete._cleanerElement.style.display).toBe('')
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._cleanerElement.style.display).toBe('none')
    })

    it('should keep the value through setOptions', () => {
      const { autocomplete } = mount({ value: 'a' })

      autocomplete.setOptions([{ label: 'A', value: 'a' }, { label: 'D', value: 'd' }])

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['a'])
    })

    it('should keep the list elements through disable(), enable() and setValue', () => {
      const { autocomplete } = mount()

      autocomplete.show()
      const options = [...autocomplete._optionsElement.querySelectorAll('.list-box-option')]
      autocomplete.disable()
      autocomplete.enable()
      autocomplete.setValue('b')

      const now = [...autocomplete._optionsElement.querySelectorAll('.list-box-option')]
      for (const [index, option] of now.entries()) {
        expect(option).toBe(options[index])
      }
    })

    it('should not focus the field it is about to disable', () => {
      const { autocomplete } = mount()

      autocomplete.show()
      document.activeElement.blur()
      const focusSpy = spyOn(autocomplete._inputElement, 'focus')
      autocomplete.disable()

      expect(autocomplete._isShown()).toBeFalse()
      expect(focusSpy).not.toHaveBeenCalled()
    })

    it('should close the panel on disable() and write the disabled state', () => {
      const { autocomplete, element } = mount({ pickerIcon: true })

      autocomplete.show()
      autocomplete.disable()

      expect(autocomplete._isShown()).toBeFalse()
      expect(element).toHaveClass('disabled')
      expect(autocomplete._inputElement.disabled).toBeTrue()
      expect(autocomplete._indicatorElement.disabled).toBeTrue()

      autocomplete.enable()

      expect(element).not.toHaveClass('disabled')
      expect(autocomplete._inputElement.disabled).toBeFalse()
      expect(autocomplete._indicatorElement.disabled).toBeFalse()
      autocomplete._togglerElement.click()

      expect(autocomplete._isShown()).toBeTrue()
    })

    it('should not take a gesture in an open list once disable() runs', () => {
      const { autocomplete, element, events } = mount()

      autocomplete.show()
      element.addEventListener('hide.coreui.autocomplete', event => event.preventDefault())
      autocomplete.disable()
      autocomplete._optionsElement.querySelector('[data-coreui-value="b"]').click()

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(events).toEqual([])
    })

    it('should reject a value or options of the wrong type with the option error', () => {
      const { autocomplete } = mount()

      expect(() => autocomplete.setValue(true)).toThrow('AUTOCOMPLETE: Option "value" provided type "boolean" but expected type "(number|string|null)".')
      expect(() => autocomplete.setOptions(1)).toThrow('AUTOCOMPLETE: Option "options" provided type "number" but expected type "(array|null)".')
    })

    it('should take options as a comma-separated string, as the option does', () => {
      const { autocomplete } = mount()

      autocomplete.setOptions('Angular, React')

      expect(autocomplete._options.map(option => option.value)).toEqual(['Angular', 'React'])
    })

    it('should restore the empty start value on a form reset after setValue, setOptions and setValue(null)', async () => {
      const { autocomplete, events, form } = mount()

      autocomplete.setValue('b')
      autocomplete.setOptions(OPTIONS_AB)
      autocomplete.setValue(null)
      events.length = 0
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._inputElement.value).toEqual('')
      expect(events.filter(type => type === 'change.coreui.autocomplete')).toEqual([])
    })

    it('should drop a state given with the invalid alias in setValidationState(null)', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { invalid: true, options: [{ label: 'A', value: 'a' }] })

      autocomplete.setValidationState(null)

      expect(element).not.toHaveClass('is-invalid')
    })

    it('should not fire change from setValue', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] })
      const changes = []
      element.addEventListener('change.coreui.autocomplete', event => changes.push(event))

      autocomplete.setValue('b')

      expect(autocomplete._inputElement.value).toBe('B')
      expect(changes).toEqual([])
    })

    it('should not expose setConfig', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'))

      expect(typeof autocomplete.setConfig).toEqual('undefined')
    })

    it('should keep the name and the hints, and hide the cleaner on disable()', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="autocomplete"></div></form>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, {
        cleaner: true,
        name: 'tech',
        options: [{ label: 'Option 1', value: '1' }],
        showHints: true,
        value: '1'
      })

      expect(autocomplete._config.name).toBe('tech')
      expect(autocomplete._config.showHints).toBe(true)
      expect([...new FormData(fixtureEl.querySelector('#form')).keys()]).toEqual(['tech'])

      autocomplete._inputElement.value = 'Op'
      autocomplete._inputElement.dispatchEvent(new Event('input', { bubbles: true }))

      expect(autocomplete._inputHintElement.value).toBe('Option 1')

      autocomplete.disable()

      expect(autocomplete._cleanerElement.style.display).toBe('none')
    })

    it('should not commit typed text or drop the given state when it disables a focused field', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Angular', value: 'a' }]
      })
      const input = autocomplete._inputElement
      const changes = []
      element.addEventListener('change.coreui.autocomplete', event => changes.push(event))

      input.focus()
      input.value = 'zz'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      autocomplete.setValidationState('invalid')
      autocomplete.disable()

      expect(changes).toEqual([])
      expect(element).toHaveClass('is-invalid')
    })

    it('should close and not select from a panel kept open over a disable', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { options: [{ label: 'Option 1', value: '1' }] })
      const keepOpen = event => event.preventDefault()
      const changes = []
      element.addEventListener('change.coreui.autocomplete', event => changes.push(event))

      autocomplete.show()
      element.addEventListener('hide.coreui.autocomplete', keepOpen)
      autocomplete.disable()

      expect(autocomplete._isShown()).toBeTrue()

      autocomplete._onOptionSelected('1')

      expect(changes).toEqual([])

      element.removeEventListener('hide.coreui.autocomplete', keepOpen)
      document.body.click()

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should follow disabled given later in both directions', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, {
        cleaner: true,
        disabled: true,
        options: [{ label: 'Option 1', value: '1' }],
        pickerIcon: true,
        showHints: true,
        value: '1'
      })
      const input = autocomplete._inputElement

      expect(input.disabled).toBeTrue()
      expect(autocomplete._cleanerElement.style.display).toBe('none')

      autocomplete.enable()

      expect(element).not.toHaveClass('disabled')
      expect(input.disabled).toBeFalse()
      expect(input.hasAttribute('tabindex')).toBeFalse()
      expect(autocomplete._indicatorElement.disabled).toBeFalse()
      expect(autocomplete._cleanerElement.style.display).toBe('')
      expect(autocomplete._inputHintElement).not.toBeNull()

      autocomplete.show()
      autocomplete.disable()

      expect(element).toHaveClass('disabled')
      expect(input.disabled).toBeTrue()
      expect(input.tabIndex).toBe(-1)
      expect(autocomplete._indicatorElement.disabled).toBeTrue()
      expect(autocomplete._cleanerElement.style.display).toBe('none')
      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should not send list box events when the page changes the value', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        options: [{ label: 'Option 1', value: '1' }, { label: 'Option 2', value: '2' }],
        value: '1'
      })
      const events = []
      const listener = event => events.push(event.type)

      autocomplete.show()

      for (const name of ['select', 'selected', 'deselect', 'deselected', 'change']) {
        document.addEventListener(`${name}.coreui.list-box`, listener)
      }

      autocomplete.setValue('2')
      autocomplete.setValue(null)

      for (const name of ['select', 'selected', 'deselect', 'deselected', 'change']) {
        document.removeEventListener(`${name}.coreui.list-box`, listener)
      }

      expect(events).toEqual([])
    })

    it('should apply invalid and valid given to setValidationState', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.setValidationState('invalid')

      expect(autocompleteEl.classList.contains('is-invalid')).toBeTrue()
      expect(autocomplete._inputElement.getAttribute('aria-invalid')).toBe('true')

      autocomplete.setValidationState('valid')

      expect(autocompleteEl.classList.contains('is-invalid')).toBeFalse()
      expect(autocompleteEl.classList.contains('is-valid')).toBeTrue()
      expect(autocomplete._inputElement.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should update configuration and options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      const newOptions = [
        { label: 'New Option 1', value: 'new1' },
        { label: 'New Option 2', value: 'new2' }
      ]

      autocomplete.setOptions(newOptions)

      expect(autocomplete._options).toEqual(newOptions)
    })

    it('should deselect all when value is updated', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })

      holdSelection(autocomplete, [...autocomplete._selectedOptions(), { label: 'Option 1', value: '1' }])

      autocomplete.setValue('2')

      expect(autocomplete._selectedOptions()).toEqual([])
    })

    it('should keep the pick across an options refresh, even when the new options lack it', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        search: 'external',
        options: [{ label: 'Zoe', value: 'z' }]
      })

      autocomplete._onOptionSelected('z')
      autocomplete.setOptions([{ label: 'Anna', value: 'a' }])

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['z'])
      expect(autocomplete._inputElement.value).toBe('Zoe')
      expect(autocomplete._cleanerElement.style.display).not.toBe('none')
    })

    it('should not bring the initial value back after the user clears or types over it', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const options = [{ label: 'Option 1', value: '1' }, { label: 'Option 2', value: '2' }]
      const autocomplete = new Autocomplete(autocompleteEl, { options, value: '1' })

      autocomplete._inputElement.value = 'Opt'
      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))
      autocomplete.setOptions(options)

      expect(autocomplete._inputElement.value).toBe('Opt')
      expect(autocomplete._selectedOptions()).toEqual([])

      autocomplete.clear()
      autocomplete.setOptions(options)

      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._selectedOptions()).toEqual([])
    })

    it('should select a value given to setValue over a selected flag, and clear the field for null', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'A', value: 'a', selected: true }, { label: 'B', value: 'b' }]
      })

      autocomplete.setValue('b')

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['b'])
      expect(autocomplete._inputElement.value).toBe('B')

      autocomplete.setValue(null)

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._inputElement.value).toBe('')
    })

    it('should apply a value once the refreshed options have it, and a newly flagged option once', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { search: 'external', options: [], value: 'j' })

      autocomplete.setOptions([{ label: 'John', value: 'j' }])

      expect(autocomplete._inputElement.value).toBe('John')

      const otherEl = document.createElement('div')
      fixtureEl.append(otherEl)
      const other = new Autocomplete(otherEl, {
        options: [{ label: 'A', value: 'a' }]
      })

      other.setOptions([{ label: 'A', value: 'a' }, { label: 'B', value: 'b', selected: true }])

      expect(other._inputElement.value).toBe('B')

      other.clear()
      other.setOptions([{ label: 'A', value: 'a' }, { label: 'B', value: 'b', selected: true }])

      expect(other._inputElement.value).toBe('')
    })

    it('should recreate DOM options after update', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.setOptions([
        { label: 'A', value: 'a' },
        { label: 'B', value: 'b' },
        { label: 'C', value: 'c' }
      ])

      const optionElements = autocomplete._optionsElement.querySelectorAll('.list-box-option')
      expect(optionElements.length).toBe(3)
      expect(optionElements[0].textContent).toBe('A')
      expect(optionElements[1].textContent).toBe('B')
      expect(optionElements[2].textContent).toBe('C')
    })
  })

  describe('setValue and the typed text', () => {
    it('should drop a selection on setValue(null) without an event, and leaving the field keeps it empty', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Kraków', value: 'krk' }, { label: 'Warsaw', value: 'waw' }],
        value: 'krk'
      })
      const events = []
      for (const name of ['change', 'input']) {
        autocompleteEl.addEventListener(`${name}.coreui.autocomplete`, () => events.push(name))
      }

      autocomplete.setValue(null)
      autocomplete._inputElement.focus()
      autocomplete._inputElement.blur()

      const option = autocomplete._optionsElement.querySelector('[data-coreui-value="krk"]')

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._inputElement.value).toBe('')
      expect(option.classList.contains('selected')).toBe(false)
      expect(option.getAttribute('aria-selected')).toBe('false')
      expect(events).toEqual([])
    })

    it('should leave an external search to the page, so a form reset still asks for the start options', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        clearSearchOnSelect: false,
        options: [{ label: 'React.js', value: 'react' }],
        search: 'external',
        value: 'react'
      })
      const input = autocomplete._inputElement
      const searches = []
      autocompleteEl.addEventListener('input.coreui.autocomplete', event => searches.push(event.value))

      input.value = 'vu'
      input.dispatchEvent(new Event('input'))
      autocomplete.setOptions([{ label: 'Vue.js', value: 'vue' }])
      autocomplete.setValue('vue')
      autocomplete.setValue(null)

      expect(searches).toEqual(['vu'])

      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(searches).toEqual(['vu', ''])
    })

    it('should drop the search of the typed text so later options can open', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Apple']
      })
      const input = autocomplete._inputElement

      input.focus()
      input.value = 'Ap'
      input.dispatchEvent(new Event('input'))
      autocomplete.setValue(null)
      autocomplete.setOptions(['Banana'])
      autocomplete.show()

      const visibleOptions = Array.from(autocomplete._optionsElement.querySelectorAll('.list-box-option'))
        .filter(option => !option.hasAttribute('hidden'))

      expect(input.value).toBe('')
      expect(visibleOptions.map(option => option.textContent)).toEqual(['Banana'])
    })

    it('should drop the hint so Tab in the emptied field picks nothing', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Apple', value: 'apple' }, { label: 'Banana', value: 'banana' }],
        showHints: true
      })
      const input = autocomplete._inputElement
      const changes = []
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))

      input.focus()
      input.value = 'Ba'
      input.dispatchEvent(new Event('input'))
      autocomplete.setValue(null)

      expect(autocomplete._inputHintElement.value).toBe('')

      const tab = createEvent('keydown')
      tab.key = 'Tab'
      input.dispatchEvent(tab)

      expect(input.value).toBe('')
      expect(changes).toEqual([])
    })

    it('should not open the emptied field for options that arrive later', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Apple']
      })
      const input = autocomplete._inputElement

      input.focus()
      input.value = 'zzz'
      input.dispatchEvent(new Event('input'))
      autocomplete.setValue(null)
      autocomplete.setOptions(['Banana'])

      expect(autocomplete._isShown()).toBeFalse()
    })
  })

  describe('_isExternalSearch', () => {
    it('should open on external results that do not contain the typed text', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Alpha', value: 'a' }],
        search: 'external'
      })

      autocomplete.search('xyz')
      autocomplete.show()

      expect(autocomplete._isShown()).toBe(true)
    })

    it('should return true for search external', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        search: 'external',
        options: []
      })

      expect(autocomplete._isExternalSearch()).toBe(true)
    })

    it('should return false when search is null', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        search: null,
        options: []
      })

      expect(autocomplete._isExternalSearch()).toBe(false)
    })
  })

  describe('keyboard navigation', () => {
    it('should walk the options with the arrow keys while the focus stays in the input', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [
            { label: 'Option 1', value: '1' },
            { label: 'Option 2', value: '2' },
            { label: 'Option 3', value: '3' }
          ]
        })

        autocompleteEl.addEventListener('shown.coreui.autocomplete', () => {
          const options = autocomplete._optionsElement.querySelectorAll('.list-box-option')
          autocomplete._inputElement.focus()

          const downEvent = createEvent('keydown', { bubbles: true })
          downEvent.key = 'ArrowDown'
          autocomplete._inputElement.dispatchEvent(downEvent)

          expect(document.activeElement).toBe(autocomplete._inputElement)
          expect(autocomplete._inputElement.getAttribute('aria-activedescendant')).toBe(options[0].id)
          expect(options[0].classList.contains('active')).toBe(true)

          const secondDownEvent = createEvent('keydown', { bubbles: true })
          secondDownEvent.key = 'ArrowDown'
          autocomplete._inputElement.dispatchEvent(secondDownEvent)

          expect(autocomplete._inputElement.getAttribute('aria-activedescendant')).toBe(options[1].id)

          const upEvent = createEvent('keydown', { bubbles: true })
          upEvent.key = 'ArrowUp'
          autocomplete._inputElement.dispatchEvent(upEvent)

          expect(autocomplete._inputElement.getAttribute('aria-activedescendant')).toBe(options[0].id)
          resolve()
        })

        autocomplete.show()
      })
    })

    it('should let Enter through to the form while the panel is closed', () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })

      autocomplete._inputElement.dispatchEvent(event)

      expect(event.defaultPrevented).toBeFalse()
      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should submit its form on Enter, with hints on and no submit button', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        name: 'framework',
        showHints: true,
        options: [{ label: 'Vue.js', value: 'vue' }]
      })
      let submitted = 0

      form.addEventListener('submit', event => {
        event.preventDefault()
        submitted++
      })
      autocomplete._inputElement.focus()
      await userEvent.keyboard('Vu')
      autocomplete.hide()
      await userEvent.keyboard('{Enter}')

      expect(autocomplete._inputHintElement.form).toBeNull()
      expect(submitted).toBe(1)
    })

    it('should keep text outside the options and not submit the form on Enter', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        name: 'framework',
        options: [{ label: 'Angular', value: 'ng', disabled: true }, { label: 'Vue.js', value: 'vue' }]
      })
      let submitted = 0
      const changes = []

      form.addEventListener('submit', event => {
        event.preventDefault()
        submitted++
      })
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.focus()
      await userEvent.keyboard('xyz')
      autocomplete.hide()
      await userEvent.keyboard('{Enter}')
      await userEvent.clear(autocomplete._inputElement)
      await userEvent.keyboard('Angular')
      autocomplete.hide()
      await userEvent.keyboard('{Enter}')

      expect(autocomplete._inputElement.value).toBe('Angular')
      expect(submitted).toBe(0)
      expect(changes).toEqual([])
    })

    it('should leave Enter that confirms a composition to the input method', () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const changes = []
      const event = new KeyboardEvent('keydown', {
        key: 'Enter', isComposing: true, bubbles: true, cancelable: true
      })

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.value = 'とう'
      autocomplete._inputElement.dispatchEvent(event)

      expect(event.defaultPrevented).toBeFalse()
      expect(autocomplete._inputElement.value).toBe('とう')
      expect(changes).toEqual([])
    })

    it('should not report the current selection again on Enter', () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))

      expect(changes).toEqual([])
    })

    it('should close dropdown on Escape key', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('shown.coreui.autocomplete', () => {
          const keydownEvent = createEvent('keydown')
          keydownEvent.key = 'Escape'
          autocompleteEl.dispatchEvent(keydownEvent)
        })

        autocompleteEl.addEventListener('hidden.coreui.autocomplete', () => {
          expect(autocomplete._isShown()).toBe(false)
          resolve()
        })

        autocomplete.show()
      })
    })

    it('should stay open on an Escape that ends an input composition or repeats', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()

      for (const init of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }]) {
        autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Escape', bubbles: true, cancelable: true, ...init
        }))
      }

      expect(autocomplete._isShown()).toBe(true)
    })

    it('should not clear the field on an Escape the page already handled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'Opt'
      const handled = new KeyboardEvent('keydown', {
        key: 'Escape', bubbles: true, cancelable: true
      })
      handled.preventDefault()
      autocomplete._inputElement.dispatchEvent(handled)

      expect(autocomplete._inputElement.value).toBe('Opt')
    })

    it('should not clear the field on an Escape that ends an input composition or repeats', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      for (const init of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }]) {
        autocomplete._inputElement.value = 'テスト'
        autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Escape', bubbles: true, cancelable: true, ...init
        }))

        expect(autocomplete._inputElement.value).toBe('テスト')
      }
    })

    it('should close the list on the first Escape and clear text no option names on the next one when allowOnlyDefinedOptions and no selection', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><button id="next" type="button"></button>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }, { label: 'Option 2', value: '2' }]
      })
      const searches = []
      autocompleteEl.addEventListener('input.coreui.autocomplete', event => searches.push(event.value))

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Opt')

      expect(autocomplete._isShown()).toBe(true)

      await userEvent.keyboard('{Escape}')

      expect(autocomplete._isShown()).toBe(false)
      expect(autocomplete._inputElement.value).toBe('Opt')

      const reached = []
      const onDocument = event => reached.push(event.key)
      document.addEventListener('keydown', onDocument)
      const second = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' })
      autocomplete._inputElement.dispatchEvent(second)
      document.removeEventListener('keydown', onDocument)

      expect(second.defaultPrevented).toBe(true)
      expect(reached).toEqual([])
      expect(autocomplete._inputElement.value).toBe('')
      expect(searches.at(-1)).toBe('')
    })

    it('should leave Escape on a closed list alone when the text is empty, names an option or is held', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }]
      })
      const input = autocomplete._inputElement
      const escape = (init = {}) => {
        const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape', ...init })
        input.dispatchEvent(event)
        return event
      }

      input.focus()

      expect(escape().defaultPrevented).toBe(false)
      expect(input.value).toBe('')

      input.value = '  '

      expect(escape().defaultPrevented).toBe(false)
      expect(input.value).toBe('  ')

      input.value = ''

      await userEvent.keyboard('option 1{Escape}')

      expect(autocomplete._isShown()).toBe(false)
      expect(escape().defaultPrevented).toBe(false)
      expect(input.value).toBe('option 1')

      await userEvent.keyboard('x')

      expect(autocomplete._isShown()).toBe(false)
      expect(escape({ repeat: true }).defaultPrevented).toBe(false)
      expect(escape({ isComposing: true }).defaultPrevented).toBe(false)
      expect(input.value).toBe('option 1x')
    })

    it('should not clear input on Escape when allowOnlyDefinedOptions and has selection', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'Option 1x'
      holdSelection(autocomplete, [{ label: 'Option 1', value: '1' }])

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Escape'
      autocompleteEl.dispatchEvent(keydownEvent)

      expect(autocomplete._inputElement.value).toBe('Option 1x')
    })

    it('should handle Tab key for hint completion', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Opt')

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Tab'

      const spy = spyOn(keydownEvent, 'preventDefault')
      const spyStop = spyOn(keydownEvent, 'stopPropagation')

      autocomplete._inputElement.dispatchEvent(keydownEvent)

      expect(spy).toHaveBeenCalled()
      expect(spyStop).toHaveBeenCalled()
      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['1'])
    })

    it('should not prevent Tab default when no hint value', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'xyz'
      autocomplete._inputHintElement.value = ''

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Tab'

      const spy = spyOn(keydownEvent, 'preventDefault')
      autocomplete._inputElement.dispatchEvent(keydownEvent)

      expect(spy).not.toHaveBeenCalled()
    })

    it('should not show on Tab key on input when not shown', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      expect(autocomplete._isShown()).toBe(false)

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Tab'
      autocomplete._inputElement.dispatchEvent(keydownEvent)

      expect(autocomplete._isShown()).toBe(false)
    })

    it('should navigate down with ArrowDown on input when cursor at end', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' }
        ]
      })

      autocomplete.show()
      autocomplete._inputElement.value = 'Opt'
      autocomplete._inputElement.selectionStart = 3

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'ArrowDown'
      autocomplete._inputElement.dispatchEvent(keydownEvent)

      // Should call _selectMenuItem
      expect(autocomplete._isShown()).toBe(true)
    })

    it('should select option on Enter key in input when value matches', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          resolve()
        })

        autocomplete.show()
        autocomplete._inputElement.value = 'Option 1'

        const keydownEvent = createEvent('keydown')
        keydownEvent.key = 'Enter'
        autocomplete._inputElement.dispatchEvent(keydownEvent)
      })
    })

    it('should do nothing on Enter key in input when value is empty', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      autocomplete._inputElement.value = ''

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Enter'
      autocomplete._inputElement.dispatchEvent(keydownEvent)

      expect(autocomplete._selectedOptions().length).toBe(0)
    })

    it('should not report free text on Enter when allowOnlyDefinedOptions is false', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: false,
        options: [{ label: 'Option 1', value: '1' }]
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete.show()
      autocomplete._inputElement.value = 'custom value'

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Enter'
      autocomplete._inputElement.dispatchEvent(keydownEvent)

      expect(changes).toEqual([])
      expect(autocomplete._inputElement.value).toBe('custom value')
    })

    it('should not trigger change event on Enter with non-matching value when allowOnlyDefinedOptions is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      let changed = false
      autocompleteEl.addEventListener('change.coreui.autocomplete', () => {
        changed = true
      })

      autocomplete.show()
      autocomplete._inputElement.value = 'custom value'

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Enter'
      autocomplete._inputElement.dispatchEvent(keydownEvent)

      expect(changed).toBe(false)
    })

    it('should hide and clear search on Enter with non-matching value when allowOnlyDefinedOptions is false and clearSearchOnSelect is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: false,
        clearSearchOnSelect: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      autocomplete._inputElement.value = 'custom'

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Enter'
      autocomplete._inputElement.dispatchEvent(keydownEvent)

      expect(autocomplete._isShown()).toBe(false)
      expect(autocomplete._search).toBe('')
    })

    it('should navigate ArrowDown on toggler when shown', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' }
        ]
      })

      autocomplete.show()

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'ArrowDown'
      autocomplete._togglerElement.dispatchEvent(keydownEvent)

      // Just verify it doesn't throw
      expect(autocomplete._isShown()).toBe(true)
    })

    it('should navigate ArrowUp and ArrowDown in options list', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' },
          { label: 'Option 3', value: '3' }
        ]
      })

      autocomplete.show()

      const keydownDown = createEvent('keydown')
      keydownDown.key = 'ArrowDown'
      autocomplete._optionsElement.dispatchEvent(keydownDown)

      // Verify no errors and autocomplete still shown
      expect(autocomplete._isShown()).toBe(true)

      const keydownUp = createEvent('keydown')
      keydownUp.key = 'ArrowUp'
      autocomplete._optionsElement.dispatchEvent(keydownUp)

      expect(autocomplete._isShown()).toBe(true)
    })

    it('should select option on Enter in options list', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [
            { label: 'Option 1', value: '1' },
            { label: 'Option 2', value: '2' }
          ]
        })

        autocomplete.show()

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          resolve()
        })

        autocomplete._listBox.setActive('1')
        autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      })
    })

    it('should move a letter typed on the picker button into the field', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }],
        pickerIcon: true
      })

      autocomplete._indicatorElement.focus()
      await userEvent.keyboard('o')

      expect(document.activeElement).toBe(autocomplete._inputElement)
      expect(autocomplete._inputElement.value).toBe('o')
    })

    it('should move a letter typed on the clear button into the field', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })

      autocomplete._cleanerElement.focus()
      await userEvent.keyboard('o')

      expect(document.activeElement).toBe(autocomplete._inputElement)
    })

    it('should leave a key the page prevented on the picker button where it is', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }],
        pickerIcon: true
      })

      autocomplete._indicatorElement.addEventListener('keydown', event => event.preventDefault())
      autocomplete._indicatorElement.focus()
      autocomplete._indicatorElement.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }))

      expect(document.activeElement).toBe(autocomplete._indicatorElement)
    })

    it('should leave the space bar to the picker button', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }],
        pickerIcon: true
      })

      autocomplete._indicatorElement.focus()
      await userEvent.keyboard(' ')

      expect(document.activeElement).toBe(autocomplete._inputElement)
      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._isShown()).toBe(true)
    })

    it('should keep letters typed on the picker button there when globalSearch is false', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        globalSearch: false,
        options: [{ label: 'Option 1', value: '1' }],
        pickerIcon: true
      })

      autocomplete._indicatorElement.focus()
      await userEvent.keyboard('o')

      expect(document.activeElement).toBe(autocomplete._indicatorElement)
      expect(autocomplete._inputElement.value).toBe('')
    })

    it('should leave a letter typed in a text field of the page inside the panel there', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      const pageField = document.createElement('input')
      autocomplete._menu.append(pageField)
      pageField.focus()
      pageField.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true }))

      expect(document.activeElement).toBe(pageField)
    })

    it('should move a letter pressed in the panel into the field', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      autocomplete._menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true }))

      expect(document.activeElement).toBe(autocomplete._inputElement)
    })
  })

  describe('option selection', () => {
    it('should select option on click', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          expect(event.value.value).toBe('1')
          resolve()
        })

        const option = { label: 'Option 1', value: '1' }
        autocomplete._selectOption(option)
      })
    })

    it('should select option on Enter key', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          expect(event.value.value).toBe('1')
          resolve()
        })

        const option = { label: 'Option 1', value: '1' }
        autocomplete._selectOption(option)
      })
    })

    it('should update input value when option is selected', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      const option = { label: 'Option 1', value: '1' }
      autocomplete._selectOption(option)

      expect(autocomplete._inputElement.value).toBe('Option 1')
      expect(autocomplete._selectedOptions()).toContain(option)
    })

    it('should hide dropdown after selection', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      const option = { label: 'Option 1', value: '1' }
      autocomplete._selectOption(option)

      expect(autocomplete._isShown()).toBe(false)
    })

    it('should clear search after selection when clearSearchOnSelect is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        clearSearchOnSelect: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._search = 'test'
      const option = { label: 'Option 1', value: '1' }
      autocomplete._selectOption(option)

      expect(autocomplete._search).toBe('')
    })

    it('should not duplicate selection if already selected', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      const option = { label: 'Option 1', value: '1' }
      autocomplete._selectOption(option)
      autocomplete._selectOption(option)

      expect(autocomplete._selectedOptions().length).toBe(1)
    })

    it('should clear hint when selecting with showHints enabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputHintElement.value = 'Option 1'
      const option = { label: 'Option 1', value: '1' }
      autocomplete._selectOption(option)

      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should mark selected option with selected class in DOM', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' }
        ]
      })

      const option = { label: 'Option 1', value: '1' }
      autocomplete._selectOption(option)

      const optionEl = autocomplete._optionsElement.querySelector('[data-coreui-value="1"]')
      expect(optionEl.classList.contains('selected')).toBe(true)
      expect(optionEl.getAttribute('aria-selected')).toBe('true')
    })

    it('should deselect previous option before selecting new one', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1' },
          { label: 'Option 2', value: '2' }
        ]
      })

      autocomplete._selectOption({ label: 'Option 1', value: '1' })
      autocomplete._selectOption({ label: 'Option 2', value: '2' })

      expect(autocomplete._selectedOptions().length).toBe(1)
      expect(autocomplete._selectedOptions()[0].value).toBe('2')
    })
  })

  describe('option clicks', () => {
    it('should select option when clicking on option element', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          resolve()
        })

        const optionEl = autocomplete._optionsElement.querySelector('.list-box-option')
        const clickEvent = new Event('click', { bubbles: true })
        optionEl.dispatchEvent(clickEvent)
      })
    })

    it('should do nothing when clicking outside an option', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()

      const labelEl = document.createElement('div')
      labelEl.classList.add('label')
      autocomplete._optionsElement.append(labelEl)

      labelEl.dispatchEvent(new Event('click', { bubbles: true }))
      expect(autocomplete._selectedOptions().length).toBe(0)
    })

    it('should find closest option element when clicking on child', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          resolve()
        })

        const optionEl = autocomplete._optionsElement.querySelector('.list-box-option')
        const childEl = document.createElement('span')
        childEl.textContent = 'inner text'
        optionEl.append(childEl)

        childEl.dispatchEvent(new Event('click', { bubbles: true }))
      })
    })

    it('should do nothing when clicking the options container itself', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()

      autocomplete._optionsElement.dispatchEvent(new Event('click', { bubbles: true }))
      expect(autocomplete._selectedOptions().length).toBe(0)
    })
  })

  describe('filtering', () => {
    it('should filter options based on search term', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' },
          { label: 'Cherry', value: 'cherry' }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'app'
      autocomplete._filterOptionsList()

      const visibleOptions = Array.from(autocomplete._optionsElement.querySelectorAll('.list-box-option'))
        .filter(option => !option.hasAttribute('hidden'))

      expect(visibleOptions).toHaveSize(1)
      expect(visibleOptions[0].textContent).toBe('Apple')
    })

    it('should show "no results" message when no options match', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        searchNoResultsLabel: 'No results found',
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'xyz'
      autocomplete._filterOptionsList()

      const emptyMessage = autocomplete._menu.querySelector('.list-box-empty')
      expect(emptyMessage).toBeTruthy()
      expect(emptyMessage.innerHTML).toBe('No results found')
    })

    it('should hide dropdown when no options match and no searchNoResultsLabel', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'xyz'
      autocomplete._filterOptionsList()

      expect(autocomplete._isShown()).toBe(false)
    })

    it('should remove empty message when options become visible again', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        searchNoResultsLabel: 'No results found',
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' }
        ]
      })

      autocomplete.show()

      autocomplete._search = 'xyz'
      autocomplete._filterOptionsList()
      expect(autocomplete._menu.querySelector('.list-box-empty').textContent).not.toEqual('')

      autocomplete._search = 'app'
      autocomplete._filterOptionsList()
      expect(autocomplete._menu.querySelector('.list-box-empty').textContent).toEqual('')
    })

    it('should not duplicate no results message when filtering multiple times', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        searchNoResultsLabel: 'No results found',
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'xyz'
      autocomplete._filterOptionsList()
      autocomplete._filterOptionsList()

      const emptyMessages = autocomplete._menu.querySelectorAll('.list-box-empty')
      expect(emptyMessages.length).toBe(1)
    })

    it('should highlight options on search when highlightOptionsOnSearch is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        highlightOptionsOnSearch: true,
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'app'
      autocomplete._filterOptionsList()

      const visibleOption = Array.from(autocomplete._optionsElement.querySelectorAll('.list-box-option'))
        .find(option => !option.hasAttribute('hidden'))

      expect(visibleOption.innerHTML).toBe('<span><strong>App</strong>le</span>')
    })

    it('should not highlight when optionsTemplate is set', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        highlightOptionsOnSearch: true,
        optionsTemplate: option => `<span>${option.label}</span>`,
        options: [
          { label: 'Apple', value: 'apple' },
          { label: 'Banana', value: 'banana' }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'app'
      autocomplete._filterOptionsList()

      const visibleOption = Array.from(autocomplete._optionsElement.querySelectorAll('.list-box-option'))
        .find(option => !option.hasAttribute('hidden'))

      // Should not highlight since optionsTemplate is set
      expect(visibleOption.innerHTML).not.toContain('<strong>App</strong>')
    })

    it('should hide optgroup when all its children are hidden', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          {
            label: 'Fruits',
            options: [
              { label: 'Apple', value: 'apple' },
              { label: 'Banana', value: 'banana' }
            ]
          },
          {
            label: 'Vegetables',
            options: [
              { label: 'Carrot', value: 'carrot' }
            ]
          }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'carr'
      autocomplete._filterOptionsList()

      const optgroups = autocomplete._menu.querySelectorAll('.list-box-section')
      // Fruits group should be hidden, Vegetables should be visible
      expect(optgroups[0].hasAttribute('hidden')).toBe(true)
      expect(optgroups[1].hasAttribute('hidden')).toBe(false)
    })

    it('should show optgroup when at least one child is visible', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          {
            label: 'Fruits',
            options: [
              { label: 'Apple', value: 'apple' },
              { label: 'Banana', value: 'banana' }
            ]
          }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'app'
      autocomplete._filterOptionsList()

      const optgroup = autocomplete._menu.querySelector('.list-box-section')
      expect(optgroup.hasAttribute('hidden')).toBe(false)
    })
  })

  describe('picker toggle', () => {
    it('should name the toggle after what it opens', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      // eslint-disable-next-line no-new
      new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }],
        pickerIcon: true
      })

      expect(autocompleteEl.querySelector('.form-control-action').getAttribute('aria-label')).toEqual('Toggle options list')
    })

    it('should keep the toggle and the cleaner out of the Tab order, so the field is the only stop', async () => {
      fixtureEl.innerHTML = '<button id="before">Before</button><div class="autocomplete"></div><button id="after">After</button>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }],
        pickerIcon: true,
        value: '1'
      })

      fixtureEl.querySelector('#before').focus()
      await userEvent.keyboard('{Tab}')

      expect(document.activeElement).toBe(autocomplete._inputElement)

      await userEvent.keyboard('{Tab}')

      expect(document.activeElement).toBe(fixtureEl.querySelector('#after'))
    })
  })

  describe('cleaner functionality', () => {
    it('should clear selection when cleaner button is clicked', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'test'
      holdSelection(autocomplete, [...autocomplete._selectedOptions(), { label: 'Option 1', value: '1' }])

      autocomplete._cleanerElement.click()

      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._selectedOptions()).toEqual([])
    })

    it('should show cleaner button when there are selections', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      holdSelection(autocomplete, [...autocomplete._selectedOptions(), { label: 'Option 1', value: '1' }])
      autocomplete._updateCleaner()

      expect(autocomplete._cleanerElement.style.display).not.toBe('none')
    })

    it('should hide cleaner button when there are no selections', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      holdSelection(autocomplete, [])
      autocomplete._updateCleaner()

      expect(autocomplete._cleanerElement.style.display).toBe('none')
    })

    it('should not clear when disabled and cleaner is clicked', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      // Manually make it disabled after creation to test the event handler guard
      autocomplete._disabled = true
      autocomplete._inputElement.value = 'test'
      holdSelection(autocomplete, [...autocomplete._selectedOptions(), { label: 'Option 1', value: '1' }])

      const clickEvent = new Event('click', { bubbles: true })
      autocomplete._cleanerElement.dispatchEvent(clickEvent)

      expect(autocomplete._inputElement.value).toBe('test')
    })

    it('should clear on Enter key press on cleaner button', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'test'
      holdSelection(autocomplete, [...autocomplete._selectedOptions(), { label: 'Option 1', value: '1' }])

      autocomplete._updateCleaner()
      autocomplete._cleanerElement.focus()
      await userEvent.keyboard('{Enter}')

      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._selectedOptions()).toEqual([])
    })

    it('should not clear on Enter key press on cleaner button when disabled', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._disabled = true
      autocomplete._inputElement.value = 'test'
      holdSelection(autocomplete, [...autocomplete._selectedOptions(), { label: 'Option 1', value: '1' }])

      autocomplete._cleanerElement.style.removeProperty('display')
      autocomplete._cleanerElement.focus()
      await userEvent.keyboard('{Enter}')

      expect(autocomplete._inputElement.value).toBe('test')
    })

    it('should not do anything when _updateCleaner is called without cleaner config', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: false,
        options: [{ label: 'Option 1', value: '1' }]
      })

      // Should not throw
      autocomplete._updateCleaner()
      expect(autocomplete._cleanerElement).toBeNull()
    })
  })

  describe('indicator functionality', () => {
    it('should toggle dropdown on indicator click', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        pickerIcon: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      expect(autocomplete._isShown()).toBe(false)

      const clickEvent = new Event('click', { bubbles: true })
      autocomplete._indicatorElement.dispatchEvent(clickEvent)

      expect(autocomplete._isShown()).toBe(true)

      const clickEvent2 = new Event('click', { bubbles: true })
      autocomplete._indicatorElement.dispatchEvent(clickEvent2)

      expect(autocomplete._isShown()).toBe(false)
    })

    it('should not show dropdown on element click when clicking indicator', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        pickerIcon: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      // The event click handler on element checks if target is not indicator
      // By clicking directly on indicator, the element click shouldn't also show
      expect(autocomplete._isShown()).toBe(false)
    })
  })

  describe('element click', () => {
    it('should show dropdown on element click when not disabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      const clickEvent = new Event('click', { bubbles: true })
      Object.defineProperty(clickEvent, 'target', { value: autocomplete._inputElement })
      autocompleteEl.dispatchEvent(clickEvent)

      expect(autocomplete._isShown()).toBe(true)
    })

    it('should not show dropdown on element click when disabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        disabled: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      const clickEvent = new Event('click', { bubbles: true })
      Object.defineProperty(clickEvent, 'target', { value: autocomplete._inputElement })
      autocompleteEl.dispatchEvent(clickEvent)

      expect(autocomplete._isShown()).toBe(false)
    })
  })

  describe('form reset', () => {
    const settle = () => new Promise(resolve => {
      setTimeout(resolve)
    })

    it('should report the free text a native reset empties after Enter left the search empty', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const input = autocomplete._inputElement
      const events = []

      form.addEventListener('submit', event => event.preventDefault())
      input.focus()
      await userEvent.keyboard('Zed{Enter}')

      expect(input.value).toBe('Zed')
      expect(autocomplete._search).toBe('')

      autocompleteEl.addEventListener('input.coreui.autocomplete', event => events.push(['input', event.value]))
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => events.push(['change', event.value]))
      form.reset()
      await settle()

      expect(input.value).toBe('')
      expect(events).toEqual([['input', '']])
    })

    it('should report the start value a native reset waits for when new options bring it', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [], value: 'a' })
      const changes = []

      form.reset()
      await settle()
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value?.label ?? null))
      autocomplete.setOptions([{ label: 'Beta', value: 'b' }])

      expect(changes).toEqual([])

      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }])

      expect(autocomplete._inputElement.value).toBe('Alpha')
      expect(changes).toEqual(['Alpha'])
    })

    it('should report the search a native reset clears once the text is back', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        clearSearchOnSelect: false,
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })
      const input = autocomplete._inputElement
      const events = []

      input.focus()
      input.select()
      await userEvent.keyboard('op')
      autocomplete._optionsElement.querySelector('[data-coreui-value="1"]').click()

      expect(input.value).toBe('Option 1')
      expect(autocomplete._search).toBe('op')

      autocompleteEl.addEventListener('input.coreui.autocomplete', event => events.push(['input', event.value, input.value]))
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => events.push(['change', event.value, input.value]))
      form.reset()
      await settle()

      expect(events).toEqual([['input', '', 'Option 1']])
    })

    it('should report the selection a native reset leaves after an external search answers its input at once', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const all = [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }]
      const autocomplete = new Autocomplete(autocompleteEl, {
        clearSearchOnSelect: false,
        options: all,
        search: 'external',
        value: 'a'
      })
      const input = autocomplete._inputElement
      const changes = []

      autocompleteEl.addEventListener('input.coreui.autocomplete', event => {
        autocomplete.setOptions(all.filter(option => option.label.toLowerCase().includes(event.value.toLowerCase())))
      })
      input.focus()
      input.select()
      await userEvent.keyboard('be')
      autocomplete._optionsElement.querySelector('[data-coreui-value="b"]').click()

      expect(input.value).toBe('Beta')

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value?.label ?? null))
      form.reset()
      await settle()

      expect(input.value).toBe('Alpha')
      expect(changes).toEqual(['Alpha'])
    })

    it('should report the new label a native reset writes for the same value', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Old', value: 'a' }],
        value: 'a'
      })
      const events = []

      autocomplete.setOptions([{ label: 'New', value: 'a' }])
      autocompleteEl.addEventListener('input.coreui.autocomplete', event => events.push(['input', event.value]))
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => events.push(['change', event.value]))
      form.reset()
      await settle()

      expect(autocomplete._inputElement.value).toBe('New')
      expect(events).toEqual([['input', '']])
    })

    it('should report only the change when a native reset brings back the text it found', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Alpha', value: 'a', selected: true, disabled: true }]
      })
      const input = autocomplete._inputElement
      const events = []

      input.focus()
      input.setSelectionRange(input.value.length, input.value.length)
      await userEvent.keyboard('{Delete}')
      input.blur()

      expect(autocomplete._store.size()).toBe(0)
      expect(input.value).toBe('Alpha')

      autocompleteEl.addEventListener('input.coreui.autocomplete', event => events.push(['input', event.value]))
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => events.push(['change', event.value.label]))
      form.reset()
      await settle()

      expect(input.value).toBe('Alpha')
      expect(events).toEqual([['change', 'Alpha']])
    })

    it('should go back to its initial selection and report the change', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }, { label: 'Option 2', value: '2' }],
        value: '1'
      })
      const changes = []

      autocomplete._onOptionSelected('2')
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value?.value ?? null))
      form.reset()
      await settle()

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['1'])
      expect(autocomplete._inputElement.value).toBe('Option 1')
      expect(changes).toEqual(['1'])
    })

    it('should clear a field that started empty, and leave a cancelled reset alone', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._onOptionSelected('1')
      form.addEventListener('reset', event => event.preventDefault(), { once: true })
      form.reset()
      await settle()

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['1'])

      form.reset()
      await settle()

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._cleanerElement.style.display).toBe('none')
    })

    it('should not report a reset that leaves the selection as it was', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      new Autocomplete(autocompleteEl, { // eslint-disable-line no-new
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      form.reset()
      await settle()

      expect(changes).toEqual([])
    })

    it('should go back to the option marked selected', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }, { label: 'Option 2', value: '2', selected: true }]
      })
      const changes = []

      autocomplete._onOptionSelected('1')
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value?.value ?? null))
      form.reset()
      await settle()

      expect(autocomplete._inputElement.value).toBe('Option 2')
      expect(changes).toEqual(['2'])
    })

    it('should go back to the value it was created with', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }, { label: 'C', value: 'c' }],
        value: 'a'
      })

      autocomplete.setValue('b')
      autocomplete._onOptionSelected('c')
      form.reset()
      await settle()

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['a'])
    })

    it('should report the restored option over typed text equal to its value', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Poland', value: 'PL' }],
        value: 'PL'
      })
      const changes = []

      autocomplete._inputElement.focus()
      await userEvent.clear(autocomplete._inputElement)
      await userEvent.keyboard('PL')
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value?.value ?? null))
      form.reset()
      await settle()

      expect(changes).toEqual(['PL'])
    })

    it('should report the initial value once external results bring it back', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const react = { label: 'React.js', value: 'react' }
      const vue = { label: 'Vue.js', value: 'vue' }
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [react, vue],
        search: 'external',
        value: 'react'
      })
      const changes = []

      autocompleteEl.addEventListener('input.coreui.autocomplete', event => {
        setTimeout(() => autocomplete.setOptions(event.value ? [vue] : [react, vue]), 10)
      })
      autocomplete._inputElement.focus()
      await userEvent.clear(autocomplete._inputElement)
      await userEvent.keyboard('vu')
      await new Promise(resolve => {
        setTimeout(resolve, 20)
      })
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value?.value ?? null))
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve, 40)
      })

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['react'])
      expect(changes.at(-1)).toBe('react')
    })

    it('should not report the clear of a typed value and restart the search', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const changes = []
      const searches = []

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Custom')
      autocomplete._inputElement.blur()
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocompleteEl.addEventListener('input.coreui.autocomplete', event => searches.push(event.value))
      form.reset()
      await settle()

      expect(changes).toEqual([])
      expect(searches).toEqual([''])
    })
  })

  describe('dispose', () => {
    it('should keep the keyup listeners of the page when it was never opened', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const spy = jasmine.createSpy('keyup')
      EventHandler.on(document, 'keyup', spy)

      new Autocomplete(fixtureEl.querySelector('.autocomplete'), { options: [] }).dispose()
      document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab' }))
      EventHandler.off(document, 'keyup', spy)

      expect(spy).toHaveBeenCalledTimes(1)
    })

    it('should leave validation classes from the markup and remove its own', () => {
      fixtureEl.innerHTML = '<div class="autocomplete is-valid"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        invalid: true,
        options: []
      })

      expect(autocompleteEl.classList.contains('is-valid')).toBeTrue()
      expect(autocompleteEl.classList.contains('is-invalid')).toBeTrue()

      autocomplete.dispose()

      expect(autocompleteEl.classList.contains('is-valid')).toBeTrue()
      expect(autocompleteEl.classList.contains('is-invalid')).toBeFalse()
    })

    it('should give the aria-label and aria-labelledby back to the host', () => {
      fixtureEl.innerHTML = '<div aria-label="Country" aria-labelledby="country-heading"></div><div id="bare"></div>'
      const autocompleteEl = fixtureEl.querySelector('[aria-label]')
      const bare = fixtureEl.querySelector('#bare')

      new Autocomplete(autocompleteEl, { options: [] }).dispose()
      new Autocomplete(bare, { options: [] }).dispose()

      expect(autocompleteEl.getAttribute('aria-label')).toBe('Country')
      expect(autocompleteEl.getAttribute('aria-labelledby')).toBe('country-heading')
      expect(bare.hasAttribute('aria-label')).toBeFalse()
      expect(bare.hasAttribute('aria-labelledby')).toBeFalse()
    })

    it('should keep an aria-label the page wrote on the host after init', () => {
      fixtureEl.innerHTML = '<div aria-label="Country"></div>'
      const autocompleteEl = fixtureEl.querySelector('div')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      autocompleteEl.setAttribute('aria-label', 'Kraj')
      autocomplete.dispose()

      expect(autocompleteEl.getAttribute('aria-label')).toBe('Kraj')
    })

    it('should leave the disabled state to the option, not a class in the markup', () => {
      fixtureEl.innerHTML = '<div class="disabled"></div>'
      const element = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new Autocomplete(element, { options: [] })

      expect(element.querySelector('input[role="combobox"]').disabled).toBeFalse()
      expect(element.classList.contains('disabled')).toBeFalse()
    })

    it('should dispose autocomplete', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      expect(autocomplete._element).not.toBeNull()

      autocomplete.dispose()

      expect(autocomplete._element).toBeNull()
    })

    it('should dispose the positioning cleanup when disposing', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      expect(autocomplete._anchoredPosition).not.toBeNull()

      const destroy = spyOn(autocomplete._anchoredPosition, 'destroy').and.callThrough()

      autocomplete.dispose()

      expect(destroy).toHaveBeenCalledTimes(1)
      expect(autocomplete._anchoredPosition).toBeNull()
    })

    it('should dispose without positioning if it was never created', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      autocomplete._anchoredPosition = null
      autocomplete.dispose()

      expect(autocomplete._element).toBeNull()
    })

    it('should remove the listeners of the generated elements on dispose', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        pickerIcon: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      const input = autocomplete._inputElement
      const cleaner = autocomplete._cleanerElement
      const indicator = autocomplete._indicatorElement
      const menu = autocomplete._menu
      const options = autocomplete._optionsElement

      autocomplete.dispose()

      const showSpy = spyOn(autocomplete, 'show')
      const toggleSpy = spyOn(autocomplete, 'toggle')
      const searchSpy = spyOn(autocomplete, 'search')
      const clearSpy = spyOn(autocomplete, 'clear')
      const optionSelectedSpy = spyOn(autocomplete, '_onOptionSelected')

      input.value = 'O'
      input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowDown' }))
      input.value = 'O'
      input.dispatchEvent(createEvent('input', { bubbles: true }))
      input.dispatchEvent(new Event('blur'))
      menu.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'O' }))
      indicator.click()
      cleaner.click()
      options.click()

      expect(showSpy).not.toHaveBeenCalled()
      expect(toggleSpy).not.toHaveBeenCalled()
      expect(searchSpy).not.toHaveBeenCalled()
      expect(clearSpy).not.toHaveBeenCalled()
      expect(optionSelectedSpy).not.toHaveBeenCalled()
    })

    it('should leave no open state on the host when disposed while open', () => {
      fixtureEl.innerHTML = '<div id="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('#autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [{ label: 'Option 1', value: '1' }] })

      autocomplete.show()
      autocomplete.dispose()

      expect(autocompleteEl.classList.contains('show')).toBeFalse()
      expect(new Autocomplete(autocompleteEl, { options: [] })._isShown()).toBeFalse()
    })

    it('should remove the elements it generated from the host on dispose', () => {
      fixtureEl.innerHTML = '<div id="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('#autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        pickerIcon: true,
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.dispose()

      expect(autocompleteEl.innerHTML).toEqual('')
      expect(autocompleteEl.classList.contains('show')).toBeFalse()
    })

    it('should not accumulate generated elements across dispose and re-init cycles', () => {
      fixtureEl.innerHTML = '<div id="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('#autocomplete')
      const config = {
        cleaner: true,
        pickerIcon: true,
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      }

      for (let i = 0; i < 3; i++) {
        const autocomplete = new Autocomplete(autocompleteEl, config)

        expect(autocompleteEl.querySelectorAll('input').length).toEqual(2)
        expect(autocompleteEl.querySelectorAll('button').length).toEqual(2)

        autocomplete.dispose()
      }

      expect(autocompleteEl.querySelectorAll('input').length).toEqual(0)
      expect(autocompleteEl.querySelectorAll('button').length).toEqual(0)
    })

    it('should take the show class off the host when disposed while open', () => {
      fixtureEl.innerHTML = '<div id="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('#autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      expect(autocompleteEl.classList.contains('show')).toBeTrue()

      autocomplete.dispose()

      expect(autocompleteEl.classList.contains('show')).toBeFalse()
    })

    it('should tolerate a second dispose', () => {
      fixtureEl.innerHTML = '<div id="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('#autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      autocomplete.dispose()

      expect(() => autocomplete.dispose()).not.toThrow()
    })

    it('should leave no style attribute behind on a host that had none', () => {
      fixtureEl.innerHTML = '<div id="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('#autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      autocomplete.dispose()

      expect(autocompleteEl.hasAttribute('style')).toBeFalse()
    })

    it('should keep the classes the page wrote on the host', () => {
      fixtureEl.innerHTML = '<div id="autocomplete" class="autocomplete form-control-group my-custom-class"></div>'
      const autocompleteEl = fixtureEl.querySelector('#autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      autocomplete.dispose()

      expect(autocompleteEl.className).toEqual('autocomplete form-control-group my-custom-class')
    })

    describe('from a listener of its own event', () => {
      const mountWith = type => {
        fixtureEl.innerHTML = '<div id="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('#autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }]
        })

        autocompleteEl.addEventListener(`${type}.coreui.autocomplete`, () => autocomplete.dispose(), { once: true })

        return { autocomplete, autocompleteEl, input: autocomplete._inputElement }
      }

      const keydown = (target, key) => {
        target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      }

      for (const type of ['show', 'shown']) {
        it(`should open from ArrowDown without an error when a ${type} listener disposes it`, () => {
          const { autocompleteEl, input } = mountWith(type)

          expect(captureErrors(() => keydown(input, 'ArrowDown'))).toEqual([])
          expect(Autocomplete.getInstance(autocompleteEl)).toBeNull()
          expect(captureErrors(() => {
            document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
            document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab', bubbles: true }))
          })).toEqual([])
        })

        it(`should open from a click without an error when a ${type} listener disposes it`, () => {
          const { autocompleteEl, input } = mountWith(type)

          expect(captureErrors(() => input.click())).toEqual([])
          expect(Autocomplete.getInstance(autocompleteEl)).toBeNull()
        })

        it(`should not throw from show() when a ${type} listener disposes it`, () => {
          const { autocomplete } = mountWith(type)

          expect(() => autocomplete.show()).not.toThrow()
        })
      }

      for (const type of ['hide', 'hidden', 'change']) {
        it(`should pick an option with a click without an error when a ${type} listener disposes it`, () => {
          const { autocomplete, autocompleteEl, input } = mountWith(type)

          keydown(input, 'ArrowDown')
          const option = autocomplete._optionsElement.querySelector('.list-box-option[data-coreui-value="b"]')

          expect(captureErrors(() => option.click())).toEqual([])
          expect(Autocomplete.getInstance(autocompleteEl)).toBeNull()
        })

        it(`should pick an option with Enter without an error when a ${type} listener disposes it`, () => {
          const { autocompleteEl, input } = mountWith(type)

          keydown(input, 'ArrowDown')

          expect(captureErrors(() => keydown(input, 'Enter'))).toEqual([])
          expect(Autocomplete.getInstance(autocompleteEl)).toBeNull()
        })
      }

      for (const type of ['hide', 'hidden']) {
        it(`should close on Escape without an error when a ${type} listener disposes it`, () => {
          const { autocompleteEl, input } = mountWith(type)

          keydown(input, 'ArrowDown')

          expect(captureErrors(() => keydown(input, 'Escape'))).toEqual([])
          expect(Autocomplete.getInstance(autocompleteEl)).toBeNull()
        })

        it(`should not throw from hide() when a ${type} listener disposes it`, () => {
          const { autocomplete } = mountWith(type)

          autocomplete.show()

          expect(() => autocomplete.hide()).not.toThrow()
        })
      }
    })
  })

  describe('input blur', () => {
    it('should select exact match on blur', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [
            { label: 'Option 1', value: '1' },
            { label: 'Option 2', value: '2' }
          ]
        })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          resolve()
        })

        autocomplete._inputElement.value = 'Option 1'
        autocomplete._inputElement.dispatchEvent(createEvent('blur'))
      })
    })

    it('should do nothing on blur when input is empty', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      let changed = false
      autocompleteEl.addEventListener('change.coreui.autocomplete', () => {
        changed = true
      })

      autocomplete._inputElement.value = ''
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(changed).toBe(false)
    })

    it('should not report free text on blur, however often the field is left', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: false,
        options: [{ label: 'Option 1', value: '1' }]
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.value = 'custom text'
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(changes).toEqual([])
      expect(autocomplete._inputElement.value).toBe('custom text')
    })

    it('should clear a field that takes only defined options when the typed label names a disabled option', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Apple', value: '1' }, { label: 'Cherry', value: '3', disabled: true }]
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.value = 'Cherry'
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(autocomplete._inputElement.value).toBe('')
      expect(changes.some(value => value?.value === '3')).toBeFalse()
    })

    it('should leave a typed label that names a disabled option as unreported free text', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Apple', value: '1' }, { label: 'Cherry', value: '3', disabled: true }]
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.value = 'Cherry'
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(changes).toEqual([])
      expect(autocomplete._selectedOptions()).toEqual([])
    })

    it('should pick the enabled option when a disabled one shares its label', () => {
      const sharedLabel = [{ label: 'Cherry', value: '3', disabled: true }, { label: 'Cherry', value: '4' }]
      const picked = []

      for (const how of ['blur', 'enter']) {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, { options: sharedLabel })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => picked.push(`${how}:${event.value?.value ?? event.value}`))
        autocomplete._inputElement.value = 'Cherry'
        autocomplete._inputElement.dispatchEvent(how === 'blur' ?
          createEvent('blur') :
          new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
        autocomplete.dispose()
      }

      expect(picked).toEqual(['blur:4', 'enter:4'])
    })

    it.each([true, false])('should keep the selection when the field is left or confirmed with its label (allowOnlyDefinedOptions: %s)', allowOnlyDefinedOptions => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions,
        options: [{ label: 'Apple', value: '1' }, { label: 'Cherry', value: '3' }],
        value: '3'
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))
      autocomplete.setOptions([{ label: 'Apple', value: '1' }, { label: 'Cherry', value: '3', disabled: true }])
      autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(autocomplete._inputElement.value).toBe('Cherry')
      expect(changes).toEqual([])
    })

    it('should keep a selection that shares its label with another option', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Cherry', value: '3' }, { label: 'Cherry', value: '4' }],
        value: '4'
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(changes).toEqual([])
      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['4'])
    })

    it('should put the label back when the field is left with the selection typed in another case', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Apple', value: '1' }, { label: 'Cherry', value: '3' }],
        value: '3'
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.value = 'cherry'
      autocomplete._inputElement.dispatchEvent(new Event('input', { bubbles: true }))
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(autocomplete._inputElement.value).toBe('Cherry')
      expect(changes.at(-1)?.value).toBe('3')
    })

    it('should pick the option a confirmed free text names once it arrives', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [], search: 'external' })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.value = 'Cherry'
      autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      autocomplete.setOptions([{ label: 'Cherry', value: '3' }])
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(changes.at(-1)?.value).toBe('3')
    })

    it('should close the panel when the field is left with the label of the selection', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Apple', value: '1' }, { label: 'Cherry', value: '3' }],
        value: '3'
      })

      autocomplete.show()
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should not report a disabled option handed to the selection', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Apple', value: '1' }, { label: 'Cherry', value: '3', disabled: true }]
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._selectOption({ label: 'Cherry', value: '3', disabled: true })

      expect(changes).toEqual([])
      expect(autocomplete._selectedOptions()).toEqual([])
    })

    it('should clear on blur when allowOnlyDefinedOptions and no exact match', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'invalid'
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(autocomplete._inputElement.value).toBe('')
    })

    it('should prevent default on options mousedown so clicking a filtered option keeps focus', () => {
      // Regression test for #484: clicking a filtered option must not be hijacked by
      // the input blur clearing the search and re-rendering the full list. The fix
      // prevents the option mousedown from blurring the input.
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [
          { label: 'Angular', value: 'angular' },
          { label: 'Vue.js', value: 'vue' }
        ]
      })

      autocomplete.show()
      autocomplete._inputElement.value = 'vue'
      autocomplete._search = 'vue'
      autocomplete._filterOptionsList()

      const visibleOption = Array.from(autocomplete._optionsElement.querySelectorAll('.list-box-option'))
        .find(option => !option.hasAttribute('hidden'))
      expect(visibleOption.textContent).toBe('Vue.js')

      const mousedown = createEvent('mousedown', { bubbles: true, cancelable: true })
      visibleOption.dispatchEvent(mousedown)

      expect(mousedown.defaultPrevented).toBe(true)
    })

    it('should keep the typed text when the no results row is pressed with allowOnlyDefinedOptions', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Angular', value: 'angular' }],
        searchNoResultsLabel: 'No results'
      })

      autocomplete._inputElement.focus()
      autocomplete._inputElement.value = 'zzz'
      autocomplete._inputElement.dispatchEvent(createEvent('input'))

      const mousedown = createEvent('mousedown', { bubbles: true, cancelable: true })
      autocomplete._menu.querySelector('.list-box-empty').dispatchEvent(mousedown)

      expect(mousedown.defaultPrevented).toBe(true)
      expect(autocomplete._inputElement.value).toBe('zzz')
    })

    it('should close the panel and leave the focus alone when leaving the field empties the typed text', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><button type="button">Next</button>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Angular', value: 'angular' }],
        searchNoResultsLabel: 'No results'
      })
      const button = fixtureEl.querySelector(':scope > button')

      autocomplete._inputElement.focus()
      autocomplete._inputElement.value = 'zzz'
      autocomplete._inputElement.dispatchEvent(createEvent('input'))
      expect(autocomplete._isShown()).toBeTrue()
      button.focus()

      expect(autocomplete._isShown()).toBeFalse()
      expect(autocomplete._inputElement.value).toBe('')
      expect(document.activeElement).toBe(button)
    })

    it('should select the clicked option after filtering with allowOnlyDefinedOptions', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          allowOnlyDefinedOptions: true,
          options: [
            { label: 'Angular', value: 'angular' },
            { label: 'Vue.js', value: 'vue' }
          ]
        })

        autocomplete.show()
        autocomplete._inputElement.value = 'vue'
        autocomplete._search = 'vue'
        autocomplete._filterOptionsList()

        const visibleOption = Array.from(autocomplete._optionsElement.querySelectorAll('.list-box-option'))
          .find(option => !option.hasAttribute('hidden'))

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Vue.js')
          resolve()
        })

        // Model the real browser ordering: mousedown -> (blur unless prevented) -> click.
        const mousedown = createEvent('mousedown', { bubbles: true, cancelable: true })
        visibleOption.dispatchEvent(mousedown)
        if (!mousedown.defaultPrevented) {
          autocomplete._inputElement.dispatchEvent(createEvent('blur'))
        }

        visibleOption.dispatchEvent(createEvent('click', { bubbles: true }))
      })
    })

    it('should not clear on blur when there is exactly one case-insensitive match', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          allowOnlyDefinedOptions: true,
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          resolve()
        })

        autocomplete._inputElement.value = 'option 1'
        autocomplete._inputElement.dispatchEvent(createEvent('blur'))
      })
    })
  })

  describe('input', () => {
    it('should update search on typed text', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'O'

      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))

      expect(autocomplete._search).toBe('o')
    })

    it('should update search when text is deleted', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'Opt'
      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))
      autocomplete._inputElement.value = 'Op'
      autocomplete._inputElement.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }))

      expect(autocomplete._search).toBe('op')
    })

    it('should update search on text pasted or dropped without a key', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'Opt'

      autocomplete._inputElement.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))

      expect(autocomplete._search).toBe('opt')
    })

    it('should deselect all and trigger change when typing with selection', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        holdSelection(autocomplete, [{ label: 'Option 1', value: '1' }])
        autocomplete._inputElement.value = 'O'

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value).toBeNull()
          resolve()
        })

        autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))
      })
    })

    it('should open the panel for text pasted or composed without a key press', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: '中国', value: 'cn' }, { label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'zhong'
      autocomplete._inputElement.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
      autocomplete._inputElement.value = '中'
      autocomplete._inputElement.dispatchEvent(new InputEvent('input', { bubbles: true }))

      expect(autocomplete._isShown()).toBeTrue()
    })

    it('should clear the selection on Backspace or Delete even when the text does not change', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: '1', selected: true }]
      })
      const changes = []

      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value))
      autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Backspace' }))

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(changes).toEqual([null])
    })

    it('should clear the selection before an input listener runs', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Anna', value: 'a', selected: true }, { label: 'Annabel', value: 'b' }]
      })
      let selectedDuringInput = null

      autocompleteEl.addEventListener('input.coreui.autocomplete', () => {
        selectedDuringInput = autocomplete._selectedOptions().length
      })
      autocomplete._inputElement.value = 'Ann'
      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))

      expect(selectedDuringInput).toBe(0)
    })
  })

  describe('hint functionality', () => {
    it('should show hint when typing and showHints is true', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'Opt'

      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))

      expect(autocomplete._inputHintElement.value).toBe('Option 1')
    })

    it('should clear hint when no matching options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputHintElement.value = 'Option 1'
      autocomplete._inputElement.value = 'xyz'

      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))

      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should clear hint when input is empty', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputHintElement.value = 'Option 1'
      autocomplete._inputElement.value = ''

      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))

      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should not hint a disabled option', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1', disabled: true }, { label: 'Option 2', value: '2' }]
      })

      autocomplete._inputElement.value = 'Opt'
      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))

      expect(autocomplete._inputHintElement.value).toBe('Option 2')
    })

    it('should take the first enabled option on Tab', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Option 1', value: '1', disabled: true }, { label: 'Option 2', value: '2' }]
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Opt{Tab}')

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['2'])
      expect(autocomplete._inputElement.value).toBe('Option 2')
    })

    it('should leave the hint on Shift+Tab and let the focus move back', async () => {
      fixtureEl.innerHTML = '<button id="previous" type="button"></button><div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Apple', value: 'apple' }, { label: 'Banana', value: 'banana' }],
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Ap')

      expect(autocomplete._inputHintElement.value).toBe('Apple')

      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')

      expect(document.activeElement).toBe(fixtureEl.querySelector('#previous'))
      expect(autocomplete._inputElement.value).toBe('Ap')
      expect(autocomplete._selectedOptions()).toEqual([])
      expect(autocomplete._isShown()).toBe(false)
      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should leave the hint to Tab with Alt, Ctrl or Cmd held', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Apple', value: 'apple' }, { label: 'Banana', value: 'banana' }],
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Ap')

      for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
        const tab = new KeyboardEvent('keydown', {
          bubbles: true, cancelable: true, key: 'Tab', [modifier]: true
        })
        autocomplete._inputElement.dispatchEvent(tab)

        expect(tab.defaultPrevented).toBe(false)
      }

      expect(autocomplete._inputElement.value).toBe('Ap')
      expect(autocomplete._selectedOptions()).toEqual([])
    })

    it('should leave Tab alone once the hint is dismissed', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [{ label: 'Apple', value: 'apple' }, { label: 'Banana', value: 'banana' }]
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Ap{Escape}{Tab}')

      expect(autocomplete._inputElement.value).toBe('Ap')
      expect(autocomplete._selectedOptions()).toEqual([])
    })

    it('should drop the hint and let Tab leave when the new options no longer match the text', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><button id="next" type="button"></button>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Berlin', 'Bern'],
        search: 'external',
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Be')
      autocomplete.setOptions([])

      expect(autocomplete._inputHintElement.value).toBe('')

      await userEvent.keyboard('{Tab}')

      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
      expect(autocomplete._inputElement.value).toBe('Be')
    })

    it('should hint the typed text when the options arrive after it', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [],
        search: 'external',
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Be')
      autocomplete.setOptions(['Berlin'])

      expect(autocomplete._inputHintElement.value).toBe('Berlin')

      await userEvent.keyboard('{Tab}')

      expect(autocomplete._selectedOptions().map(option => option.value)).toEqual(['Berlin'])
    })

    it('should not hint when the options arrive after the panel closed', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Bern'],
        search: 'external',
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Be{Escape}')
      autocomplete.setOptions(['Berlin'])

      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should not hint the selected option when new options arrive', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Berlin', 'Bern'],
        showHints: true,
        value: 'Berlin'
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('{ArrowDown}')
      autocomplete.setOptions(['Berlin', 'Bern', 'Bergen'])

      expect(autocomplete._isShown()).toBe(true)
      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should drop the hint when the new options select an option', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><button id="next" type="button"></button>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Berlin'],
        search: 'external',
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Be')
      autocomplete.setOptions([{ label: 'Paris', selected: true, value: 'paris' }])

      expect(autocomplete._inputElement.value).toBe('Paris')
      expect(autocomplete._inputHintElement.value).toBe('')

      await userEvent.keyboard('{Tab}')

      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
    })

    it('should not hint the text a setValue() call writes while the user types', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Berlin', 'Be'],
        search: 'external',
        showHints: true
      })

      autocompleteEl.addEventListener('input.coreui.autocomplete', event => {
        if (event.value === 'x') {
          autocomplete.setValue('Be')
        }
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('x')

      expect(autocomplete._inputElement.value).toBe('Be')
      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should not hint while the page keeps the panel closed', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><button id="next" type="button"></button>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Berlin'],
        showHints: true
      })

      autocompleteEl.addEventListener('show.coreui.autocomplete', event => event.preventDefault())
      autocomplete._inputElement.focus()
      await userEvent.keyboard('Be')

      expect(autocomplete._inputHintElement.value).toBe('')

      await userEvent.keyboard('{Tab}')

      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
    })

    it('should hint the typed text when the page opens the panel it held back', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Berlin'],
        search: 'external',
        showHints: true
      })
      const holdBack = event => event.preventDefault()

      autocompleteEl.addEventListener('show.coreui.autocomplete', holdBack)
      autocomplete._inputElement.focus()
      await userEvent.keyboard('Be')
      autocompleteEl.removeEventListener('show.coreui.autocomplete', holdBack)
      autocomplete.show()

      expect(autocomplete._inputHintElement.value).toBe('Berlin')
    })

    it('should follow the typed text while the panel stays open', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Berlin', 'Bonn'],
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('B')

      expect(autocomplete._inputHintElement.value).toBe('Berlin')

      await userEvent.keyboard('o')

      expect(autocomplete._inputHintElement.value).toBe('Bonn')
    })

    it('should keep a dismissed hint away when the panel opens again without typing', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><button id="next" type="button"></button>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Apple', 'Banana'],
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Ap{Escape}{ArrowDown}')

      expect(autocomplete._isShown()).toBe(true)
      expect(autocomplete._inputHintElement.value).toBe('')

      await userEvent.keyboard('{Tab}')

      expect(autocomplete._selectedOptions().map(option => option.label)).toEqual(['Apple'])
      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
    })

    const tabFixture = (config = {}) => {
      fixtureEl.innerHTML = '<button id="previous" type="button"></button><div class="autocomplete"></div><button id="next" type="button"></button>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const changes = []
      autocompleteEl.addEventListener('change.coreui.autocomplete', event => changes.push(event.value?.label ?? null))
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Bern', value: 'bern' }, { label: 'Berlin', value: 'berlin' }, { label: 'Paris', value: 'paris' }],
        showHints: true,
        ...config
      })
      autocomplete._inputElement.focus()
      return { autocomplete, changes }
    }

    const activeLabel = autocomplete => {
      const id = autocomplete._inputElement.getAttribute('aria-activedescendant')
      return id ? document.getElementById(id).textContent.trim() : null
    }

    it('should hint again when the same character is typed over the selected one', async () => {
      const { autocomplete } = tabFixture()

      await userEvent.keyboard('Be{Escape}{ArrowDown}')

      expect(autocomplete._inputHintElement.value).toBe('')

      autocomplete._inputElement.setSelectionRange(1, 2)
      await userEvent.keyboard('e')

      expect(autocomplete._inputElement.value).toBe('Be')
      expect(autocomplete._inputHintElement.value).toBe('Bern')
    })

    it.each([
      ['edits the text', () => userEvent.keyboard('{End}{Backspace}')],
      ['empties the field with the cleaner', autocomplete => autocomplete._cleanerElement.click()]
    ])('should show the list from the top when the user %s', async (_, act) => {
      fixtureEl.innerHTML = '<div></div>'
      const autocomplete = new Autocomplete(fixtureEl.firstElementChild, {
        cleaner: true,
        options: Array.from({ length: 20 }, (_, index) => ({ label: `Item ${index + 1}`, value: index + 1 })),
        optionsMaxHeight: 60,
        value: 19
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('{ArrowDown}')
      autocomplete._optionsElement.scrollTop = 40
      expect(autocomplete._optionsElement.scrollTop).toBe(40)

      await act(autocomplete)

      expect(autocomplete._isShown()).toBeTrue()
      expect(autocomplete._optionsElement.scrollTop).toBe(0)
      expect(autocomplete._listBox.getActive()).toBeNull()
    })

    it('should forget the arrow that opened an empty list when the cleaner brings the options back', async () => {
      fixtureEl.innerHTML = '<div></div>'
      const autocomplete = new Autocomplete(fixtureEl.firstElementChild, {
        cleaner: true,
        options: ['Berlin', 'Bern', 'Bonn'],
        searchNoResultsLabel: 'Nothing'
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('zzz{Escape}{ArrowUp}')
      expect(autocomplete._isShown()).toBeTrue()

      autocomplete._cleanerElement.click()
      expect(autocomplete._listBox._navigableOptions()).toHaveLength(3)

      await userEvent.keyboard('{Tab}')

      expect(autocomplete._inputElement.value).toBe('')
    })

    it('should drop the highlight when the same character is typed over the selected one', async () => {
      const { autocomplete } = tabFixture()

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}')

      expect(activeLabel(autocomplete)).toBe('Berlin')

      autocomplete._inputElement.setSelectionRange(1, 2)
      await userEvent.keyboard('e')

      expect(activeLabel(autocomplete)).toBeNull()
    })

    it('should take the highlighted option on Tab and let the focus move on', async () => {
      const { autocomplete, changes } = tabFixture()

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}')

      expect(activeLabel(autocomplete)).toBe('Berlin')
      expect(autocomplete._inputHintElement.value).toBe('Berlin')

      await userEvent.keyboard('{Tab}')

      expect(autocomplete._inputElement.value).toBe('Berlin')
      expect(changes).toEqual(['Berlin'])
      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
      expect(autocomplete._isShown()).toBe(false)
    })

    it('should take the highlighted option on Tab without hints', async () => {
      const { changes } = tabFixture({ showHints: false })

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}{Tab}')

      expect(changes).toEqual(['Berlin'])
      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
    })

    it('should take the highlighted option on Tab from an empty field', async () => {
      const { autocomplete, changes } = tabFixture()

      await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')

      expect(activeLabel(autocomplete)).toBe('Paris')
      expect(autocomplete._inputHintElement.value).toBe('')

      await userEvent.keyboard('{Tab}')

      expect(changes).toEqual(['Paris'])
      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
    })

    it('should not hint a highlighted option the text cannot complete, and Tab still takes it', async () => {
      const { autocomplete, changes } = tabFixture()

      await userEvent.keyboard('er{ArrowDown}')

      expect(activeLabel(autocomplete)).toBe('Bern')
      expect(autocomplete._inputHintElement.value).toBe('')

      await userEvent.keyboard('{Tab}')

      expect(changes).toEqual(['Bern'])
      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
    })

    it('should keep the highlighted option Tab takes when only defined options are allowed', async () => {
      const { autocomplete, changes } = tabFixture({
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Bern', value: 'bern' }, { label: 'Berlin', value: 'berlin' }, { label: 'Alberta', value: 'alberta' }]
      })

      await userEvent.keyboard('be{ArrowDown}{ArrowDown}{ArrowDown}')

      expect(activeLabel(autocomplete)).toBe('Alberta')
      expect(autocomplete._inputHintElement.value).toBe('')

      await userEvent.keyboard('{Tab}')

      expect(autocomplete._inputElement.value).toBe('Alberta')
      expect(changes).toEqual(['Alberta'])
    })

    it('should drop the highlight when the user types', async () => {
      const { autocomplete, changes } = tabFixture()

      await userEvent.keyboard('B{ArrowDown}{ArrowDown}')

      expect(activeLabel(autocomplete)).toBe('Berlin')

      await userEvent.keyboard('e')

      expect(activeLabel(autocomplete)).toBeNull()
      expect(autocomplete._inputHintElement.value).toBe('Bern')

      await userEvent.keyboard('{Tab}')

      expect(changes).toEqual(['Bern'])
      expect(document.activeElement).toBe(autocomplete._inputElement)
    })

    it('should leave the highlight to Tab with a modifier held', async () => {
      const { autocomplete, changes } = tabFixture()

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}')

      for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
        const tab = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Tab', [modifier]: true })
        autocomplete._inputElement.dispatchEvent(tab)

        expect(tab.defaultPrevented).toBe(false)
      }

      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')

      expect(changes).toEqual([])
      expect(autocomplete._inputElement.value).toBe('Be')
      expect(document.activeElement).toBe(fixtureEl.querySelector('#previous'))
    })

    it('should not report the selected option again when Tab leaves from its highlight', async () => {
      const { autocomplete, changes } = tabFixture()

      await userEvent.keyboard('Bern{Enter}')

      expect(changes).toEqual(['Bern'])

      await userEvent.keyboard('{ArrowDown}')

      expect(activeLabel(autocomplete)).toBe('Bern')

      const tab = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Tab' })
      autocomplete._inputElement.dispatchEvent(tab)

      expect(tab.defaultPrevented).toBe(false)
      expect(autocomplete._isShown()).toBe(false)
      expect(changes).toEqual(['Bern'])
    })

    it('should replace the selection with the highlighted option on Tab', async () => {
      const { autocomplete, changes } = tabFixture()

      await userEvent.keyboard('Bern{Enter}{ArrowDown}{ArrowDown}')

      expect(activeLabel(autocomplete)).toBe('Berlin')

      await userEvent.keyboard('{Tab}')

      expect(changes).toEqual(['Bern', 'Berlin'])
      expect(autocomplete._inputElement.value).toBe('Berlin')
    })

    it('should leave Enter to the typed text once typing drops the highlight', async () => {
      const { autocomplete, changes } = tabFixture({ showHints: false })

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}r{Enter}')

      expect(changes).toEqual([])
      expect(autocomplete._inputElement.value).toBe('Ber')
    })

    it('should drop the highlight on Escape and let Tab leave without a pick', async () => {
      const { autocomplete, changes } = tabFixture()

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}{Escape}{Tab}')

      expect(changes).toEqual([])
      expect(autocomplete._inputElement.value).toBe('Be')
      expect(document.activeElement).toBe(fixtureEl.querySelector('#next'))
    })

    it('should drop the highlight when the cleaner, setValue() or a search from code changes the text', async () => {
      const { autocomplete, changes } = tabFixture({ cleaner: true })

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}')
      autocomplete._cleanerElement.click()

      expect(activeLabel(autocomplete)).toBeNull()

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}')
      autocomplete.setValue('paris')

      expect(activeLabel(autocomplete)).toBeNull()

      autocomplete._inputElement.focus()
      await userEvent.keyboard('{Tab}')

      expect(autocomplete._inputElement.value).toBe('Paris')
      expect(changes).toEqual([null])
    })

    it('should hint what a search from code leaves when it hides the highlighted option', async () => {
      const { autocomplete } = tabFixture()

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}')

      expect(autocomplete._inputHintElement.value).toBe('Berlin')

      autocomplete.search('rn')

      expect(activeLabel(autocomplete)).toBeNull()
      expect(autocomplete._inputHintElement.value).toBe('Bern')
    })

    it('should hint the first match again when new options drop the highlighted one', async () => {
      const { autocomplete } = tabFixture({ search: 'external' })

      await userEvent.keyboard('Be{ArrowDown}{ArrowDown}')

      expect(autocomplete._inputHintElement.value).toBe('Berlin')

      autocomplete.setOptions([{ label: 'Beirut', value: 'beirut' }, { label: 'Bern', value: 'bern' }])

      expect(activeLabel(autocomplete)).toBeNull()
      expect(autocomplete._inputHintElement.value).toBe('Beirut')
    })

    it('should drop the hint when the form resets', async () => {
      fixtureEl.innerHTML = '<form><div class="autocomplete"></div></form>'
      const form = fixtureEl.querySelector('form')
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: ['Berlin'],
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Be')
      form.reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })

      expect(autocomplete._inputElement.value).toBe('')
      expect(autocomplete._inputHintElement.value).toBe('')
    })

    it('should drop the hint when the cleaner empties the typed text', async () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><button id="next" type="button"></button>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        cleaner: true,
        options: ['Paris', 'Berlin'],
        showHints: true
      })

      autocomplete._inputElement.focus()
      await userEvent.keyboard('Be')
      autocomplete._cleanerElement.click()

      expect(autocomplete._inputHintElement.value).toBe('')

      await userEvent.keyboard('{Tab}')

      expect(autocomplete._selectedOptions()).toEqual([])
      expect(document.activeElement).not.toBe(autocomplete._inputElement)
    })
  })

  describe('allowOnlyDefinedOptions', () => {
    it('should clear input on blur when allowOnlyDefinedOptions is true and no selection', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._inputElement.value = 'invalid'
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(autocomplete._inputElement.value).toBe('')
    })

    it('should not clear input on blur when there is a selection', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      holdSelection(autocomplete, [...autocomplete._selectedOptions(), { label: 'Option 1', value: '1' }])
      autocomplete._inputElement.value = 'Option 1'
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(autocomplete._inputElement.value).toBe('Option 1')
    })
  })

  describe('custom templates', () => {
    it('should use optionsTemplate for rendering options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        optionsTemplate: option => `<span class="custom">${option.label}</span>`,
        options: [{ label: 'Option 1', value: '1' }]
      })

      const optionEl = autocomplete._optionsElement.querySelector('.list-box-option')
      expect(optionEl.innerHTML).toContain('<span class="custom">Option 1</span>')
    })

    it('should sanitize optionsTemplate output by default', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        optionsTemplate: option => `<span>${option.label}</span><script>alert('xss')</script>`,
        options: [{ label: 'Option 1', value: '1' }]
      })

      const optionEl = autocomplete._optionsElement.querySelector('.list-box-option')
      expect(optionEl.innerHTML).not.toContain('<script>')
    })

    it('should not sanitize optionsTemplate output when sanitize is false', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        sanitize: false,
        optionsTemplate: option => `<span>${option.label}</span><img src="x" onerror="alert(1)">`,
        options: [{ label: 'Option 1', value: '1' }]
      })

      const optionEl = autocomplete._optionsElement.querySelector('.list-box-option')
      expect(optionEl.innerHTML).toContain('onerror')
    })

    it('should use optionsGroupsTemplate for rendering group labels', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        optionsGroupsTemplate: group => `<strong class="group-title">${group.label}</strong>`,
        options: [
          {
            label: 'Fruits',
            options: [
              { label: 'Apple', value: 'apple' }
            ]
          }
        ]
      })

      const groupLabel = autocomplete._optionsElement.querySelector('.list-box-section-label')
      expect(groupLabel.innerHTML).toContain('<strong class="group-title">Fruits</strong>')
    })

    it('should sanitize optionsGroupsTemplate output by default', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        optionsGroupsTemplate: group => `<span>${group.label}</span><script>alert(1)</script>`,
        options: [
          {
            label: 'Fruits',
            options: [
              { label: 'Apple', value: 'apple' }
            ]
          }
        ]
      })

      const groupLabel = autocomplete._optionsElement.querySelector('.list-box-section-label')
      expect(groupLabel.innerHTML).not.toContain('<script>')
    })

    it('should not sanitize optionsGroupsTemplate when sanitize is false', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        sanitize: false,
        optionsGroupsTemplate: group => `<span>${group.label}</span><img src="x" onerror="alert(1)">`,
        options: [
          {
            label: 'Fruits',
            options: [
              { label: 'Apple', value: 'apple' }
            ]
          }
        ]
      })

      const groupLabel = autocomplete._optionsElement.querySelector('.list-box-section-label')
      expect(groupLabel.innerHTML).toContain('onerror')
    })

    it('should use textContent for group labels when no optionsGroupsTemplate', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          {
            label: 'Fruits',
            options: [
              { label: 'Apple', value: 'apple' }
            ]
          }
        ]
      })

      const groupLabel = autocomplete._optionsElement.querySelector('.list-box-section-label')
      expect(groupLabel.textContent).toBe('Fruits')
    })

    it('should highlight options with external search and highlightOptionsOnSearch', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        search: 'external',
        highlightOptionsOnSearch: true,
        options: [{ label: 'Apple', value: 'apple' }]
      })

      autocomplete._search = 'app'
      autocomplete._setListBoxOptions()

      const optionEl = autocomplete._optionsElement.querySelector('.list-box-option')
      expect(optionEl.innerHTML).toBe('<span><strong>App</strong>le</span>')
    })
  })

  describe('groups', () => {
    it('should render grouped options with optgroup elements', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          {
            label: 'Fruits',
            options: [
              { label: 'Apple', value: 'apple' },
              { label: 'Banana', value: 'banana' }
            ]
          },
          {
            label: 'Vegetables',
            options: [
              { label: 'Carrot', value: 'carrot' }
            ]
          }
        ]
      })

      const optgroups = autocomplete._optionsElement.querySelectorAll('.list-box-section')
      expect(optgroups.length).toBe(2)

      const firstGroupLabel = optgroups[0].querySelector('.list-box-section-label')
      expect(firstGroupLabel.textContent).toBe('Fruits')

      const firstGroupOptions = optgroups[0].querySelectorAll('.list-box-option')
      expect(firstGroupOptions.length).toBe(2)
    })

    it('should preserve custom group properties', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          {
            label: 'Fruits',
            customProp: 'custom-value',
            options: [
              { label: 'Apple', value: 'apple' }
            ]
          }
        ]
      })

      expect(autocomplete._options[0].customProp).toBe('custom-value')
    })
  })

  describe('disabled options', () => {
    it('should take a start value inside a disabled group', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        options: [{ label: 'Closed', disabled: true, options: [{ label: 'X', value: 'x' }] }, 'b'],
        value: 'x'
      })

      expect(autocomplete._inputElement.value).toBe('X')
    })

    it('should disable every option of a disabled group in the list and in the hints', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        showHints: true,
        options: [
          { label: 'Closed', disabled: true, options: [{ label: 'Option 1', value: '1' }] },
          { label: 'Option 2', value: '2' }
        ]
      })

      autocomplete._inputElement.value = 'Opt'
      autocomplete._inputElement.dispatchEvent(createEvent('input', { bubbles: true }))

      expect(autocomplete._optionsElement.querySelector('[data-coreui-value="1"]').getAttribute('aria-disabled')).toBe('true')
      expect(autocomplete._inputHintElement.value).toBe('Option 2')
    })

    it('should render disabled options with disabled class', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1', disabled: true },
          { label: 'Option 2', value: '2' }
        ]
      })

      const optionEl = autocomplete._optionsElement.querySelector('[data-coreui-value="1"]')
      expect(optionEl.classList.contains('disabled')).toBe(true)
      expect(optionEl.getAttribute('aria-disabled')).toBe('true')
    })

    it('should keep disabled options out of the keyboard order and not activate them', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1', disabled: true },
          { label: 'Option 2', value: '2' }
        ]
      })

      autocomplete.show()
      const optionEl = autocomplete._optionsElement.querySelector('[data-coreui-value="1"]')

      expect(optionEl.hasAttribute('tabindex')).toBe(false)

      autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      expect(autocomplete._listBox.getActive()).toBe('2')

      optionEl.click()

      expect(autocomplete._selectedOptions()).toEqual([])
    })
  })

  describe('container mode', () => {
    it('should close on Escape pressed inside the menu and return focus to the input', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      const option = autocomplete._menu.querySelector('.list-box-option')
      option.tabIndex = 0
      option.focus()

      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      option.dispatchEvent(event)

      expect(autocomplete._element.classList.contains('show')).toBe(false)
      expect(document.activeElement).toBe(autocomplete._inputElement)
    })

    it('should not take the focus back when leaving the field closes the panel', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><input id="next">'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        options: [{ label: 'Option 1', value: '1' }]
      })
      const next = fixtureEl.querySelector('#next')

      autocomplete._inputElement.focus()
      autocomplete.show()
      autocomplete._inputElement.value = 'Option 1'
      next.focus()

      expect(autocomplete._element.classList.contains('show')).toBe(false)
      expect(document.activeElement).toBe(next)
    })

    it('should not take the focus back when leaving a field that names its selection closes the panel', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><input id="next">'
      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
        options: [{ label: 'Option 1', value: '1' }],
        value: '1'
      })
      const next = fixtureEl.querySelector('#next')

      autocomplete._inputElement.focus()
      autocomplete.show()
      next.focus()

      expect(autocomplete._element.classList.contains('show')).toBe(false)
      expect(document.activeElement).toBe(next)
    })

    it('should append dropdown to container element', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div><div id="my-container"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const containerEl = fixtureEl.querySelector('#my-container')
      const autocomplete = new Autocomplete(autocompleteEl, {
        container: containerEl,
        options: [{ label: 'Option 1', value: '1' }]
      })

      // the panel is in the DOM only while a choice is being made
      expect(containerEl.querySelector('.combobox-popup')).toBeNull()

      autocomplete.show()

      expect(containerEl.querySelector('.combobox-popup')).toBeTruthy()
      expect(containerEl.contains(document.getElementById(autocomplete._inputElement.getAttribute('aria-controls')))).toBeTrue()
      expect(autocomplete._inputElement.getAttribute('aria-owns')).toBeNull()
    })

    it('should handle container as true (uses document.body)', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        container: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()

      expect(document.body.querySelector(`#${autocomplete._uniqueId}-listbox`)).toBeTruthy()
      expect(autocomplete._menu.parentElement).toBe(document.body)

      // Cleanup
      const listbox = document.body.querySelector(`#${autocomplete._uniqueId}-listbox`)
      if (listbox) {
        listbox.remove()
      }
    })
  })

  describe('keyboard with no navigable option', () => {
    it('should do nothing when every option is disabled', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Option 1', value: '1', disabled: true }
        ]
      })

      autocomplete.show()
      autocomplete._inputElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))

      expect(autocomplete._listBox.getActive()).toBeNull()
    })
  })

  describe('static methods', () => {
    describe('jQueryInterface', () => {
      it('should create autocomplete', () => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')

        jQueryMock.fn.autocomplete = Autocomplete.jQueryInterface
        jQueryMock.elements = [autocompleteEl]

        jQueryMock.fn.autocomplete.call(jQueryMock, { options: [] })

        expect(Autocomplete.getInstance(autocompleteEl)).not.toBeNull()
      })

      it('should pass the arguments to the method', () => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, { options: [] })
        const spy = spyOn(autocomplete, 'search')

        jQueryMock.fn.autocomplete = Autocomplete.jQueryInterface
        jQueryMock.elements = [autocompleteEl]
        jQueryMock.fn.autocomplete.call(jQueryMock, 'search', 'ab')

        expect(spy).toHaveBeenCalledWith('ab')
        autocomplete.dispose()
      })

      it('should not re-create autocomplete', () => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

        jQueryMock.fn.autocomplete = Autocomplete.jQueryInterface
        jQueryMock.elements = [autocompleteEl]

        jQueryMock.fn.autocomplete.call(jQueryMock, { options: [] })

        expect(Autocomplete.getInstance(autocompleteEl)).toEqual(autocomplete)
      })

      it('should throw error on undefined method', () => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')

        const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

        jQueryMock.fn.autocomplete = Autocomplete.jQueryInterface
        jQueryMock.elements = [autocompleteEl]

        expect(() => {
          jQueryMock.fn.autocomplete.call(jQueryMock, 'undefinedMethod')
        }).toThrowError(TypeError, 'No method named "undefinedMethod"')

        autocomplete.dispose()
      })
    })

    describe('getInstance', () => {
      it('should return autocomplete instance', () => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

        expect(Autocomplete.getInstance(autocompleteEl)).toEqual(autocomplete)
        expect(Autocomplete.getInstance(autocompleteEl)).toBeInstanceOf(Autocomplete)
      })

      it('should return null when there is no autocomplete instance', () => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')

        expect(Autocomplete.getInstance(autocompleteEl)).toBeNull()
      })
    })

    describe('outside click and Tab', () => {
      it('should keep the panel open when the press of an outside click started in the panel or the field', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), {
          options: [{ label: 'Option 1', value: '1' }]
        })

        for (const start of [autocomplete._menu, autocomplete._getShowTarget()]) {
          autocomplete.show()
          start.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
          document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

          expect(autocomplete._isShown()).toBe(true)
        }

        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(autocomplete._isShown()).toBe(false)
      })

      it('should ignore right mouse button click', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()

        document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, button: 2 }))

        expect(autocomplete._isShown()).toBe(true)
      })

      it('should ignore non-Tab keyup events', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()

        document.body.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'a' }))

        expect(autocomplete._isShown()).toBe(true)
      })

      it('should close on Tab keyup', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()
        autocompleteEl.classList.add('show')

        document.body.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Tab' }))

        expect(autocomplete._isShown()).toBe(false)
      })

      it('should not close when click is inside the autocomplete element', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()
        autocompleteEl.classList.add('show')

        autocompleteEl.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(autocomplete._isShown()).toBe(true)
      })

      it('should close when click is outside the autocomplete element', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()
        autocompleteEl.classList.add('show')

        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(autocomplete._isShown()).toBe(false)
      })

      it('should clear input when allowOnlyDefinedOptions and no selection on outside click', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          allowOnlyDefinedOptions: true,
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()
        autocompleteEl.classList.add('show')
        autocomplete._inputElement.value = 'test'

        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(autocomplete._inputElement.value).toBe('')
      })

      const mountCities = config => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: ['Kraków', 'Krems', 'Berlin', 'Paris'],
          ...config
        })
        const searches = []

        autocompleteEl.addEventListener('input.coreui.autocomplete', event => searches.push(event.value))

        return {
          autocomplete,
          input: autocomplete._inputElement,
          searches,
          shown: () => autocomplete._getDisplayedOptions().map(option => option.textContent)
        }
      }

      it.each([
        ['a click outside', () => document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))],
        ['Tab', () => userEvent.keyboard('{Tab}')]
      ])('should keep the search of free text when %s closes the panel', async (_, leave) => {
        const { input, searches, shown } = mountCities()

        input.focus()
        await userEvent.keyboard('kr')
        searches.length = 0
        await leave()
        input.focus()
        await userEvent.keyboard('{ArrowDown}')

        expect(input.value).toBe('kr')
        expect(searches).toEqual([])
        expect(shown()).toEqual(['Kraków', 'Krems'])
      })

      it('should not ask an external search for an empty query when a click outside closes the panel', async () => {
        const { input, searches } = mountCities({ search: 'external' })

        input.focus()
        await userEvent.keyboard('kr')
        searches.length = 0
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(input.value).toBe('kr')
        expect(searches).toEqual([])
      })

      it('should report nothing when a click outside closes the panel of an empty field', () => {
        const { autocomplete, input, searches } = mountCities()

        input.focus()
        autocomplete.show()
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(searches).toEqual([])
      })

      it('should keep the typed text when the page prevents an outside close', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          allowOnlyDefinedOptions: true,
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('hide.coreui.autocomplete', event => event.preventDefault())
        autocomplete.show()
        autocomplete._inputElement.value = 'Opt'
        autocomplete.search('Opt')

        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(autocomplete._isShown()).toBe(true)
        expect(autocomplete._inputElement.value).toBe('Opt')
        expect(autocomplete._search).toBe('opt')
      })

      it('should not clear input when allowOnlyDefinedOptions and has selection on outside click', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          allowOnlyDefinedOptions: true,
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete._selectOption({ label: 'Option 1', value: '1' })
        autocomplete.show()
        autocompleteEl.classList.add('show')

        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(autocomplete._inputElement.value).toBe('Option 1')
      })

      it('should handle click event type with clickEvent in relatedTarget', () => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocomplete.show()
        autocompleteEl.classList.add('show')

        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))

        expect(autocomplete._isShown()).toBe(false)
      })
    })
  })

  describe('data-api', () => {
    it('should initialize autocomplete on data-api elements', () => {
      fixtureEl.innerHTML = [
        '<div data-coreui-autocomplete></div>',
        '<div data-coreui-autocomplete data-coreui-options=\'["one"]\'></div>'
      ].join('')

      const [first, second] = fixtureEl.querySelectorAll('[data-coreui-autocomplete]')

      window.dispatchEvent(createEvent('load'))

      expect(Autocomplete.getInstance(first)).toBeInstanceOf(Autocomplete)
      expect(Autocomplete.getInstance(second)).toBeInstanceOf(Autocomplete)
    })

    it('should initialize an element with a disabled class like any other, leaving the state to the option', () => {
      fixtureEl.innerHTML = '<div class="disabled" data-coreui-autocomplete></div>'
      const autocompleteEl = fixtureEl.querySelector('[data-coreui-autocomplete]')

      window.dispatchEvent(createEvent('load'))

      expect(Autocomplete.getInstance(autocompleteEl)).toBeInstanceOf(Autocomplete)
      expect(autocompleteEl.querySelector('input[role="combobox"]').disabled).toBeFalse()
    })

    it('should initialize autocomplete from data attributes', () => {
      fixtureEl.innerHTML =
        '<div data-coreui-autocomplete data-coreui-options="JavaScript, TypeScript" data-coreui-search="external" data-coreui-global-search="false"></div>'

      const autocompleteEl = fixtureEl.querySelector('[data-coreui-autocomplete]')

      window.dispatchEvent(createEvent('load'))

      const autocomplete = Autocomplete.getInstance(autocompleteEl)

      expect(autocomplete).toBeInstanceOf(Autocomplete)
      expect(autocomplete._config.options).toEqual(['JavaScript', 'TypeScript'])
      expect(autocomplete._config.search).toBe('external')
      expect(autocomplete._config.globalSearch).toBe(false)
    })

    it('should close autocomplete when clicking outside', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete" data-coreui-autocomplete></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Option 1', value: '1' }]
        })

        autocompleteEl.addEventListener('shown.coreui.autocomplete', () => {
          document.body.click()
        })

        autocompleteEl.addEventListener('hidden.coreui.autocomplete', () => {
          expect(autocomplete._isShown()).toBe(false)
          resolve()
        })

        autocomplete.show()
      })
    })
  })

  describe('number value handling', () => {
    it('should convert number values to strings internally', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const options = [
        { label: 'First Option', value: 1 },
        { label: 'Second Option', value: 2 },
        { label: 'Third Option', value: 3.5 }
      ]
      const autocomplete = new Autocomplete(autocompleteEl, { options })

      expect(autocomplete._options[0].value).toBe('1')
      expect(autocomplete._options[1].value).toBe('2')
      expect(autocomplete._options[2].value).toBe('3.5')
      expect(typeof autocomplete._options[0].value).toBe('string')
    })

    it('should select option with number value converted to string', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [
            { label: 'Option 1', value: 1 },
            { label: 'Option 2', value: 2 }
          ]
        })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.label).toBe('Option 1')
          expect(event.value.value).toBe('1')
          expect(typeof event.value.value).toBe('string')
          resolve()
        })

        const option = autocomplete._options[0]
        autocomplete._selectOption(option)
      })
    })

    it('should update input value when option with number value is selected', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'Option 1', value: 1 }]
      })

      const option = autocomplete._options[0]
      autocomplete._selectOption(option)

      expect(autocomplete._inputElement.value).toBe('Option 1')
      expect(autocomplete._selectedOptions()).toContain(option)
      expect(autocomplete._selectedOptions()[0].value).toBe('1')
      expect(typeof autocomplete._selectedOptions()[0].value).toBe('string')
    })

    it('should filter options with number values based on search term', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          { label: 'Apple', value: 1 },
          { label: 'Banana', value: 2 },
          { label: 'Cherry', value: 3 }
        ]
      })

      autocomplete.show()
      autocomplete._search = 'app'
      autocomplete._filterOptionsList()

      const visibleOptions = Array.from(autocomplete._optionsElement.querySelectorAll('.list-box-option'))
        .filter(option => !option.hasAttribute('hidden'))

      expect(visibleOptions).toHaveSize(1)
      expect(visibleOptions[0].textContent).toBe('Apple')
      expect(visibleOptions[0].dataset.coreuiValue).toBe('1')
    })

    it('should handle mixed string and number values by converting to strings', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const options = [
        { label: 'String Option', value: 'string' },
        { label: 'Number Option', value: 42 },
        { label: 'Float Option', value: 3.14 },
        { label: 'Zero Option', value: 0 }
      ]
      const autocomplete = new Autocomplete(autocompleteEl, { options })

      expect(autocomplete._options[0].value).toBe('string')
      expect(autocomplete._options[1].value).toBe('42')
      expect(autocomplete._options[2].value).toBe('3.14')
      expect(autocomplete._options[3].value).toBe('0')
      expect(typeof autocomplete._options[0].value).toBe('string')
      expect(typeof autocomplete._options[1].value).toBe('string')
      expect(typeof autocomplete._options[2].value).toBe('string')
      expect(typeof autocomplete._options[3].value).toBe('string')
    })

    it('should handle zero as a valid number value converted to string', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="autocomplete"></div>'
        const autocompleteEl = fixtureEl.querySelector('.autocomplete')
        const autocomplete = new Autocomplete(autocompleteEl, {
          options: [{ label: 'Zero Option', value: 0 }]
        })

        autocompleteEl.addEventListener('change.coreui.autocomplete', event => {
          expect(event.value.value).toBe('0')
          expect(typeof event.value.value).toBe('string')
          resolve()
        })

        const option = autocomplete._options[0]
        autocomplete._selectOption(option)
      })
    })

    it('should handle negative number values converted to strings', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const options = [
        { label: 'Negative Option', value: -1 },
        { label: 'Negative Float', value: -2.5 }
      ]
      const autocomplete = new Autocomplete(autocompleteEl, { options })

      expect(autocomplete._options[0].value).toBe('-1')
      expect(autocomplete._options[1].value).toBe('-2.5')
      expect(typeof autocomplete._options[0].value).toBe('string')
      expect(typeof autocomplete._options[1].value).toBe('string')
    })

    it('should create autocomplete with number values in initial configuration', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const config = {
        value: 1,
        options: [
          { label: 'Option 1', value: 1 },
          { label: 'Option 2', value: 2 }
        ]
      }
      const autocomplete = new Autocomplete(autocompleteEl, config)

      expect(autocomplete._config.value).toBe(1)
      expect(autocomplete._options[0].value).toBe('1')
      expect(autocomplete._options[1].value).toBe('2')
    })

    it('should match options by string comparison even when passed number values', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        value: 1,
        options: [
          { label: 'Option 1', value: 1 },
          { label: 'Option 2', value: 2 }
        ]
      })

      expect(autocomplete._selectedOptions()).toHaveSize(1)
      expect(autocomplete._selectedOptions()[0].value).toBe('1')
      expect(autocomplete._selectedOptions()[0].label).toBe('Option 1')
    })
  })

  describe('_configAfterMerge', () => {
    it('should convert container true to document.body', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        container: true,
        options: [{ label: 'Option 1', value: '1' }]
      })

      expect(autocomplete._config.container).toBe(document.body)

      // Cleanup
      const listbox = document.body.querySelector(`#${autocomplete._uniqueId}-listbox`)
      if (listbox) {
        listbox.remove()
      }
    })

    it('should convert options string to array', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: 'one, two, three'
      })

      expect(autocomplete._options.length).toBe(3)
      expect(autocomplete._options[0].label).toBe('one')
      expect(autocomplete._options[1].label).toBe('two')
      expect(autocomplete._options[2].label).toBe('three')
    })
  })

  describe('_getOptionsFromConfig', () => {
    it('should return empty array when options is null', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: null
      })

      expect(autocomplete._options).toEqual([])
    })

    it('should return empty array without options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: null
      })

      expect(autocomplete._getOptionsFromConfig(null)).toEqual([])
    })

    it('should preserve custom option properties', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [
          {
            label: 'Option 1', value: '1', customData: 'extra', icon: 'star'
          }
        ]
      })

      expect(autocomplete._options[0].customData).toBe('extra')
      expect(autocomplete._options[0].icon).toBe('star')
    })

    it('should use label as value when value is not provided', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        options: [{ label: 'My Option' }]
      })

      expect(autocomplete._options[0].value).toBe('My Option')
      expect(autocomplete._options[0].label).toBe('My Option')
    })
  })

  describe('_isOptionDisplayed', () => {
    it('should return true for visible elements', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      const el = document.createElement('div')
      document.body.append(el)
      expect(autocomplete._isOptionDisplayed(el)).toBe(true)
      el.remove()
    })

    it('should return false for hidden elements', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, { options: [] })

      const el = document.createElement('div')
      el.setAttribute('hidden', '')
      document.body.append(el)
      expect(autocomplete._isOptionDisplayed(el)).toBe(false)
      el.remove()
    })
  })

  describe('clearSearchOnSelect option', () => {
    it('should not clear search when clearSearchOnSelect is false', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        clearSearchOnSelect: false,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete._search = 'opt'
      autocomplete._selectOption({ label: 'Option 1', value: '1' })

      expect(autocomplete._search).toBe('opt')
    })

    it('should not clear search on Enter with custom value when clearSearchOnSelect is false', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const autocompleteEl = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(autocompleteEl, {
        allowOnlyDefinedOptions: false,
        clearSearchOnSelect: false,
        options: [{ label: 'Option 1', value: '1' }]
      })

      autocomplete.show()
      autocomplete._search = 'custom'
      autocomplete._inputElement.value = 'custom'

      const keydownEvent = createEvent('keydown')
      keydownEvent.key = 'Enter'
      autocomplete._inputElement.dispatchEvent(keydownEvent)

      expect(autocomplete._search).toBe('custom')
    })
  })

  describe('options from outside and the text of the field', () => {
    const start = (config = {}) => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { cleaner: true, options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }], ...config })
      const changes = []

      element.addEventListener('change.coreui.autocomplete', event => changes.push(event.value?.value ?? null))

      return {
        autocomplete, changes, element, input: autocomplete._inputElement
      }
    }

    const type = (input, value, inputType = 'insertText') => {
      input.value = value
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }))
    }

    it('should open the full list when new options select one over the typed text', () => {
      const { autocomplete, element, input } = start()
      const searches = []

      element.addEventListener('input.coreui.autocomplete', event => searches.push(event.value))
      input.focus()
      type(input, 'a')
      searches.length = 0
      autocomplete.setOptions([{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }, { label: 'C', value: 'c', selected: true }])
      autocomplete.show()

      expect(input.value).toBe('C')
      expect(autocomplete._search).toBe('')
      expect(autocomplete._getDisplayedOptions().map(option => option.textContent)).toEqual(['A', 'B', 'C'])
      expect(searches).toEqual([])
    })

    it('should leave an external search to the page when new options select one over the typed text', () => {
      const { autocomplete, input } = start({ search: 'external' })

      input.focus()
      type(input, 'a')
      autocomplete.setOptions([{ label: 'A', value: 'a' }, { label: 'C', value: 'c', selected: true }])

      expect(input.value).toBe('C')
      expect(autocomplete._search).toBe('a')
    })

    it('should keep the selection when new options bring other values', () => {
      const { autocomplete, changes } = start({ value: 'a' })

      autocomplete.setOptions([{ label: 'C', value: 'c' }])

      expect(autocomplete._store.values()).toEqual(['a'])
      expect(changes).toEqual([])
    })

    it('should keep a given value that still waits for its option and pick it without an event', () => {
      const { autocomplete, changes, input } = start({ options: [], value: 'b' })

      autocomplete.setOptions([{ label: 'B', value: 'b' }])

      expect(autocomplete._store.values()).toEqual(['b'])
      expect(input.value).toBe('B')
      expect(changes).toEqual([])
    })

    it('should report once when new options bring a marked option after a form reset', () => {
      const { autocomplete, changes } = start()

      autocomplete._reportSeed = true
      autocomplete.setOptions([{ label: 'C', value: 'c', selected: true }])

      expect(changes).toEqual(['c'])
    })

    it('should open the panel when a late answer brings options for the typed text', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })

      input.focus()
      type(input, 'a')

      expect(autocomplete._isShown()).toBeFalse()

      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeTrue()
    })

    it('should not open again on the next answer after the late one opened the panel', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })

      input.focus()
      type(input, 'a')
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])
      autocomplete._hide(false)
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }, { label: 'Atlas', value: 'b' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should stay closed on a late answer after Escape', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })

      input.focus()
      type(input, 'a')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should stay closed and leave the focus on a late answer that comes after the user left the field', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })
      const button = document.createElement('button')
      fixtureEl.append(button)

      input.focus()
      type(input, 'a')
      button.focus()
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeFalse()
      expect(document.activeElement).toBe(button)
    })

    it('should stay closed when the user comes back after the late answer arrived elsewhere', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })
      const button = document.createElement('button')
      fixtureEl.append(button)

      input.focus()
      type(input, 'a')
      button.focus()
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])
      input.focus()
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }, { label: 'Atlas', value: 'b' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should stay closed on a later answer after the user opened and closed the panel the page refused to open', async () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })
      const refuse = event => event.preventDefault()

      autocomplete._element.addEventListener('show.coreui.autocomplete', refuse)
      input.focus()
      type(input, 'a')
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])
      autocomplete._element.removeEventListener('show.coreui.autocomplete', refuse)
      autocomplete.show()
      autocomplete.hide()
      await new Promise(resolve => {
        setTimeout(resolve, 50)
      })
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }, { label: 'Atlas', value: 'b' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should open on a late answer that finds the focus back in the field after a window switch', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })

      input.focus()
      type(input, 'a')
      input.dispatchEvent(createEvent('blur'))
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeTrue()
    })

    it('should open on a late answer that finds the focus back in the field after a round trip through the next control', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })
      const button = document.createElement('button')
      fixtureEl.append(button)

      input.focus()
      type(input, 'a')
      button.focus()
      input.focus()
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeTrue()
    })

    it('should open on a late answer after Escape that ends an IME composition', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })

      input.focus()
      type(input, 'a')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, isComposing: true }))
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeTrue()
    })

    for (const [name, init] of [['repeats', { repeat: true }], ['another listener handled', {}]]) {
      it(`should open on a late answer after an Escape that ${name}`, () => {
        const { autocomplete, input } = start({ options: [], search: 'external' })
        const handle = event => event.preventDefault()

        if (name === 'another listener handled') {
          input.addEventListener('keydown', handle)
        }

        input.focus()
        type(input, 'a')
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init }))
        input.removeEventListener('keydown', handle)
        autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

        expect(autocomplete._isShown()).toBeTrue()
      })
    }

    it('should hide on Enter over the label of a selection the late answer no longer lists in a strict field', () => {
      const { autocomplete, input } = start({ allowOnlyDefinedOptions: true, options: [{ label: 'Alpha', value: 'a' }], value: 'a' })

      input.focus()
      autocomplete.show()
      autocomplete.setOptions([{ label: 'Beta', value: 'b' }])
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      input.dispatchEvent(event)

      expect(input.value).toBe('Alpha')
      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should open on a late answer after Enter that a strict field refuses', () => {
      const { autocomplete, input } = start({ allowOnlyDefinedOptions: true, options: [], search: 'external' })

      input.focus()
      type(input, 'a')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeTrue()
    })

    it('should stay closed on a later answer after the page refused to open the panel for the late one', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })
      const refuse = event => event.preventDefault()

      autocomplete._element.addEventListener('show.coreui.autocomplete', refuse)
      input.focus()
      type(input, 'a')
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])
      autocomplete._element.removeEventListener('show.coreui.autocomplete', refuse)
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }, { label: 'Atlas', value: 'b' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should stay closed on a late answer after Enter confirmed the text', () => {
      const { autocomplete, input } = start({ clearSearchOnSelect: false, options: [], search: 'external' })

      input.focus()
      type(input, 'a')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should stay closed on a late answer after clear()', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })

      input.focus()
      type(input, 'a')
      autocomplete.clear()
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should stay closed on a late answer without the focus', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })

      type(input, 'a')
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should stay closed on an answer that follows emptying the text', () => {
      const { autocomplete, input } = start({ options: [], search: 'external' })

      input.focus()
      type(input, 'a')
      type(input, '')
      autocomplete.setOptions([{ label: 'Alpha', value: 'a' }])

      expect(autocomplete._isShown()).toBeFalse()
    })

    it('should show the cleaner for typed text when free text is allowed', () => {
      const { autocomplete, input } = start()

      expect(autocomplete._cleanerElement.style.display).toBe('none')

      type(input, 'typed')

      expect(autocomplete._cleanerElement.style.display).toBe('')
    })

    it('should keep the cleaner out of the Tab order and bring the focus back to the field', () => {
      const { autocomplete, changes, input } = start()

      input.focus()
      type(input, 'typed')

      expect(autocomplete._cleanerElement.tabIndex).toBe(-1)

      autocomplete._cleanerElement.focus()
      autocomplete._cleanerElement.click()

      expect(input.value).toBe('')
      expect(changes).toEqual([null])
      expect(document.activeElement).toBe(input)
    })

    it('should empty the field before it reports the clear', () => {
      const { autocomplete, element, input } = start()
      const seen = []

      type(input, 'typed')
      element.addEventListener('input.coreui.autocomplete', () => seen.push(input.value))
      autocomplete.clear()

      expect(seen).toEqual([''])
    })

    it('should keep the cleaner off for typed text when only defined options are allowed', () => {
      const { autocomplete, input } = start({ allowOnlyDefinedOptions: true })

      type(input, 'typed')

      expect(autocomplete._cleanerElement.style.display).toBe('none')
    })

    it('should hide the cleaner when the text is emptied by code', () => {
      const { autocomplete, input } = start()

      type(input, 'typed')
      autocomplete.clear()

      expect(autocomplete._cleanerElement.style.display).toBe('none')
    })

    it('should say that the field completes inline only with hints', () => {
      expect(start().input.getAttribute('aria-autocomplete')).toBe('list')
      expect(start({ showHints: true }).input.getAttribute('aria-autocomplete')).toBe('both')
    })

    it('should name the list by what names the field', () => {
      fixtureEl.innerHTML = '<h2 id="title">Country</h2><div class="autocomplete" aria-labelledby="title"></div>'

      const autocomplete = new Autocomplete(fixtureEl.querySelector('.autocomplete'), { options: ['Poland'] })

      autocomplete.show()

      expect(autocomplete._menu.querySelector('[role="listbox"]').getAttribute('aria-labelledby')).toBe('title')
    })

    it('should name the list by the field when the field has no aria-labelledby', () => {
      const { autocomplete, input } = start()

      autocomplete.show()

      expect(autocomplete._menu.querySelector('[role="listbox"]').getAttribute('aria-labelledby')).toBe(input.id)
    })
  })

  describe('clear event', () => {
    const start = () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { cleaner: true, options: [{ label: 'A', value: 'a' }] })
      const seen = []

      for (const name of ['change', 'clear']) {
        element.addEventListener(`${name}.coreui.autocomplete`, () => seen.push(name))
      }

      return { autocomplete, input: autocomplete._inputElement, seen }
    }

    it('should fire after change when clear() empties typed text', () => {
      const { autocomplete, input, seen } = start()

      input.value = 'typed'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      autocomplete.clear()

      expect(seen).toEqual(['change', 'clear'])
    })

    it('should fire when the cleaner empties a selection', () => {
      const { autocomplete, seen } = start()

      autocomplete.setValue('a')
      autocomplete._cleanerElement.click()

      expect(seen).toEqual(['change', 'clear'])
    })

    it('should not fire on an empty field', () => {
      const { autocomplete, seen } = start()

      autocomplete.clear()

      expect(seen).toEqual([])
    })

    it('should report only change when the user types over a selection', () => {
      const { autocomplete, input, seen } = start()

      autocomplete.setValue('a')
      input.value = 'Ax'
      input.dispatchEvent(new Event('input', { bubbles: true }))

      expect(seen).toEqual(['change'])
    })

    it('should report only change when leaving empties a field that takes only defined options', () => {
      fixtureEl.innerHTML = '<div class="autocomplete"></div>'
      const element = fixtureEl.querySelector('.autocomplete')
      const autocomplete = new Autocomplete(element, { allowOnlyDefinedOptions: true, options: [{ label: 'A', value: 'a' }] })
      const seen = []

      for (const name of ['change', 'clear']) {
        element.addEventListener(`${name}.coreui.autocomplete`, () => seen.push(name))
      }

      autocomplete._inputElement.value = 'xyz'
      autocomplete._inputElement.dispatchEvent(new Event('input', { bubbles: true }))
      autocomplete._inputElement.dispatchEvent(createEvent('blur'))

      expect(autocomplete._inputElement.value).toBe('')
      expect(seen).toEqual(['change'])
    })
  })

  describe('validation of a disabled field', () => {
    const mount = () => {
      fixtureEl.innerHTML = '<form data-coreui-validate novalidate><fieldset><div></div></fieldset></form>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const instance = new Autocomplete(fieldset.firstElementChild, { name: 'city', options: ['x'], required: true })

      fixtureEl.querySelector('form').checkValidity()

      return { fieldset, instance }
    }

    const drawing = element => ({
      ariaInvalid: Boolean(element.querySelector('[aria-invalid="true"]')),
      isInvalid: Boolean(element.querySelector('.is-invalid'))
    })

    it('should hide the reported error while a disabled fieldset leaves the field out of validation, and show it again once enabled', () => {
      const { fieldset, instance } = mount()

      expect(drawing(fieldset)).toEqual({ ariaInvalid: true, isInvalid: true })

      fieldset.disabled = true

      expect(drawing(fieldset)).toEqual({ ariaInvalid: false, isInvalid: false })

      fieldset.disabled = false

      expect(drawing(fieldset)).toEqual({ ariaInvalid: true, isInvalid: true })
      instance.dispose()
    })

    it('should hide the reported error on disable() and show it again on enable()', () => {
      const { fieldset, instance } = mount()

      instance.disable()

      expect(drawing(fieldset)).toEqual({ ariaInvalid: false, isInvalid: false })

      instance.enable()

      expect(drawing(fieldset)).toEqual({ ariaInvalid: true, isInvalid: true })
      instance.dispose()
    })
  })
})
