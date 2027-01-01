import { vi } from 'vitest'
import ChipInput from '../../src/chip-input.js'
import Chip from '../../src/chip.js'
import ChipSet from '../../src/chip-set.js'
import { updateValidationState } from '../../src/util/form-validation.js'
import { captureErrors, clearFixture, getFixture } from '../helpers/fixture.js'

describe('ChipInput', () => {
  let fixtureEl

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    clearFixture()
  })

  describe('grid', () => {
    const tick = () => new Promise(resolve => {
      setTimeout(resolve)
    })

    const start = (markup = '<span class="chip">One</span><span class="chip">Two</span>', attrs = '', config = {}) => {
      fixtureEl.innerHTML = `<form><div class="chip-input"${attrs}>${markup}</div></form>`

      const element = fixtureEl.querySelector('.chip-input')

      return { element, form: fixtureEl.querySelector('form'), chipInput: new ChipInput(element, config) }
    }

    it('should put its chips in a grid inside a host with no role, and leave the field beside it', () => {
      const { element, chipInput } = start()
      const grid = element.querySelector('.chip-input-grid')

      expect(element.hasAttribute('role')).toBeFalse()
      expect(grid.getAttribute('role')).toEqual('grid')
      expect(grid.nextElementSibling).toEqual(chipInput._input)
      expect(grid.contains(chipInput._input)).toBeFalse()

      for (const chip of element.querySelectorAll('.chip')) {
        expect(chip.getAttribute('role')).toEqual('gridcell')
        expect(chip.parentElement.getAttribute('role')).toEqual('row')
        expect(chip.parentElement.parentElement).toEqual(grid)
      }
    })

    it('should give a grid with nothing to focus no role and no name', () => {
      const { element } = start('', ' aria-label="Skills"')
      const grid = element.querySelector('.chip-input-grid')

      expect(grid.hasAttribute('role')).toBeFalse()
    })

    it('should give the grid its role when the first chip arrives', () => {
      const { element, chipInput } = start('')
      const grid = element.querySelector('.chip-input-grid')

      chipInput.add('One')

      expect(grid.getAttribute('role')).toEqual('grid')
      expect(grid.querySelector('.chip-row .chip')).not.toBeNull()
    })

    it('should keep the chips of a read-only input out of the grid roles and the focus order', () => {
      const { element } = start(undefined, '', { readonly: true })
      const chip = element.querySelector('.chip')

      expect(element.querySelector('.chip-input-grid').hasAttribute('role')).toBeFalse()
      expect(chip.hasAttribute('role')).toBeFalse()
      expect(chip.hasAttribute('tabindex')).toBeFalse()
    })

    it('should put back a removed chip inside the grid on a reset', async () => {
      const { element, form, chipInput } = start(undefined, '', { name: 'tags' })
      const grid = element.querySelector('.chip-input-grid')
      const [one, two] = element.querySelectorAll('.chip')
      const removals = []

      chipInput.remove('One')
      chipInput.add('Three')
      element.addEventListener('remove.coreui.chip-input', event => removals.push(event.value))
      form.reset()
      await tick()

      expect(removals).toEqual([])

      expect([...element.querySelectorAll('.chip')]).toEqual([one, two])
      expect(one.parentElement.parentElement).toEqual(grid)
      expect(one.parentElement.getAttribute('role')).toEqual('row')
      expect(grid.querySelectorAll('.chip-row')).toHaveSize(2)
      expect([...new FormData(form).entries()]).toEqual([['tags', 'One'], ['tags', 'Two']])
    })

    it('should leave one tab stop after a reset takes away the focused chip', async () => {
      const { element, form, chipInput } = start()
      const tabStops = () => [...element.querySelectorAll('.chip')].filter(chip => chip.getAttribute('tabindex') === '0')

      chipInput.add('Three')
      element.querySelectorAll('.chip')[2].focus()
      form.reset()
      await tick()

      expect(tabStops()).toEqual([element.querySelector('.chip')])
      expect(document.activeElement).toEqual(chipInput._input)
    })

    it('should keep the tab stop through a reset that puts back a removed chip', async () => {
      const { element, form } = start('<span class="chip">One</span><span class="chip">Two</span><span class="chip">Three</span>')
      const [, two, three] = element.querySelectorAll('.chip')
      const tabStops = () => [...element.querySelectorAll('.chip')].filter(chip => chip.getAttribute('tabindex') === '0')

      two.focus()
      two.querySelector('.chip-remove').click()
      form.reset()
      await tick()

      expect(two.isConnected).toBeTrue()
      expect(tabStops()).toEqual([three])
      expect(document.activeElement).toEqual(three)
    })

    it('should take a start chip back from the set it moved to on a reset', async () => {
      const { element, form } = start(undefined, '', { name: 'tags' })
      fixtureEl.insertAdjacentHTML('beforeend', '<div class="chip-set" id="other"></div>')
      const other = new ChipSet('#other', { removable: true, unique: true })
      const one = element.querySelector('.chip')
      const changes = []

      other.add(one)
      fixtureEl.querySelector('#other').addEventListener('change.coreui.chip-set', event => changes.push(event.value))
      form.reset()
      await tick()

      expect(one.closest('.chip-input')).toEqual(element)
      expect(other.getValues()).toEqual([])
      expect(changes).toEqual([[]])
      expect(fixtureEl.querySelectorAll('#other .chip-row')).toHaveSize(0)
      expect(other.add(one)).toEqual(one)
    })

    it('should keep its chips when another set adds one while it is read-only', () => {
      const { element, chipInput } = start(undefined, '', { name: 'tags', readonly: true })
      fixtureEl.insertAdjacentHTML('beforeend', '<div class="chip-set" id="other"></div>')
      const other = new ChipSet('#other')
      const one = element.querySelector('.chip')

      expect(other.add(one)).toBeNull()
      expect(one.closest('.chip-input')).toEqual(element)
      expect(chipInput.getValues()).toEqual(['One', 'Two'])
      expect(other.getValues()).toEqual([])
    })

    it('should give the grid back to its chips on dispose', () => {
      const { element, chipInput } = start()
      const [one] = element.querySelectorAll('.chip')

      chipInput.dispose()

      expect(element.querySelector('.chip-input-grid')).toBeNull()
      expect(one.parentElement).toEqual(element)
      expect(element.querySelector('.chip-row')).toBeNull()
    })

    it('should name the grid with the name of the host, which comes back on dispose', () => {
      const { element, chipInput } = start(undefined, ' aria-label="Skills"')
      const grid = element.querySelector('.chip-input-grid')

      expect(grid.getAttribute('aria-label')).toEqual('Skills')
      expect(element.hasAttribute('aria-label')).toBeFalse()
      expect(chipInput._input.getAttribute('aria-label')).toEqual('Skills')

      chipInput.dispose()

      expect(element.getAttribute('aria-label')).toEqual('Skills')
    })

    it('should name a new instance after dispose with the same name', () => {
      const { element, chipInput } = start(undefined, ' aria-labelledby="heading"')

      chipInput.dispose()

      const next = new ChipInput(element)

      expect(element.querySelector('.chip-input-grid').getAttribute('aria-labelledby')).toEqual('heading')
      expect(next._input.getAttribute('aria-labelledby')).toEqual('heading')
    })

    it('should name the grid with its visible label', () => {
      const { element } = start('<label class="chip-input-label">Skills</label><span class="chip">One</span>')
      const label = element.querySelector('.chip-input-label')

      expect(label.id).not.toEqual('')
      expect(element.querySelector('.chip-input-grid').getAttribute('aria-labelledby')).toEqual(label.id)
    })

    it('should not copy the name of the host onto a field of the page', () => {
      const { element } = start('<span class="chip">Vue</span><input type="text" id="own" class="chip-input-field">', ' aria-label="Skills"')

      expect(element.querySelector('#own').hasAttribute('aria-label')).toBeFalse()
      expect(element.querySelector('.chip-input-grid').getAttribute('aria-label')).toEqual('Skills')
    })

    it('should ignore the selection attributes of a chip', () => {
      const { element } = start('<span class="chip" data-coreui-selectable="true" data-coreui-filter="true" data-coreui-selected="true">One</span>')
      const chip = element.querySelector('.chip')

      chip.click()

      expect(chip.classList.contains('active')).toBeFalse()
      expect(chip.hasAttribute('aria-pressed')).toBeFalse()
      expect(chip.querySelector('.chip-check')).toBeNull()
    })

    it('should not offer selection', () => {
      const { chipInput } = start()

      expect(chipInput.getSelectedValues).toBeUndefined()
      expect(chipInput.selectAll).toBeUndefined()
      expect(chipInput.removeSelected).toBeUndefined()
    })
  })

  describe('form payload', () => {
    it('should tie a text field written by the page to the form, and keep the form it names without the option', () => {
      fixtureEl.innerHTML = '<form id="written"></form><form id="given"></form><div class="chip-input"><input type="text" class="chip-input-field" form="written"></div>'
      const element = fixtureEl.querySelector('.chip-input')
      const input = fixtureEl.querySelector('.chip-input-field')
      const written = new ChipInput(element)

      expect(input.form.id).toBe('written')

      written.dispose()
      // eslint-disable-next-line no-new
      new ChipInput(element, { form: 'given', name: 'tags' })

      expect([...fixtureEl.querySelector('#given').elements].map(({ tagName }) => tagName).toSorted()).toEqual(['INPUT', 'SELECT'])
    })

    it('should not submit a field the page did not name', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="chip-input"></div></form>'
      const chipInputEl = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(chipInputEl)

      chipInput.add('one')

      expect(chipInput._valueField.hasAttribute('name')).toBeFalse()
      expect([...new FormData(fixtureEl.querySelector('#form')).keys()]).toEqual([])
    })

    it('should take back the field it built when disposed', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><label class="chip-input-label">Skills</label></div>'
      const chipInputEl = fixtureEl.querySelector('.chip-input')
      const label = chipInputEl.querySelector('.chip-input-label')

      new ChipInput(chipInputEl, { name: 'tags' }).dispose()

      expect(chipInputEl.querySelector('.chip-input-field')).toBeNull()
      expect(label.hasAttribute('for')).toBeFalse()
    })

    it('should keep the for a label had on dispose', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><label class="chip-input-label" for="skills">Skills</label></div>'
      const label = fixtureEl.querySelector('.chip-input-label')

      new ChipInput(fixtureEl.querySelector('.chip-input')).dispose()

      expect(label.getAttribute('for')).toEqual('skills')
    })

    it('should keep a field the page wrote', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><input type="text" class="chip-input-field"></div>'
      const chipInputEl = fixtureEl.querySelector('.chip-input')

      new ChipInput(chipInputEl).dispose()

      expect(chipInputEl.querySelector('.chip-input-field')).not.toBeNull()
    })

    it('should leave no value field behind when disposed', () => {
      fixtureEl.innerHTML = '<div class="chip-input"></div>'
      const chipInputEl = fixtureEl.querySelector('.chip-input')

      new ChipInput(chipInputEl, { id: 'tags-field' }).dispose()
      // eslint-disable-next-line no-new
      new ChipInput(chipInputEl, { id: 'tags-field' })

      expect(chipInputEl.querySelectorAll('#tags-field').length).toEqual(1)
    })

    it('should submit the values under the configured name', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="chip-input"></div></form>'
      const chipInputEl = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(chipInputEl, { name: 'tags' })

      chipInput.add('one')
      chipInput.add('two')

      expect([...new FormData(fixtureEl.querySelector('#form')).entries()]).toEqual([['tags', 'one'], ['tags', 'two']])
    })

    it('should submit a chip with a comma in it as one value', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="chip-input"></div></form>'
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { name: 'names', separator: ';' })

      chipInput.add('Smith, John')
      chipInput.add('Doe')

      expect(new FormData(fixtureEl.querySelector('#form')).getAll('names')).toEqual(['Smith, John', 'Doe'])
    })

    it('should submit a repeated chip of the markup once per chip', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="chip-input"><span class="chip">a</span><span class="chip">a</span></div></form>'
      // eslint-disable-next-line no-new
      new ChipInput(fixtureEl.querySelector('.chip-input'), { name: 'tags' })

      expect(new FormData(fixtureEl.querySelector('#form')).getAll('tags')).toEqual(['a', 'a'])
    })

    it('should take the clicked chip out of the values when an earlier one repeats it', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="chip-input"><span class="chip">a</span><span class="chip">b</span><span class="chip">a</span></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { name: 'tags' })

      element.querySelectorAll('.chip-remove')[2].click()

      expect(chipInput.getValues()).toEqual(['a', 'b'])
      expect(new FormData(fixtureEl.querySelector('#form')).getAll('tags')).toEqual(['a', 'b'])
    })

    it('should submit no entry without chips', () => {
      fixtureEl.innerHTML = '<form id="form"><div class="chip-input"></div></form>'
      // eslint-disable-next-line no-new
      new ChipInput(fixtureEl.querySelector('.chip-input'), { name: 'names' })

      expect(new FormData(fixtureEl.querySelector('#form')).has('names')).toBeFalse()
    })
  })

  describe('the frame', () => {
    it('should take the frame class itself', () => {
      fixtureEl.innerHTML = '<div class="chip-input"></div>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element) // eslint-disable-line no-unused-vars

      expect(element.classList.contains('form-control-group')).toBe(true)
    })

    it('should leave a class the author wrote', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element)

      chipInput.dispose()

      expect(element.classList.contains('form-control-group')).toBe(true)
    })
  })

  describe('validation', () => {
    const tick = () => new Promise(resolve => {
      setTimeout(resolve)
    })

    it('should write aria-invalid on the text field of the page over its markup and take it off on dispose', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><input type="text" class="chip-input-field" aria-invalid="spelling"></div></form>'
      const input = fixtureEl.querySelector('input')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { validationState: 'invalid' })

      expect(input.getAttribute('aria-invalid')).toBe('true')

      chipInput.dispose()

      expect(input.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should block the submit while it is required and holds no chip, and tell the text field it is required', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const form = fixtureEl.querySelector('form')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { required: true })

      expect(form.checkValidity()).toBeFalse()
      expect(chipInput._valueField.validity.valueMissing).toBeTrue()
      expect(chipInput._input.getAttribute('aria-required')).toBe('true')

      chipInput.add('one')

      expect(form.checkValidity()).toBeTrue()
    })

    it('should show a given state on the frame and the text field with its message, let the form submit, and take it off on dispose', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input" data-coreui-validation-state="invalid"><input type="text" class="chip-input-field" aria-describedby="hint"></div><div id="hint">Up to five.</div><div class="invalid-feedback">Pick a tag.</div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('.chip-input')
      const feedback = fixtureEl.querySelector('.invalid-feedback')
      const chipInput = new ChipInput(element)
      const input = chipInput._input

      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(input.getAttribute('aria-describedby')).toBe(`hint ${feedback.id}`)
      expect(form.checkValidity()).toBeTrue()

      chipInput.dispose()

      expect(element.classList.contains('is-invalid')).toBeFalse()
      expect(input.hasAttribute('aria-invalid')).toBeFalse()
      expect(input.getAttribute('aria-describedby')).toBe('hint')
      expect(form.checkValidity()).toBeTrue()
    })

    it('should take no state from an undefined option, and none from invalid or valid', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { validationState: undefined, invalid: true })

      expect(element.classList.contains('is-invalid')).toBeFalse()

      chipInput.setValidationState('valid')

      expect(element.classList.contains('is-valid')).toBeTrue()

      chipInput.setValidationState(undefined)

      expect(element.classList.contains('is-valid')).toBeFalse()
      expect(element.classList.contains('is-invalid')).toBeFalse()

      chipInput.dispose()
      // eslint-disable-next-line no-new
      new ChipInput(element, { valid: true })

      expect(element.classList.contains('is-valid')).toBeFalse()
    })

    it('should change only the state with setValidationState, and withdraw a state the markup gave with null', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input" data-coreui-validation-state="invalid"></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { placeholder: 'Tags' })
      const input = chipInput._input

      chipInput.setValidationState('valid')

      expect(element.classList.contains('is-valid')).toBeTrue()
      expect(element.classList.contains('is-invalid')).toBeFalse()
      expect(input.hasAttribute('aria-invalid')).toBeFalse()
      expect(chipInput._input).toBe(input)
      expect(input.placeholder).toBe('Tags')

      chipInput.setValidationState(null)
      chipInput.dispose()

      expect(element.classList.contains('is-valid')).toBeFalse()
      expect(element.classList.contains('is-invalid')).toBeFalse()
    })

    it('should not expose setConfig', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'))

      expect(typeof chipInput.setConfig).toEqual('undefined')
      chipInput.dispose()
    })

    it.each([
      ['Enter in the text field', chipInput => {
        chipInput._input.value = 'two'
        chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      }],
      ['a typed separator', chipInput => {
        chipInput._input.value = 'two,'
        chipInput._input.dispatchEvent(new Event('input', { bubbles: true }))
      }],
      ['a paste with separators', chipInput => {
        const clipboardData = new DataTransfer()
        clipboardData.setData('text', 'two,three')
        chipInput._input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
      }],
      ['the remove button of a chip', chipInput => chipInput._element.querySelector('.chip-remove').click()],
      ['Backspace on a chip', chipInput => chipInput._element.querySelector('.chip').dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }))]
    ])('should keep a given state through %s', (_, act) => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">one</span></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { validationState: 'invalid' })

      act(chipInput)

      expect(chipInput.getValues()).not.toEqual(['one'])
      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(chipInput._input.getAttribute('aria-invalid')).toBe('true')
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should keep a given state through changes made from code and through user actions that change nothing', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">one</span></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { validationState: 'invalid' })
      const enter = value => {
        chipInput._input.value = value
        chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      }

      chipInput.add('two')
      chipInput.remove('one')
      enter('two')
      element.addEventListener('add.coreui.chip-input', event => event.preventDefault(), { once: true })
      enter('three')
      chipInput.clear()

      expect(chipInput.getValues()).toEqual([])
      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(chipInput._input.getAttribute('aria-invalid')).toBe('true')
    })

    it('should keep the state at change.coreui.chip-input and drop it at once when the page clears it there', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { validationState: 'invalid' })
      const seen = []

      element.addEventListener('change.coreui.chip-input', () => {
        seen.push([chipInput._valueField.value, element.classList.contains('is-invalid')])

        if (seen.length === 1) {
          chipInput.setValidationState(null)
          seen.push(element.classList.contains('is-invalid'))
        }
      })
      chipInput._input.value = 'one,two,'
      chipInput._input.dispatchEvent(new Event('input', { bubbles: true }))

      expect(seen.slice(0, 2)).toEqual([['one', true], false])
      expect(chipInput.getValues()).toEqual(['one', 'two'])
      expect(element.classList.contains('is-invalid')).toBeFalse()
      expect(chipInput._input.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should send input and change from the value field when the chips change', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const form = fixtureEl.querySelector('form')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'))
      const events = []

      form.addEventListener('input', event => events.push(['input', event.target.value]))
      form.addEventListener('change', event => events.push(['change', event.target.value]))
      chipInput.add('one')
      chipInput.add('one')

      expect(events).toEqual([['input', 'one'], ['change', 'one']])
    })

    it('should show what a validation reports in a form with data-coreui-validate until the value is valid', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate><div class="chip-input"></div><div class="invalid-feedback">Add a tag.</div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { required: true })

      fixtureEl.querySelector('form').checkValidity()

      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(chipInput._input.getAttribute('aria-invalid')).toBe('true')
      expect(chipInput._input.getAttribute('aria-describedby')).toBe(fixtureEl.querySelector('.invalid-feedback').id)

      chipInput.add('one')

      expect(element.classList.contains('is-invalid')).toBeFalse()
      expect(chipInput._input.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should leave its fields to itself when the form marks the controls', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate="valid"><div class="chip-input"></div></form>'
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { required: true })

      chipInput.add('one')
      updateValidationState(fixtureEl.querySelector('form'), new WeakMap())

      expect(chipInput._input.classList.contains('is-valid')).toBeFalse()
      expect(chipInput._valueField.classList.contains('is-valid')).toBeFalse()
    })

    it.each([
      ['after the frame', '<form><div class="form-field"><div class="chip-input"></div><div class="form-text">Up to five.</div><div class="invalid-feedback">Add a tag.</div></div></form>'],
      ['before the frame in the field', '<form><div class="form-field"><div class="invalid-feedback">Add a tag.</div><div class="chip-input"></div></div></form>'],
      ['named on the chip input', '<form><div class="chip-input" data-coreui-invalid-feedback="named"></div><p><span id="named" class="invalid-feedback">Add a tag.</span></p></form>']
    ])('should link the message %s', (_, html) => {
      fixtureEl.innerHTML = html
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { validationState: 'invalid' })
      const feedback = fixtureEl.querySelector('.invalid-feedback')

      expect(chipInput._input.getAttribute('aria-describedby')).toBe(feedback.id)
    })

    it('should hand the focus the value field gets to the text field', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { required: true })

      chipInput._valueField.focus()

      expect(document.activeElement).toBe(chipInput._input)
    })

    it('should put back the chips it started with on a native reset, the same elements', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">one</span><span class="chip">two</span></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { name: 'tags' })
      const [one, two] = element.querySelectorAll('.chip')

      chipInput.remove('one')
      chipInput.add('three')
      form.reset()
      await tick()

      expect(chipInput.getValues()).toEqual(['one', 'two'])
      expect([...element.querySelectorAll('.chip')]).toEqual([one, two])
      expect(one.querySelector('.chip-remove')).not.toBeNull()
      expect([...new FormData(form).entries()]).toEqual([['tags', 'one'], ['tags', 'two']])

      one.querySelector('.chip-remove').click()

      expect(chipInput.getValues()).toEqual(['two'])
    })

    it.each([['before the reset', 'before'], ['in a reset listener', 'listener'], ['right after form.reset()', 'after']])('should keep a state given %s through a native reset', async (_, when) => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element)
      const giveState = () => chipInput.setValidationState('invalid')

      if (when === 'before') {
        giveState()
      } else if (when === 'listener') {
        form.addEventListener('reset', giveState)
      }

      form.reset()

      if (when === 'after') {
        giveState()
      }

      await tick()

      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(chipInput._input.getAttribute('aria-invalid')).toBe('true')
    })

    it('should report a reset that brings back a chip with a comma in place of two chips with the same text', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">a,b</span></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { name: 'tags', separator: ';' })
      const changes = []

      chipInput.remove('a,b')
      chipInput.add('a')
      chipInput.add('b')
      element.addEventListener('change.coreui.chip-input', event => changes.push(event.value))
      form.reset()
      await tick()

      expect(chipInput.getValues()).toEqual(['a,b'])
      expect(new FormData(form).getAll('tags')).toEqual(['a,b'])
      expect(changes).toEqual([['a,b']])
    })

    it.each([['<span class="chip">one</span>', ['one']], ['', []]])('should put its start chips back in the form after a native reset (start %s)', async (chips, data) => {
      fixtureEl.innerHTML = `<form><div class="chip-input">${chips}</div></form>`
      const form = fixtureEl.querySelector('form')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { name: 'tags', required: true })

      chipInput.add('two')
      form.reset()
      await tick()

      expect(new FormData(form).getAll('tags')).toEqual(data)
      expect(form.checkValidity()).toBe(data.length > 0)
    })

    it('should send input and change from the value field on a native reset that changes the chips', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">one</span></div></form>'
      const form = fixtureEl.querySelector('form')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { name: 'tags' })
      const events = []

      chipInput.add('two')
      form.addEventListener('input', event => events.push([event.type, event.target.tagName]))
      form.addEventListener('change', event => events.push([event.type, event.target.tagName]))
      form.reset()
      await tick()

      expect(events).toEqual([['input', 'SELECT'], ['change', 'SELECT']])
    })

    it('should leave an empty start chip out of the form through a native reset', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip"></span></div></form>'
      const form = fixtureEl.querySelector('form')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { name: 'tags', required: true })

      form.reset()
      await tick()

      expect(new FormData(form).getAll('tags')).toEqual([])
      expect(form.checkValidity()).toBeFalse()

      chipInput.add('x')

      expect(new FormData(form).getAll('tags')).toEqual(['x'])
    })

    it('should put back repeated start chips on a native reset', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">a</span><span class="chip">a</span></div></form>'
      const form = fixtureEl.querySelector('form')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { name: 'tags' })

      chipInput.add('x')
      form.reset()
      await tick()

      expect(new FormData(form).getAll('tags')).toEqual(['a', 'a'])
    })

    it('should write the chips it restores into the value field and report the change, also after a change from code in the same task', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">one</span><span class="chip">two</span></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { name: 'tags' })
      const changes = []

      chipInput.add('three')
      element.addEventListener('change.coreui.chip-input', event => changes.push(event.value))
      form.reset()
      chipInput.clear()
      changes.length = 0
      await tick()

      expect(chipInput.getValues()).toEqual(['one', 'two'])
      expect(new FormData(form).getAll('tags')).toEqual(['one', 'two'])
      expect(changes).toEqual([['one', 'two']])
    })

    it('should keep the focus on a chip the reset leaves, and move it to the text field from a chip it takes', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">one</span></div></form>'
      const form = fixtureEl.querySelector('form')
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'))
      const one = fixtureEl.querySelector('.chip')

      one.focus()
      form.reset()
      await tick()

      expect(document.activeElement).toBe(one)

      chipInput.add('two')
      fixtureEl.querySelectorAll('.chip')[1].focus()
      form.reset()
      await tick()

      expect(document.activeElement).toBe(chipInput._input)
    })

    it('should keep a given state through a removal from code, also when a listener removes another chip meanwhile', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">one</span><span class="chip">two</span></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { validationState: 'invalid' })

      element.addEventListener('remove.coreui.chip-input', event => {
        if (event.value === 'one') {
          chipInput.remove('two')
        }
      })
      chipInput.remove('one')

      expect(chipInput.getValues()).toEqual([])
      expect(element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should keep a given state and send nothing from the value field when a removed chip carried no value', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip"></span><span class="chip">one</span></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { validationState: 'invalid' })
      const events = []

      form.addEventListener('change', event => events.push(event.target))
      element.querySelector('.chip-remove').click()

      expect(chipInput.getValues()).toEqual(['one'])
      expect(events).toEqual([])
      expect(element.classList.contains('is-invalid')).toBeTrue()
    })

    it('should take back on dispose the state class it added, and leave the chips to a later reset', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">one</span><input type="text" class="chip-input-field"></div></form>'
      const form = fixtureEl.querySelector('form')
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { required: true, validationState: 'invalid' })

      chipInput.remove('one')
      chipInput.dispose()

      expect(element.classList.contains('is-invalid')).toBeFalse()

      form.reset()
      await tick()

      expect(element.querySelectorAll('.chip').length).toBe(0)
    })

    it.each([['disabled', 'disabled'], ['read-only', 'readonly']])('should not block the submit while %s', (_, option) => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { [option]: true, required: true, validationState: 'invalid' })

      expect(chipInput._valueField.willValidate && chipInput._valueField.required).toBeFalse()
      expect(fixtureEl.querySelector('form').checkValidity()).toBeTrue()
    })

    it('should draw a given state without a value field in the controlled mode', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { create: false, required: true, validationState: 'invalid' })

      expect(element.querySelector('select')).toBeNull()
      expect(element.classList.contains('is-invalid')).toBeTrue()
      expect(chipInput._input.getAttribute('aria-invalid')).toBe('true')
      expect(chipInput._input.hasAttribute('aria-required')).toBeFalse()
    })
  })

  it('should take care of element either passed as a CSS selector or DOM element', () => {
    fixtureEl.innerHTML = '<div class="form-control-group chip-input" data-coreui-chip-input="true"></div>'

    const el = fixtureEl.querySelector('.chip-input')
    const bySelector = new ChipInput('.chip-input')
    expect(bySelector._element).toEqual(el)

    const byElement = new ChipInput(el)
    expect(byElement._element).toEqual(el)
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(ChipInput.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(ChipInput.DATA_KEY).toEqual('coreui.chip-input')
    })
  })

  describe('Default', () => {
    it('should return default configuration', () => {
      expect(ChipInput.Default).toEqual(jasmine.objectContaining({
        createOnBlur: true,
        disabled: false,
        readonly: false,
        removable: true,
        separator: ','
      }))
    })
  })

  describe('DefaultType', () => {
    it('should return default type configuration', () => {
      expect(ChipInput.DefaultType).toEqual(jasmine.objectContaining({
        disabled: 'boolean',
        readonly: 'boolean',
        removable: 'boolean'
      }))
    })
  })

  describe('constructor', () => {
    it('should create an input element when none exists', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      // eslint-disable-next-line no-new
      new ChipInput(el)

      expect(el.querySelector('input[type="text"]')).not.toBeNull()
    })

    it('should add the chip-input class when the markup leaves it out', () => {
      fixtureEl.innerHTML = '<div class="form-control-group"></div>'

      const el = fixtureEl.querySelector('div')
      // eslint-disable-next-line no-new
      new ChipInput(el)

      expect(el).toHaveClass('chip-input')
    })

    it('should use existing input element', () => {
      fixtureEl.innerHTML = [
        '<div class="form-control-group chip-input">',
        '  <input type="text" class="chip-input-field" id="my-input">',
        '</div>'
      ].join('')

      const el = fixtureEl.querySelector('.chip-input')
      const existingInput = el.querySelector('input')
      const chipInput = new ChipInput(el)

      expect(chipInput._input).toEqual(existingInput)
    })

    it('should create a value field for form submission that the browser validates', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      // eslint-disable-next-line no-new
      new ChipInput(el)

      const field = el.querySelector('select')

      expect(field).not.toBeNull()
      expect(field.willValidate).toBeTrue()
      expect(field.getAttribute('aria-hidden')).toBe('true')
      expect(field.tabIndex).toBe(-1)
      expect(el.querySelector('input[type="hidden"]')).toBeNull()
    })

    it('should use custom name on the value field', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      // eslint-disable-next-line no-new
      new ChipInput(el, { name: 'my-tags' })

      expect(el.querySelector('select').name).toEqual('my-tags')
    })

    it('should use custom id on the value field', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      // eslint-disable-next-line no-new
      new ChipInput(el, { id: 'my-id' })

      expect(el.querySelector('select').id).toEqual('my-id')
    })

    it('should initialize as disabled via config', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { disabled: true })

      expect(chipInput._disabled).toBeTrue()
      expect(el).toHaveClass('disabled')
      expect(el.querySelector('input[type="text"]').disabled).toBeTrue()
    })

    it('should disable a single chip that carries data-coreui-disabled, and every chip while the input is disabled', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><span class="chip" data-coreui-disabled="true">Locked</span><span class="chip">Free</span></div>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { removable: true })
      const [locked, free] = el.querySelectorAll('.chip')

      expect(Chip.getInstance(locked)._disabled).toBeTrue()
      expect(locked.querySelector('.chip-remove')).toBeNull()
      expect(Chip.getInstance(free)._disabled).toBeFalse()

      chipInput.dispose()

      fixtureEl.innerHTML = '<div class="chip-input"><span class="chip" data-coreui-disabled="false">Free</span></div>'
      const disabledInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { disabled: true })

      expect(Chip.getInstance(fixtureEl.querySelector('.chip'))._disabled).toBeTrue()

      disabledInput.dispose()
    })

    it('should leave its state to the next instance, which writes it from its own options', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><input type="text" class="chip-input-field"></div>'
      const el = fixtureEl.querySelector('.chip-input')
      const input = el.querySelector('input')

      new ChipInput(el, { disabled: true, readonly: true, required: true }).dispose()
      // eslint-disable-next-line no-new
      new ChipInput(el)

      expect(input.disabled).toBeFalse()
      expect(input.readOnly).toBeFalse()
      expect(input.hasAttribute('aria-required')).toBeFalse()
      expect(el.classList.contains('disabled')).toBeFalse()

      ChipInput.getInstance(el).dispose()
      new ChipInput(el, { required: true }).dispose()
      // eslint-disable-next-line no-new
      new ChipInput(el, { create: false, required: true })

      expect(input.hasAttribute('aria-required')).toBeFalse()
    })
    it('should leave the disabled state to the option, not a class in the markup', () => {
      fixtureEl.innerHTML = '<div class="chip-input disabled"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      expect(chipInput._disabled).toBeFalse()
      expect(el.classList.contains('disabled')).toBeFalse()
    })

    it('should initialize as readonly via config', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      // eslint-disable-next-line no-new
      new ChipInput(el, { readonly: true })

      expect(el.querySelector('input[type="text"]').readOnly).toBeTrue()
    })

    it('should set placeholder on text input', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      // eslint-disable-next-line no-new
      new ChipInput(el, { placeholder: 'Add tag...' })

      expect(el.querySelector('input[type="text"]').placeholder).toEqual('Add tag...')
    })

    it('should initialize existing chips', () => {
      fixtureEl.innerHTML = [
        '<div class="form-control-group chip-input">',
        '  <span class="chip">First</span>',
        '  <span class="chip">Second</span>',
        '</div>'
      ].join('')

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      expect(chipInput.getValues()).toEqual(['First', 'Second'])
    })

    it('should not set aria attributes on the container element', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      // eslint-disable-next-line no-new
      new ChipInput(el)

      expect(el.getAttribute('aria-disabled')).toBeNull()
      expect(el.getAttribute('aria-readonly')).toBeNull()
    })

    it('should not stamp a role on the container and announce added chips', async () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })

      for (const announcer of document.querySelectorAll('[data-coreui-live-announcer]')) {
        announcer.remove()
      }

      try {
        await Promise.resolve()
        chipInput.add('News')
        await Promise.resolve()
        vi.advanceTimersByTime(100)
        chipInput.remove('News')
        await Promise.resolve()
        vi.advanceTimersByTime(100)

        expect(el.hasAttribute('role')).toBe(false)
        expect([...document.querySelectorAll('[data-coreui-live-announcer] [aria-live="polite"] > *')].map(message => message.textContent)).toEqual(['News added', 'News removed'])
      } finally {
        vi.useRealTimers()
      }
    })

    it('should set label for attribute when label has no for', () => {
      fixtureEl.innerHTML = [
        '<div class="form-control-group chip-input">',
        '  <label class="chip-input-label">Tags</label>',
        '</div>'
      ].join('')

      const el = fixtureEl.querySelector('.chip-input')
      // eslint-disable-next-line no-new
      new ChipInput(el)

      const label = el.querySelector('.chip-input-label')
      const input = el.querySelector('input[type="text"]')
      expect(label.getAttribute('for')).toEqual(input.id)
    })
  })

  describe('add', () => {
    it('should add a chip with the given value', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')

      expect(chipInput.getValues()).toEqual(['JavaScript'])
      expect(el.querySelector('.chip')).not.toBeNull()
    })

    it('should return the created chip element', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      const chip = chipInput.add('JavaScript')

      expect(chip).not.toBeNull()
      expect(chip.classList.contains('chip')).toBeTrue()
    })

    it('should name the remove button after the chip text, not its value', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"><span class="chip" data-coreui-chip-value="pl">Poland</span></div>'

      // eslint-disable-next-line no-new
      new ChipInput(fixtureEl.querySelector('.chip-input'))

      expect(fixtureEl.querySelector('.chip-remove').getAttribute('aria-label')).toBe('Remove Poland')
    })

    it.each([
      ['a {label} template', 'Usuń „{label}”', 'Usuń „JavaScript”'],
      ['a function', label => `${label} entfernen`, 'JavaScript entfernen']
    ])('should name the remove button with %s', (_, ariaRemoveLabel, expected) => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { ariaRemoveLabel })

      expect(chipInput.add('JavaScript').querySelector('.chip-remove').getAttribute('aria-label')).toBe(expected)
    })

    it('should name the remove button with ariaRemoveLabel followed by the chip text', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input" id="plain"></div>' +
        '<div class="form-control-group chip-input" id="custom" data-coreui-aria-remove-label="Usuń"></div>'

      const plain = new ChipInput(fixtureEl.querySelector('#plain'))
      const custom = new ChipInput(fixtureEl.querySelector('#custom'))

      expect(plain.add('JavaScript').querySelector('.chip-remove').getAttribute('aria-label')).toBe('Remove JavaScript')
      expect(plain.add('a$&b').querySelector('.chip-remove').getAttribute('aria-label')).toBe('Remove a$&b')
      expect(custom.add('JavaScript').querySelector('.chip-remove').getAttribute('aria-label')).toBe('Usuń JavaScript')
      expect(custom.add('TypeScript').querySelector('.chip-remove').getAttribute('aria-label')).toBe('Usuń TypeScript')

      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'
      const bare = new ChipInput(fixtureEl.querySelector('.chip-input'), { ariaRemoveLabel: '' })

      expect(bare.add('JavaScript').querySelector('.chip-remove').getAttribute('aria-label')).toBe('JavaScript')
    })

    it('should trim whitespace from value', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('  JavaScript  ')

      expect(chipInput.getValues()).toEqual(['JavaScript'])
    })

    it('should not add empty value', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      const result = chipInput.add('   ')

      expect(result).toBeNull()
      expect(chipInput.getValues()).toEqual([])
    })

    it('should not add duplicate values', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      const result = chipInput.add('JavaScript')

      expect(result).toBeNull()
      expect(chipInput.getValues()).toEqual(['JavaScript'])
    })

    it('should not add duplicate values when the page sets the unique option of the chip set', () => {
      fixtureEl.innerHTML = '<div class="chip-input" data-coreui-unique="false"></div>'

      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'), { unique: false })

      chipInput.add('a')

      expect(chipInput.add('a')).toBeNull()
      expect(chipInput.getValues()).toEqual(['a'])
    })

    it('should not add when disabled', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { disabled: true })

      const result = chipInput.add('JavaScript')

      expect(result).toBeNull()
      expect(chipInput.getValues()).toEqual([])
    })

    it('should not add when readonly', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { readonly: true })

      const result = chipInput.add('JavaScript')

      expect(result).toBeNull()
      expect(chipInput.getValues()).toEqual([])
    })

    it('should not add more chips than maxChips allows', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { maxChips: 2 })

      chipInput.add('First')
      chipInput.add('Second')
      const result = chipInput.add('Third')

      expect(result).toBeNull()
      expect(chipInput.getValues()).toEqual(['First', 'Second'])
    })

    it('should trigger add event', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

        const el = fixtureEl.querySelector('.chip-input')
        const chipInput = new ChipInput(el)

        el.addEventListener('add.coreui.chip-input', event => {
          expect(event.value).toEqual('JavaScript')
          resolve()
        })

        chipInput.add('JavaScript')
      })
    })

    it('should trigger change event after adding', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

        const el = fixtureEl.querySelector('.chip-input')
        const chipInput = new ChipInput(el)

        el.addEventListener('change.coreui.chip-input', event => {
          expect(event.value).toEqual(['JavaScript'])
          resolve()
        })

        chipInput.add('JavaScript')
      })
    })

    it('should trigger change event after removing', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

        const el = fixtureEl.querySelector('.chip-input')
        const chipInput = new ChipInput(el)

        chipInput.add('JavaScript')
        chipInput.add('TypeScript')

        el.addEventListener('change.coreui.chip-input', event => {
          expect(event.value).toEqual(['JavaScript'])
          resolve()
        })

        chipInput.remove('TypeScript')
      })
    })

    it('should not add chip if add event is prevented', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      el.addEventListener('add.coreui.chip-input', event => {
        event.preventDefault()
      })

      const result = chipInput.add('JavaScript')

      expect(result).toBeNull()
      expect(chipInput.getValues()).toEqual([])
    })

    it('should update the value field after adding', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('First')
      chipInput.add('Second')

      expect([...chipInput._valueField.selectedOptions].map(option => option.value)).toEqual(['First', 'Second'])
    })

    it('should apply chipClassName string to added chip', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { chipClassName: 'chip-primary' })

      chipInput.add('JavaScript')

      expect(el.querySelector('.chip')).toHaveClass('chip-primary')
    })

    it('should apply chipClassName function to added chip', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { chipClassName: value => `chip-${value.toLowerCase()}` })

      chipInput.add('JS')

      expect(el.querySelector('.chip')).toHaveClass('chip-js')
    })
  })

  describe('remove', () => {
    it('should remove a chip by value string', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      chipInput.remove('JavaScript')

      expect(chipInput.getValues()).toEqual([])
    })

    it('should remove a chip by element reference', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      const chipEl = el.querySelector('.chip')
      chipInput.remove(chipEl)

      expect(chipInput.getValues()).toEqual([])
    })

    it.each([
      ['the next chip after removing a middle chip', 1, 'Rust'],
      ['the previous chip after removing the last chip', 2, 'TypeScript']
    ])('should move focus to %s', (_, index, expected) => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      chipInput.add('TypeScript')
      chipInput.add('Rust')
      const chip = el.querySelectorAll('.chip')[index]
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(document.activeElement.dataset.coreuiChipValue).toEqual(expected)
    })

    it('should move focus to the text input after removing its only chip', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      const chip = el.querySelector('.chip')
      chip.focus()
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(document.activeElement).toEqual(chipInput._input)
    })

    it('should leave focus alone when nothing had it', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      document.activeElement.blur()
      chipInput.remove('JavaScript')

      expect(document.activeElement).toEqual(document.body)
    })

    it('should leave focus where it is when a chip is removed from elsewhere', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div><button type="button">Clear</button>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const button = fixtureEl.querySelector('button')

      chipInput.add('JavaScript')
      button.focus()
      chipInput.remove('JavaScript')

      expect(document.activeElement).toEqual(button)
    })

    it('should return false for non-existent value', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      expect(chipInput.remove('nonexistent')).toBeFalse()
    })

    it('should return false when disabled', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { disabled: true })

      expect(chipInput.remove('JavaScript')).toBeFalse()
    })

    it('should return false when readonly', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { readonly: true })

      expect(chipInput.remove('JavaScript')).toBeFalse()
    })

    it('should trigger remove event', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

        const el = fixtureEl.querySelector('.chip-input')
        const chipInput = new ChipInput(el)

        chipInput.add('JavaScript')

        el.addEventListener('remove.coreui.chip-input', event => {
          expect(event.value).toEqual('JavaScript')
          resolve()
        })

        chipInput.remove('JavaScript')
      })
    })

    it('should not remove if remove event is prevented', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')

      el.addEventListener('remove.coreui.chip-input', event => {
        event.preventDefault()
      })

      chipInput.remove('JavaScript')

      expect(chipInput.getValues()).toEqual(['JavaScript'])
    })

    it('should update the value field after removing', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('First')
      chipInput.add('Second')
      chipInput.remove('First')

      expect(chipInput._valueField.value).toEqual('Second')
    })
  })

  describe('remove event', () => {
    it.each([
      ['the remove button', chip => chip.querySelector('.chip-remove').click()],
      ['Backspace', chip => chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }))],
      ['Delete', chip => chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))]
    ])('should fire remove.coreui.chip-input before a removal by %s and keep the chip when it is prevented', (_, act) => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">a</span><span class="chip">b</span></div></form>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { name: 'tags' })
      const chip = el.querySelector('.chip')
      const removals = []
      const changes = []

      el.addEventListener('remove.coreui.chip-input', event => {
        removals.push([event.value, event.chip])
        event.preventDefault()
      })
      el.addEventListener('change.coreui.chip-input', event => changes.push(event.value))
      chip.focus()
      act(chip)

      expect(removals).toEqual([['a', chip]])
      expect(chip.isConnected).toBeTrue()
      expect(document.activeElement).toEqual(chip)
      expect(chipInput.getValues()).toEqual(['a', 'b'])
      expect(new FormData(fixtureEl.querySelector('form')).getAll('tags')).toEqual(['a', 'b'])
      expect(changes).toEqual([])
    })

    it('should fire remove.coreui.chip-input once for each chip remove() and clear() take', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><span class="chip">a</span><span class="chip">b</span><span class="chip">c</span></div>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const removals = []

      el.addEventListener('remove.coreui.chip-input', event => removals.push(event.value))
      chipInput.remove('a')
      chipInput.clear()

      expect(removals).toEqual(['a', 'b', 'c'])
    })

    it('should keep the chip when a remove.coreui.chip-input listener disposes the instance', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><span class="chip">a</span><span class="chip">b</span></div>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const chip = el.querySelector('.chip')

      el.addEventListener('remove.coreui.chip-input', () => chipInput.dispose(), { once: true })

      expect(captureErrors(() => chip.querySelector('.chip-remove').click())).toEqual([])
      expect(chip.isConnected).toBeTrue()
      expect(ChipInput.getInstance(el)).toBeNull()
    })

    it('should keep the chips when a remove.coreui.chip-input listener disposes the instance during clear()', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><span class="chip">a</span><span class="chip">b</span></div>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const changes = []

      el.addEventListener('remove.coreui.chip-input', () => chipInput.dispose(), { once: true })
      el.addEventListener('change.coreui.chip-input', event => changes.push(event.value))

      expect(() => chipInput.clear()).not.toThrow()
      expect(el.querySelectorAll('.chip')).toHaveSize(2)
      expect(changes).toEqual([])
    })
  })

  describe('getValues', () => {
    it('should return empty array when no chips', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      expect(chipInput.getValues()).toEqual([])
    })

    it('should return array of chip values', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('First')
      chipInput.add('Second')
      chipInput.add('Third')

      expect(chipInput.getValues()).toEqual(['First', 'Second', 'Third'])
    })

    it('should return a copy of the chips array', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      const values = chipInput.getValues()
      values.push('mutated')

      expect(chipInput.getValues()).toEqual(['JavaScript'])
    })
  })

  describe('clear', () => {
    it('should remove all chips', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('First')
      chipInput.add('Second')
      chipInput.add('Third')
      chipInput.clear()

      expect(chipInput.getValues()).toEqual([])
      expect(el.querySelectorAll('.chip')).toHaveSize(0)
    })

    it('should clear the value field', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('First')
      chipInput.clear()

      expect(chipInput._valueField.value).toEqual('')
    })

    it('should report clear when a listener puts a chip back while the field empties', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const changes = []
      const events = []

      chipInput.add('First')
      chipInput._valueField.addEventListener('change', () => events.push('change'))
      el.addEventListener('remove.coreui.chip-input', () => {
        if (chipInput.getValues().length === 1) {
          chipInput.add('Default')
        }
      })
      el.addEventListener('change.coreui.chip-input', event => changes.push(event.value))
      chipInput.clear()

      expect(chipInput._valueField.value).toEqual('Default')
      expect(changes).toEqual([['Default']])
      expect(events).toEqual(['change'])
    })

    it('should send one native input and change for clear', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const events = []

      chipInput.add('First')
      chipInput.add('Second')
      chipInput._valueField.addEventListener('input', () => events.push('input'))
      chipInput._valueField.addEventListener('change', () => events.push('change'))
      chipInput.clear()

      expect(events).toEqual(['input', 'change'])
    })
  })

  describe('focus', () => {
    it('should focus the text input', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.focus()

      expect(document.activeElement).toEqual(chipInput._input)
    })

    it('should focus the input when a character key is pressed on the container', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const spy = spyOn(chipInput._input, 'focus')

      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))

      expect(spy).toHaveBeenCalled()
    })

    it('should focus the input when clicking the container background', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const spy = spyOn(chipInput._input, 'focus')

      el.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(spy).toHaveBeenCalled()
    })
  })

  describe('keyboard navigation - input', () => {
    it('should create chip on Enter key', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput._input.value = 'JavaScript'
      chipInput._input.size = 10
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chipInput.getValues()).toEqual(['JavaScript'])
      expect(chipInput._input.value).toEqual('')
      expect(chipInput._input.size).toEqual(1)
    })

    it('should keep the typed text on Enter when the add event is prevented', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      el.addEventListener('add.coreui.chip-input', event => event.preventDefault())
      chipInput._input.value = 'user@example'
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chipInput.getValues()).toEqual([])
      expect(chipInput._input.value).toEqual('user@example')
    })

    it('should clear the typed text on Enter when an add listener adds a value in its place', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      el.addEventListener('add.coreui.chip-input', event => {
        if (event.value !== event.value.toLowerCase()) {
          event.preventDefault()
          chipInput.add(event.value.toLowerCase())
        }
      })
      chipInput._input.value = 'JavaScript'
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chipInput.getValues()).toEqual(['javascript'])
      expect(chipInput._input.value).toEqual('')
    })

    it('should keep the typed text on Enter when maxChips is reached', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { maxChips: 1 })

      chipInput.add('JavaScript')
      chipInput._input.value = 'TypeScript'
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chipInput.getValues()).toEqual(['JavaScript'])
      expect(chipInput._input.value).toEqual('TypeScript')
    })

    it('should keep the typed text on Enter when the field already holds the value', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      chipInput._input.value = 'JavaScript'
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chipInput.getValues()).toEqual(['JavaScript'])
      expect(chipInput._input.value).toEqual('JavaScript')
    })

    it('should focus last chip on Backspace when input is empty', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      chipInput.add('TypeScript')
      chipInput._input.value = ''
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      const lastChip = el.querySelectorAll('.chip')[1]
      expect(document.activeElement).toEqual(lastChip)
    })

    it('should not focus chip on Backspace when input has value', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      chipInput._input.value = 'some text'
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))

      expect(document.activeElement).not.toEqual(el.querySelector('.chip'))
    })

    it('should focus last chip on ArrowLeft when cursor is at start', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      chipInput.add('TypeScript')
      chipInput._input.value = ''
      chipInput._input.setSelectionRange(0, 0)
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))

      expect(document.activeElement).toEqual(el.querySelectorAll('.chip')[1])
    })

    it('should clear the text on Escape and keep the focus and the key in the field', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })

      chipInput._input.value = 'some text'
      chipInput._input.focus()
      chipInput._input.dispatchEvent(escape)

      expect(chipInput._input.value).toEqual('')
      expect(document.activeElement).toBe(chipInput._input)
      expect(escape.defaultPrevented).toBe(true)
    })

    it('should keep the focus on Escape and pass the key on when there is no text', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })

      chipInput._input.focus()
      chipInput._input.dispatchEvent(escape)

      expect(document.activeElement).toBe(chipInput._input)
      expect(escape.defaultPrevented).toBe(false)
    })

    it.each([
      ['ArrowLeft', { isComposing: true }],
      ['Enter', { isComposing: true }],
      ['Enter', { keyCode: 229 }],
      ['Escape', { isComposing: true }],
      ['Escape', { keyCode: 229 }]
    ])('should leave %s to an input method composition: %o', (key, init) => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input" data-coreui-removable="true"><span class="chip">a</span></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })

      chipInput._input.value = 'とうきょう'
      chipInput._input.focus()
      chipInput._input.setSelectionRange(0, 0)
      chipInput._input.dispatchEvent(keydown)

      expect(chipInput.getValues()).toEqual(['a'])
      expect(chipInput._input.value).toEqual('とうきょう')
      expect(document.activeElement).toBe(chipInput._input)
      expect(keydown.defaultPrevented).toBe(false)
    })
  })

  describe('separator', () => {
    it('should create chip when separator character is typed', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput._input.value = 'JavaScript,'
      chipInput._input.dispatchEvent(new InputEvent('input', { bubbles: true }))

      expect(chipInput.getValues()).toEqual(['JavaScript'])
      expect(chipInput._input.value).toEqual('')
    })

    it('should keep the text after the last separator in the field', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput._input.value = 'one, two,three'
      chipInput._input.dispatchEvent(new InputEvent('input', { bubbles: true }))

      expect(chipInput.getValues()).toEqual(['one', 'two'])
      expect(chipInput._input.value).toEqual('three')
    })

    it.each([
      ['a paste', input => {
        const clipboardData = new DataTransfer()
        clipboardData.setData('text', 'x,y,z')
        input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
      }],
      ['Enter', input => {
        input.value = 'x,y,z'
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      }],
      ['a typed separator', input => {
        input.value = 'x,y,z,'
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }],
      ['leaving the field', input => {
        input.focus()
        input.value = 'x,y,z'
        input.blur()
      }]
    ])('should report the chips that %s adds with one change', (_, act) => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { name: 'tags' })
      const events = []

      el.addEventListener('change.coreui.chip-input', event => events.push(['change', event.value, new FormData(fixtureEl.querySelector('form')).getAll('tags')]))
      chipInput._valueField.addEventListener('input', () => events.push(['native input']))
      chipInput._valueField.addEventListener('change', () => events.push(['native change']))
      act(chipInput._input)

      expect(events).toEqual([['change', ['x', 'y', 'z'], ['x', 'y', 'z']], ['native input'], ['native change']])
      expect(chipInput._input.value).toEqual('')
    })

    it('should report one change without the piece an add listener refuses and keep that piece in the field', () => {
      fixtureEl.innerHTML = '<div class="chip-input"></div>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const changes = []

      el.addEventListener('add.coreui.chip-input', event => {
        if (event.value === 'q') {
          event.preventDefault()
        }
      })
      el.addEventListener('change.coreui.chip-input', event => changes.push(event.value))
      chipInput._input.value = 'p,q'
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))

      expect(changes).toEqual([['p']])
      expect(chipInput._input.value).toEqual('q')
    })

    it('should split pasted text by separator', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData: new DataTransfer(),
        bubbles: true
      })
      pasteEvent.clipboardData.setData('text/plain', 'First,Second,Third')
      chipInput._input.dispatchEvent(pasteEvent)

      expect(chipInput.getValues()).toContain('First')
      expect(chipInput.getValues()).toContain('Second')
      expect(chipInput.getValues()).toContain('Third')
    })

    it('should not split paste when separator is null', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { separator: null })

      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData: new DataTransfer(),
        bubbles: true
      })
      pasteEvent.clipboardData.setData('text/plain', 'First,Second')
      chipInput._input.dispatchEvent(pasteEvent)

      expect(chipInput.getValues()).toEqual([])
    })

    it('should ignore a paste when separator is null', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { separator: null })

      expect(() => chipInput._handlePaste(new ClipboardEvent('paste', { bubbles: true }))).not.toThrow()
      expect(chipInput.getValues()).toEqual([])
    })
  })

  describe('createOnBlur', () => {
    it('should create chip on blur when createOnBlur is true', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { createOnBlur: true })

      chipInput._input.value = 'JavaScript'
      chipInput._input.dispatchEvent(new FocusEvent('blur', { bubbles: true }))

      expect(chipInput.getValues()).toEqual(['JavaScript'])
    })

    it('should keep the typed text on blur when the add event is prevented', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { createOnBlur: true })

      el.addEventListener('add.coreui.chip-input', event => event.preventDefault())
      chipInput._input.value = 'JavaScript'
      chipInput._input.dispatchEvent(new FocusEvent('blur', { bubbles: true }))

      expect(chipInput.getValues()).toEqual([])
      expect(chipInput._input.value).toEqual('JavaScript')
    })

    it('should not create chip on blur when createOnBlur is false', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { createOnBlur: false })

      chipInput._input.value = 'JavaScript'
      chipInput._input.dispatchEvent(new FocusEvent('blur', { bubbles: true }))

      expect(chipInput.getValues()).toEqual([])
    })
  })

  describe('input event', () => {
    it('should trigger input event on typing', () => {
      return new Promise(resolve => {
        fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

        const el = fixtureEl.querySelector('.chip-input')
        const chipInput = new ChipInput(el)

        el.addEventListener('input.coreui.chip-input', event => {
          expect(event.value).toEqual('Java')
          resolve()
        })

        chipInput._input.value = 'Java'
        chipInput._input.dispatchEvent(new InputEvent('input', { bubbles: true }))
      })
    })

    const paste = (input, text) => {
      const clipboardData = new DataTransfer()
      clipboardData.setData('text', text)
      input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
    }

    const type = (input, text) => {
      input.value = text
      input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    }

    it.each([
      ['a paste leaves a refused piece', '', input => paste(input, 'a,b'), ['a']],
      ['a paste of accepted pieces leaves the text as it was', 'ab', input => paste(input, 'x,y'), []],
      ['Enter takes the text', 'one', input => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })), ['']],
      ['Escape clears the text', 'one', input => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), ['']],
      ['leaving the field takes the text', 'one', input => input.blur(), ['']],
      ['a typed separator alone', '', input => type(input, ','), []]
    ])('should fire input.coreui.chip-input only when the text changes: %s', (_, text, act, expected) => {
      fixtureEl.innerHTML = '<div class="chip-input"><span class="chip">a</span></div>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const input = chipInput._input
      const texts = []

      input.focus()
      if (text) {
        type(input, text)
      }

      el.addEventListener('input.coreui.chip-input', event => texts.push([event.value, event.relatedTarget === input, input.value]))
      act(input)

      expect(texts).toEqual(expected.map(value => [value, true, value]))
    })

    it('should fire input.coreui.chip-input after the change of the chips it leaves the text for', () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"><span class="chip">a</span></div></form>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el, { name: 'tags' })
      const events = []

      el.addEventListener('change.coreui.chip-input', () => events.push('change'))
      el.addEventListener('input.coreui.chip-input', event => events.push(['input', event.value, chipInput.getValues(), new FormData(fixtureEl.querySelector('form')).getAll('tags')]))
      paste(chipInput._input, 'a,b')

      expect(events).toEqual(['change', ['input', 'a', ['a', 'b'], ['a', 'b']]])
    })

    it('should not fire input.coreui.chip-input on a native reset', async () => {
      fixtureEl.innerHTML = '<form><div class="chip-input"></div></form>'
      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const texts = []

      type(chipInput._input, 'one')
      el.addEventListener('input.coreui.chip-input', event => texts.push(event.value))
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })
      chipInput._input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

      expect(chipInput._input.value).toEqual('')
      expect(texts).toEqual([])
    })
  })

  describe('disabled state', () => {
    it('should prevent chip removal when disabled', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('JavaScript')
      chipInput._disabled = true

      const chipEl = el.querySelector('.chip')
      chipEl.dispatchEvent(new Event('remove.coreui.chip', { bubbles: true, cancelable: true }))

      expect(chipInput.getValues()).toEqual(['JavaScript'])
    })
  })

  describe('fieldset', () => {
    const create = (fieldsetAttributes = '', attrs = '', markup = '<span class="chip">One</span><span class="chip">Two</span>') => {
      fixtureEl.innerHTML = `<form><fieldset ${fieldsetAttributes}><div class="chip-input" data-coreui-name="tags"${attrs}>${markup}</div></fieldset><button type="button">after</button></form>`

      const element = fixtureEl.querySelector('.chip-input')

      return {
        element,
        fieldset: fixtureEl.querySelector('fieldset'),
        form: fixtureEl.querySelector('form'),
        chipInput: new ChipInput(element)
      }
    }

    const chips = element => [...element.querySelectorAll('.chip')]
    const submitted = form => new FormData(form).getAll('tags')
    const keydown = (element, key) => {
      element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    }

    it('should start disabled inside a disabled fieldset without disabling its fields', () => {
      const { element, chipInput } = create('disabled')

      expect(element).toHaveClass('disabled')
      expect(chips(element).every(chip => !chip.hasAttribute('tabindex') && !chip.hasAttribute('role'))).toBeTrue()
      expect(element.querySelector('.chip-remove')).toBeNull()
      expect(element.querySelector('.chip-input-grid').hasAttribute('role')).toBeFalse()
      expect(chipInput._input.hasAttribute('disabled')).toBeFalse()
      expect(chipInput._valueField.hasAttribute('disabled')).toBeFalse()
      expect(chipInput._valueField.nextElementSibling.localName).toEqual('coreui-fieldset-watch')
    })

    it('should refuse Backspace on a chip once the fieldset is disabled', () => {
      const { element, fieldset, chipInput } = create()
      const [chip] = chips(element)

      fieldset.disabled = true
      keydown(chip, 'Backspace')

      expect(chipInput.getValues()).toEqual(['One', 'Two'])
      expect(chipInput.remove('One')).toBeFalse()
    })

    it('should follow a toggle of the fieldset and submit again once it is enabled', () => {
      const { element, fieldset, form } = create()

      fieldset.disabled = true
      expect(submitted(form)).toEqual([])
      expect(chips(element).some(chip => chip.hasAttribute('tabindex'))).toBeFalse()

      fieldset.disabled = false

      expect(submitted(form)).toEqual(['One', 'Two'])
      expect(element).not.toHaveClass('disabled')
      expect(element.querySelector('.chip-input-grid').getAttribute('role')).toEqual('grid')
      expect(chips(element).map(chip => chip.getAttribute('role'))).toEqual(['gridcell', 'gridcell'])
      expect(chips(element).map(chip => chip.tabIndex)).toEqual([0, -1])
      expect(element.querySelectorAll('.chip-remove')).toHaveSize(2)
      keydown(chips(element)[0], 'Backspace')
      expect(submitted(form)).toEqual(['Two'])
    })

    it('should blur a focused chip after the task that disables the fieldset', async () => {
      const { element, fieldset } = create()
      const [chip] = chips(element)

      chip.focus()
      fieldset.disabled = true

      expect(document.activeElement).toEqual(chip)
      expect(chip.getAttribute('tabindex')).toEqual('-1')

      await Promise.resolve()

      expect(document.activeElement).not.toEqual(chip)
      expect(chip.hasAttribute('tabindex')).toBeFalse()
    })

    it('should keep the focus on a chip when the fieldset is disabled and enabled in one task', async () => {
      const { element, fieldset } = create()
      const [one, two] = chips(element)

      two.focus()
      fieldset.disabled = true
      fieldset.disabled = false
      await Promise.resolve()

      expect(document.activeElement).toEqual(two)
      expect([one.tabIndex, two.tabIndex]).toEqual([-1, 0])
    })

    it('should stay disabled after enable() while the fieldset is disabled', () => {
      const { element, fieldset, chipInput } = create('disabled', ' data-coreui-disabled="true"')

      chipInput.enable()
      expect(element).toHaveClass('disabled')
      expect(chipInput._input.disabled).toBeFalse()

      fieldset.disabled = false
      expect(element).not.toHaveClass('disabled')
      expect(chips(element)[0].tabIndex).toEqual(0)
    })

    it('should stay disabled by its option when the fieldset is enabled', () => {
      const { element, fieldset, form } = create('disabled', ' data-coreui-disabled="true"')

      fieldset.disabled = false

      expect(element).toHaveClass('disabled')
      expect(chips(element).some(chip => chip.hasAttribute('tabindex'))).toBeFalse()
      expect(submitted(form)).toEqual([])
    })

    it('should keep a chip that is not removable in the focus order once the fieldset is enabled again', () => {
      const { element, fieldset } = create('', '', '<span class="chip">One</span><span class="chip" data-coreui-removable="false">Two</span>')

      fieldset.disabled = true
      fieldset.disabled = false

      const two = chips(element)[1]

      expect(two.getAttribute('role')).toEqual('gridcell')
      expect(two.hasAttribute('data-coreui-chip-focusable')).toBeTrue()
      expect(two.tabIndex).toEqual(-1)
    })

    it('should keep a grid of chips that are not removable once enabled after a disabled start', () => {
      const { element, fieldset } = create('disabled', '', '<span class="chip" data-coreui-removable="false">One</span>')

      fieldset.disabled = false

      expect(element.querySelector('.chip-input-grid').getAttribute('role')).toEqual('grid')
      expect(chips(element)[0].tabIndex).toEqual(0)
    })

    it('should keep a chip disabled by its own option when the fieldset is enabled', () => {
      const { element, fieldset } = create('disabled', '', '<span class="chip" data-coreui-disabled="true">One</span><span class="chip">Two</span>')

      fieldset.disabled = false

      const [one, two] = chips(element)

      expect(one).toHaveClass('disabled')
      expect(one.getAttribute('aria-disabled')).toEqual('true')
      expect(one.querySelector('.chip-remove')).toBeNull()
      expect(two.tabIndex).toEqual(0)
    })

    it('should disable and enable on a call and keep its chips', () => {
      const { element, form, chipInput } = create('', '', '<span class="chip">One<button type="button" class="chip-remove" aria-label="Remove One"></button></span><span class="chip">Two</span>')
      const markupButton = element.querySelector('.chip-remove')

      chipInput.disable()

      expect(chipInput._input.disabled).toBeTrue()
      expect(chipInput._valueField.disabled).toBeTrue()
      expect(submitted(form)).toEqual([])
      expect(markupButton.disabled).toBeTrue()
      expect(chips(element)[1].querySelector('.chip-remove')).toBeNull()
      expect(chips(element).some(chip => chip.hasAttribute('tabindex'))).toBeFalse()

      chipInput.enable()

      expect(chipInput._input.disabled).toBeFalse()
      expect(submitted(form)).toEqual(['One', 'Two'])
      expect(markupButton.disabled).toBeFalse()
      expect(chips(element)[1].querySelector('.chip-remove')).not.toBeNull()
      expect(chipInput.getValues()).toEqual(['One', 'Two'])
    })

    it('should blur a focused chip on disable()', () => {
      const { element, chipInput } = create()
      const [chip] = chips(element)

      chip.focus()
      chipInput.disable()

      expect(document.activeElement).not.toEqual(chip)
      expect(chip.hasAttribute('tabindex')).toBeFalse()
    })

    it('should update its validation when the fieldset changes', () => {
      const { fieldset, chipInput } = create()
      const spy = spyOn(chipInput._validation, 'update')

      fieldset.disabled = true

      expect(spy).toHaveBeenCalled()
    })

    it('should stay enabled inside the first legend of a disabled fieldset', () => {
      fixtureEl.innerHTML = '<fieldset disabled><legend><div class="chip-input"><span class="chip">One</span></div></legend></fieldset>'

      const element = fixtureEl.querySelector('.chip-input')

      new ChipInput(element) // eslint-disable-line no-new

      expect(element).not.toHaveClass('disabled')
      expect(element.querySelector('.chip').tabIndex).toEqual(0)
    })

    it('should list its watcher in form.elements and leave it out of the submitted data', () => {
      const { form, fieldset } = create()

      expect([...form.elements].filter(element => element.localName === 'coreui-fieldset-watch')).toHaveSize(1)
      expect([...fieldset.elements].some(element => element.localName === 'coreui-fieldset-watch')).toBeTrue()
      expect([...new Set(new FormData(form).keys())]).toEqual(['tags'])
    })

    it('should place its watcher after the text field without a value field', () => {
      fixtureEl.innerHTML = '<fieldset disabled><div class="chip-input"><span class="chip">One</span></div></fieldset>'

      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, { create: false })

      expect(chipInput._input.nextElementSibling.localName).toEqual('coreui-fieldset-watch')
      expect(element).toHaveClass('disabled')
    })

    it('should follow a move out of a disabled fieldset', () => {
      const { element, form, chipInput } = create('disabled')

      form.append(element)

      expect(element).not.toHaveClass('disabled')
      expect(chipInput.remove('One')).toBeTrue()
    })

    it('should build no grid rows when it is read only', () => {
      const { element } = create('disabled', ' data-coreui-readonly="true"')

      expect(element.querySelector('.chip-row')).toBeNull()
    })

    it('should follow a move into a disabled fieldset', () => {
      fixtureEl.innerHTML = '<fieldset disabled></fieldset><div class="chip-input"><span class="chip">One</span></div>'

      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element)

      fixtureEl.querySelector('fieldset').append(element)

      expect(element).toHaveClass('disabled')
      expect(chipInput.remove('One')).toBeFalse()
    })

    it('should remove its watcher on dispose', () => {
      const { element, chipInput } = create('disabled')

      chipInput.dispose()

      expect(element.querySelector('coreui-fieldset-watch')).toBeNull()
    })
  })

  describe('data-api', () => {
    it('should initialize via data attribute on DOMContentLoaded', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input" data-coreui-chip-input="true"></div>'

      const el = fixtureEl.querySelector('.chip-input')

      document.dispatchEvent(new Event('DOMContentLoaded'))

      expect(ChipInput.getInstance(el)).not.toBeNull()
    })
  })

  describe('dispose', () => {
    it('should dispose a chip-input instance', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      expect(ChipInput.getInstance(el)).not.toBeNull()

      chipInput.dispose()

      expect(ChipInput.getInstance(el)).toBeNull()
    })

    it('should dispose the chips it created and keep them in the document', () => {
      fixtureEl.innerHTML = '<div class="chip-input"><span class="chip">First</span></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      chipInput.add('Second')

      chipInput.dispose()

      const chips = el.querySelectorAll('.chip')

      expect(chips.length).toEqual(2)

      for (const chip of chips) {
        expect(Chip.getInstance(chip)).toBeNull()
        expect(chip.querySelector('.chip-remove')).toBeNull()
      }
    })

    it('should stop reacting to the text input after dispose', () => {
      fixtureEl.innerHTML = '<div class="chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)
      const input = el.querySelector('input.chip-input-field')

      chipInput.dispose()

      const inputSpy = spyOn(chipInput, '_handleInput')
      const keydownSpy = spyOn(chipInput, '_handleInputKeydown')
      const pasteSpy = spyOn(chipInput, '_handlePaste')
      const createSpy = spyOn(chipInput, '_createChipFromInput')

      input.value = 'foo,'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))
      input.dispatchEvent(new Event('paste', { bubbles: true }))
      input.dispatchEvent(new Event('blur'))
      el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }))
      el.click()

      expect(inputSpy).not.toHaveBeenCalled()
      expect(keydownSpy).not.toHaveBeenCalled()
      expect(pasteSpy).not.toHaveBeenCalled()
      expect(createSpy).not.toHaveBeenCalled()
      expect(el.querySelectorAll('.chip')).toHaveSize(0)
    })

    it('should be an instance of ChipSet', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      expect(chipInput).toBeInstanceOf(ChipSet)
    })
  })

  describe('getInstance', () => {
    it('should return chip-input instance', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      expect(ChipInput.getInstance(el)).toEqual(chipInput)
      expect(ChipInput.getInstance(el)).toBeInstanceOf(ChipInput)
    })

    it('should return null when there is no instance', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')

      expect(ChipInput.getInstance(el)).toBeNull()
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return existing instance', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      expect(ChipInput.getOrCreateInstance(el)).toEqual(chipInput)
      expect(ChipInput.getInstance(el)).toEqual(ChipInput.getOrCreateInstance(el, {}))
      expect(ChipInput.getOrCreateInstance(el)).toBeInstanceOf(ChipInput)
    })

    it('should create new instance when none exists', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')

      expect(ChipInput.getInstance(el)).toBeNull()
      expect(ChipInput.getOrCreateInstance(el)).toBeInstanceOf(ChipInput)
    })
  })

  describe('controlled mode (create: false)', () => {
    it('should not create a chip on Enter', () => {
      fixtureEl.innerHTML = '<div id="ci"></div>'
      const chipInput = new ChipInput(fixtureEl.querySelector('#ci'), { create: false })
      const input = fixtureEl.querySelector('input[type="text"]')

      input.value = 'typed'
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chipInput.getValues()).toEqual([])
      expect(input.value).toBe('typed')
    })

    it('should not split typed separators into chips', () => {
      fixtureEl.innerHTML = '<div id="ci"></div>'
      const chipInput = new ChipInput(fixtureEl.querySelector('#ci'), { create: false })
      const input = fixtureEl.querySelector('input[type="text"]')

      input.value = 'a,b,'
      input.dispatchEvent(new Event('input', { bubbles: true }))

      expect(chipInput.getValues()).toEqual([])
    })

    it('should not split a paste into chips', () => {
      fixtureEl.innerHTML = '<div id="ci"></div>'
      const chipInput = new ChipInput(fixtureEl.querySelector('#ci'), { create: false })
      const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer()
      })
      pasteEvent.clipboardData.setData('text/plain', 'a,b')

      fixtureEl.querySelector('input[type="text"]').dispatchEvent(pasteEvent)

      expect(chipInput.getValues()).toEqual([])
      expect(pasteEvent.defaultPrevented).toBeFalse()
    })

    it('should not render a value field', () => {
      fixtureEl.innerHTML = '<div id="ci"></div>'
      const chipInput = new ChipInput(fixtureEl.querySelector('#ci'), { create: false }) // eslint-disable-line no-unused-vars

      expect(fixtureEl.querySelector('select, textarea, input[type="hidden"]')).toBeNull()
    })

    it('should still accept chips from the host', () => {
      fixtureEl.innerHTML = '<div id="ci"></div>'
      const chipInput = new ChipInput(fixtureEl.querySelector('#ci'), { create: false })

      chipInput.add('Bootstrap')

      expect(chipInput.getValues()).toEqual(['Bootstrap'])
      expect(fixtureEl.querySelectorAll('.chip')).toHaveSize(1)
    })
  })

  describe('keyboard navigation', () => {
    it('should keep focus on the chips on ArrowRight from a chip that is not the last', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('React')
      chipInput.add('Vue')

      const [firstChip] = el.querySelectorAll('.chip')
      firstChip.focus()

      firstChip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))

      expect(document.activeElement).not.toEqual(el.querySelector('input.chip-input-field'))
    })

    it('should move focus to the input on ArrowRight from the last chip', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('React')
      chipInput.add('Vue')

      const chips = el.querySelectorAll('.chip')
      const lastChip = chips[chips.length - 1]
      const input = el.querySelector('input.chip-input-field')
      lastChip.focus()

      lastChip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))

      expect(document.activeElement).toEqual(input)
    })

    it('should keep focus off the input on ArrowDown from the last chip', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('React')
      chipInput.add('Vue')

      const chips = el.querySelectorAll('.chip')
      const lastChip = chips[chips.length - 1]
      const input = el.querySelector('input.chip-input-field')
      lastChip.focus()

      lastChip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))

      expect(document.activeElement).not.toEqual(input)
    })

    it('should move focus by the direction of the chip input, not of the document', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input" dir="rtl"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('React')
      chipInput.add('Vue')

      const chips = el.querySelectorAll('.chip')
      const lastChip = chips[chips.length - 1]
      const input = el.querySelector('input.chip-input-field')
      lastChip.focus()

      lastChip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))

      expect(document.activeElement).toEqual(input)
    })

    it('should move focus to the input on ArrowLeft from the last chip in RTL', () => {
      document.documentElement.dir = 'rtl'

      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('React')
      chipInput.add('Vue')

      const chips = el.querySelectorAll('.chip')
      const lastChip = chips[chips.length - 1]
      const input = el.querySelector('input.chip-input-field')
      lastChip.focus()

      lastChip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))

      expect(document.activeElement).toEqual(input)

      document.documentElement.dir = ''
    })

    it('should ignore a keydown without a key on a chip, as autofill sends it', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'

      const el = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(el)

      chipInput.add('React')

      const chip = el.querySelector('.chip')
      chip.focus()

      const errors = captureErrors(() => {
        chip.dispatchEvent(new Event('keydown', { bubbles: true }))
      })

      expect(errors).toEqual([])
      expect(document.activeElement).toEqual(chip)
    })
  })

  describe('disabled chip in the grid', () => {
    it('should bring aria-disabled back when the grid returns', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"><span class="chip" data-coreui-disabled="true">Admin</span><span class="chip">Vue</span></div>'
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'))
      const admin = fixtureEl.querySelector('.chip')

      chipInput.remove('Vue')
      expect(admin.hasAttribute('aria-disabled')).toBeFalse()

      chipInput.add('React')
      expect(admin.getAttribute('role')).toEqual('gridcell')
      expect(admin.getAttribute('aria-disabled')).toEqual('true')
    })
  })

  describe('grid name', () => {
    it('should name the grid while it has a chip to focus and drop the name when it has none', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input" aria-label="Skills"><span class="chip">Vue</span></div>'
      const chipInput = new ChipInput(fixtureEl.querySelector('.chip-input'))
      const grid = fixtureEl.querySelector('.chip-input-grid')

      expect(grid.getAttribute('aria-label')).toBe('Skills')

      chipInput.remove('Vue')

      expect(grid.hasAttribute('role')).toBeFalse()
      expect(grid.hasAttribute('aria-label')).toBeFalse()
    })
  })

  describe('text no chip came from', () => {
    const start = (config = {}) => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input"></div>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element, config)

      return { chipInput, element, input: chipInput._input }
    }

    const type = (input, value) => {
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }

    const paste = (input, text) => {
      const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: new DataTransfer() })

      event.clipboardData.setData('text/plain', text)
      input.dispatchEvent(event)
    }

    it('should keep a refused piece in the field at a separator', () => {
      const { chipInput, element, input } = start()

      element.addEventListener('add.coreui.chip-input', event => {
        if (event.value === 'no') {
          event.preventDefault()
        }
      })
      type(input, 'no,yes,')

      expect(chipInput.getValues()).toEqual(['yes'])
      expect(input.value).toBe('no,')
    })

    it('should keep what stands in the field and the refused pieces on a paste', () => {
      const { chipInput, input } = start({ maxChips: 1 })

      input.value = 'draft'
      paste(input, 'one,two')

      expect(chipInput.getValues()).toEqual(['one'])
      expect(input.value).toBe('draft,two')
    })

    it('should add every piece on Enter and keep the refused one', () => {
      const { chipInput, element, input } = start()

      element.addEventListener('add.coreui.chip-input', event => {
        if (event.value === 'no') {
          event.preventDefault()
        }
      })
      input.value = 'no,yes'
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(chipInput.getValues()).toEqual(['yes'])
      expect(input.value).toBe('no')
    })

    it('should not ask again for a refused piece on every key', () => {
      const { element, input } = start()
      const asked = []

      element.addEventListener('add.coreui.chip-input', event => {
        asked.push(event.value)
        event.preventDefault()
      })
      type(input, 'no,')
      type(input, 'no,a')
      type(input, 'no,ab')
      type(input, 'no,ab,')

      expect(asked).toEqual(['no', 'ab'])
    })

    it('should leave nothing behind for a bare separator or a blank piece', () => {
      const { chipInput, input } = start()

      type(input, ',')
      expect(input.value).toBe('')

      paste(input, 'a, b, ')
      expect(chipInput.getValues()).toEqual(['a', 'b'])
      expect(input.value).toBe('')
    })

    it('should add every piece when the field is left and keep the refused one', () => {
      const { chipInput, element, input } = start()

      element.addEventListener('add.coreui.chip-input', event => {
        if (event.value === 'no') {
          event.preventDefault()
        }
      })
      input.value = 'no,yes'
      input.dispatchEvent(new FocusEvent('blur'))

      expect(chipInput.getValues()).toEqual(['yes'])
      expect(input.value).toBe('no')
    })

    it('should count separators from the start again after a form reset', async () => {
      fixtureEl.innerHTML = '<form><div class="form-control-group chip-input"></div></form>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element)
      let refuse = true

      element.addEventListener('add.coreui.chip-input', event => {
        if (refuse) {
          event.preventDefault()
        }
      })
      type(chipInput._input, 'x,y,')
      refuse = false
      fixtureEl.querySelector('form').reset()
      await new Promise(resolve => {
        setTimeout(resolve)
      })
      type(chipInput._input, 'a,b,')

      expect(chipInput.getValues()).toEqual(['a', 'b'])
    })

    it('should name the field it creates by the name given to the component, also after a new start', () => {
      fixtureEl.innerHTML = '<div class="form-control-group chip-input" aria-label="Skills"></div>'
      const element = fixtureEl.querySelector('.chip-input')
      const chipInput = new ChipInput(element)

      expect(chipInput._input.getAttribute('aria-label')).toBe('Skills')

      chipInput.dispose()

      expect(new ChipInput(element)._input.getAttribute('aria-label')).toBe('Skills')
    })

    it('should empty a field holding only spaces on Enter', () => {
      const { input } = start()

      input.value = '  '
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(input.value).toBe('')
    })

    it('should treat a separator after Escape as a new one', () => {
      const { chipInput, element, input } = start()

      element.addEventListener('add.coreui.chip-input', event => {
        if (event.value === 'no') {
          event.preventDefault()
        }
      })
      type(input, 'no,')
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      type(input, 'c,')

      expect(chipInput.getValues()).toEqual(['c'])
    })
  })

  describe('validation of a disabled field', () => {
    const mount = () => {
      fixtureEl.innerHTML = '<form data-coreui-validate novalidate><fieldset><div class="chip-input"></div></fieldset></form>'
      const fieldset = fixtureEl.querySelector('fieldset')
      const instance = new ChipInput(fieldset.firstElementChild, { name: 'tags', required: true })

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
