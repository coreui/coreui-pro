import { vi } from 'vitest'
import Autocomplete from '../../src/autocomplete.js'
import DateInput from '../../src/date-input.js'
import Form from '../../src/form.js'
import MultiSelect from '../../src/multi-select.js'
import OTPInput from '../../src/otp-input.js'
import Rating from '../../src/rating.js'
import { clearFixture, getFixture, jQueryMock } from '../helpers/fixture.js'

describe('Form', () => {
  let fixtureEl

  const describedBy = element => element.getAttribute('aria-describedby')

  const mountForm = (attributes = 'data-coreui-validate novalidate') => {
    fixtureEl.innerHTML = `<form ${attributes}>
      <input id="name" required><div id="nameError" class="invalid-feedback">Enter your name.</div>
      <input id="city" required><div id="cityError" class="invalid-feedback">Enter a city.</div>
      <button id="submit" type="submit">Send</button>
    </form>`

    return fixtureEl.querySelector('form')
  }

  const submit = form => {
    let prevented
    const handleSubmit = event => {
      prevented = event.defaultPrevented
      event.preventDefault()
    }

    form.addEventListener('submit', handleSubmit)
    form.requestSubmit()
    form.removeEventListener('submit', handleSubmit)

    return prevented
  }

  const nextTask = () => new Promise(resolve => {
    setTimeout(resolve)
  })

  const type = (control, value) => {
    control.value = value
    control.dispatchEvent(new Event('input', { bubbles: true }))
  }

  beforeAll(() => {
    fixtureEl = getFixture()
  })

  afterEach(() => {
    for (const form of fixtureEl.querySelectorAll('form')) {
      Form.getInstance(form)?.dispose()
    }

    clearFixture()
  })

  it('should take care of element either passed as a CSS selector or DOM element', () => {
    const form = mountForm()
    form.id = 'signup'

    expect(new Form('#signup')._element).toEqual(form)
    expect(new Form(form)._element).toEqual(form)
  })

  describe('VERSION', () => {
    it('should return plugin version', () => {
      expect(Form.VERSION).toEqual(jasmine.any(String))
    })
  })

  describe('DATA_KEY', () => {
    it('should return plugin data key', () => {
      expect(Form.DATA_KEY).toEqual('coreui.form')
    })
  })

  describe('data-api', () => {
    it('should stop an invalid submit before the handlers of the form, mark the invalid controls and focus the first', () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      const city = fixtureEl.querySelector('#city')
      type(city, 'Paris')

      expect(submit(form)).toBeTrue()
      expect(name).toHaveClass('is-invalid')
      expect(name.getAttribute('aria-invalid')).toBe('true')
      expect(describedBy(name)).toBe('nameError')
      expect(city).not.toHaveClass('is-invalid')
      expect(city.hasAttribute('aria-invalid')).toBeFalse()
      expect(document.activeElement).toBe(name)
    })

    it('should stop a submit while a date field rejects its date, focus its first section, and leave its error control unmarked and its input at the control', () => {
      fixtureEl.innerHTML = '<form data-coreui-validate novalidate><div class="date-input"></div><div class="invalid-feedback">Pick a day in 2026.</div><button type="submit">Send</button></form>'
      const form = fixtureEl.querySelector('form')
      const dateInput = new DateInput(fixtureEl.querySelector('.date-input'), {
        date: new Date(2027, 4, 5), format: 'dd.MM.yyyy', maxDate: new Date(2026, 11, 31), name: 'when'
      })
      const host = fixtureEl.querySelector('.form-date-time')
      const errorField = form.elements.when.previousElementSibling

      expect(host).toHaveClass('is-invalid')
      expect(submit(form)).toBeTrue()
      expect(document.activeElement).toBe(host.querySelector('.form-date-time-section'))
      expect([errorField.className, errorField.hasAttribute('aria-invalid')]).toEqual(['', false])

      const targets = []

      form.addEventListener('input', event => targets.push(event.target))
      dateInput.setDate(new Date(2026, 6, 14))

      expect(targets).not.toContain(errorField)
      expect([errorField.className, errorField.hasAttribute('aria-invalid')]).toEqual(['', false])
      expect(submit(form)).toBeFalse()
      expect(host).not.toHaveClass('is-invalid')

      dateInput.setDate(new Date(2027, 4, 6))

      expect(targets).not.toContain(errorField)
      expect([errorField.className, errorField.hasAttribute('aria-invalid')]).toEqual(['', false])
      expect(host).toHaveClass('is-invalid')

      dateInput.dispose()
    })

    it('should let a valid submit through, and mark the valid controls only when the form opts in', () => {
      const form = mountForm('data-coreui-validate="valid" novalidate')
      const name = fixtureEl.querySelector('#name')
      type(name, 'Ada')
      type(fixtureEl.querySelector('#city'), 'Paris')

      expect(submit(form)).toBeFalse()
      expect(name).toHaveClass('is-valid')
      expect(name.hasAttribute('aria-invalid')).toBeFalse()
    })

    it('should leave a form the browser validates alone', () => {
      const form = mountForm('data-coreui-validate')
      type(fixtureEl.querySelector('#name'), 'Ada')
      type(fixtureEl.querySelector('#city'), 'Paris')

      expect(submit(form)).toBeFalse()
      expect(Form.getInstance(form)).toBeNull()
    })

    it('should leave a form without data-coreui-validate alone', () => {
      const form = mountForm('novalidate')

      expect(submit(form)).toBeFalse()
      expect(Form.getInstance(form)).toBeNull()
      expect(fixtureEl.querySelector('#name')).not.toHaveClass('is-invalid')
    })

    it('should keep the state current while the user corrects the controls', () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      submit(form)

      type(name, 'Ada')

      expect(name).not.toHaveClass('is-invalid')
      expect(name.hasAttribute('aria-invalid')).toBeFalse()
      expect(name.hasAttribute('aria-describedby')).toBeFalse()

      type(name, '')

      expect(name).toHaveClass('is-invalid')
      expect(describedBy(name)).toBe('nameError')
    })

    it('should keep the state current for a control the form attribute ties to the form from outside', () => {
      fixtureEl.innerHTML = '<form id="order" data-coreui-validate novalidate></form><input id="quantity" form="order" required><div class="invalid-feedback">Enter a quantity.</div>'
      const quantity = fixtureEl.querySelector('#quantity')
      submit(fixtureEl.querySelector('form'))

      expect(quantity).toHaveClass('is-invalid')
      expect(describedBy(quantity)).not.toBeNull()

      type(quantity, '2')

      expect(quantity).not.toHaveClass('is-invalid')
      expect(quantity.hasAttribute('aria-invalid')).toBeFalse()
      expect(quantity.hasAttribute('aria-describedby')).toBeFalse()
    })

    it('should trigger validate.coreui.form with the validity', () => {
      const form = mountForm()
      const listener = vi.fn()
      form.addEventListener('validate.coreui.form', listener)

      submit(form)

      expect(listener).toHaveBeenCalledTimes(1)
      expect(listener.mock.calls[0][0].isValid).toBeFalse()
    })

    it('should leave the submit, the controls and the focus to a handler that prevents validate.coreui.form', () => {
      const form = mountForm()
      const button = fixtureEl.querySelector('#submit')
      form.addEventListener('validate.coreui.form', event => event.preventDefault())
      button.focus()

      expect(submit(form)).toBeFalse()
      expect(fixtureEl.querySelector('#name')).not.toHaveClass('is-invalid')
      expect(fixtureEl.querySelector('#name').hasAttribute('aria-invalid')).toBeFalse()
      expect(document.activeElement).toBe(button)

      type(fixtureEl.querySelector('#name'), 'Ada')
      type(fixtureEl.querySelector('#name'), '')

      expect(fixtureEl.querySelector('#name')).not.toHaveClass('is-invalid')
    })

    it('should block the submit when a handler of validate.coreui.form sets a custom validity', () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      type(name, 'Ada')
      type(fixtureEl.querySelector('#city'), 'Paris')
      form.addEventListener('validate.coreui.form', () => name.setCustomValidity('Taken'))

      expect(submit(form)).toBeTrue()
      expect(name).toHaveClass('is-invalid')
      expect(document.activeElement).toBe(name)
    })

    it('should let a submitter with formnovalidate through untouched', () => {
      const form = mountForm()
      form.insertAdjacentHTML('beforeend', '<button id="draft" type="submit" formnovalidate>Save draft</button>')
      let prevented
      form.addEventListener('submit', event => {
        prevented = event.defaultPrevented
        event.preventDefault()
      })

      form.requestSubmit(fixtureEl.querySelector('#draft'))

      expect(prevented).toBeFalse()
      expect(fixtureEl.querySelector('#name')).not.toHaveClass('is-invalid')
    })

    it('should keep a state class the page set', async () => {
      const form = mountForm()
      const city = fixtureEl.querySelector('#city')
      city.classList.add('is-invalid')
      type(city, 'Atlantis')

      submit(form)

      expect(city).toHaveClass('is-invalid')

      form.reset()
      await nextTask()

      expect(city).toHaveClass('is-invalid')
    })

    it('should leave focus where a handler of validate.coreui.form moved it', () => {
      fixtureEl.innerHTML = '<h2 id="summary" tabindex="-1">2 errors</h2>'
      const summary = fixtureEl.querySelector('#summary')
      const form = mountFormAfter(summary)
      form.addEventListener('validate.coreui.form', () => summary.focus())

      expect(submit(form)).toBeTrue()
      expect(fixtureEl.querySelector('#name')).toHaveClass('is-invalid')
      expect(document.activeElement).toBe(summary)
    })

    it('should clear the state when the form resets, unless the reset is prevented', async () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      submit(form)

      form.addEventListener('reset', event => event.preventDefault(), { once: true })
      form.reset()
      await nextTask()

      expect(name).toHaveClass('is-invalid')

      form.reset()
      await nextTask()

      expect(name).not.toHaveClass('is-invalid')
      expect(name.hasAttribute('aria-invalid')).toBeFalse()
      expect(name.hasAttribute('aria-describedby')).toBeFalse()

      type(name, '')

      expect(name).not.toHaveClass('is-invalid')
    })

    it('should keep the state of a submit made right after a reset', async () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      submit(form)

      form.reset()

      expect(submit(form)).toBeTrue()

      await nextTask()

      expect(name).toHaveClass('is-invalid')

      type(name, 'Ada')

      expect(name).not.toHaveClass('is-invalid')
    })

    it('should not throw when the instance is disposed while a reset is pending', async () => {
      const form = mountForm()
      submit(form)

      form.reset()
      Form.getInstance(form).dispose()
      await nextTask()

      expect(Form.getInstance(form)).toBeNull()
    })

    it('should take the state off a field a checkbox of the form disables, and show it again once it is enabled', () => {
      fixtureEl.innerHTML = `<form data-coreui-validate novalidate>
        <input type="checkbox" id="same">
        <input id="street" required>
        <fieldset><input id="city" required></fieldset>
      </form>`
      const same = fixtureEl.querySelector('#same')
      const fields = [fixtureEl.querySelector('#street'), fixtureEl.querySelector('#city')]
      const states = () => fields.map(field => [field.classList.contains('is-invalid'), field.getAttribute('aria-invalid')])
      same.addEventListener('change', () => {
        fields[0].disabled = same.checked
        fixtureEl.querySelector('fieldset').disabled = same.checked
      })

      submit(fixtureEl.querySelector('form'))
      const submitted = states()
      same.click()
      const disabled = states()
      same.click()

      expect(submitted).toEqual([[true, 'true'], [true, 'true']])
      expect(disabled).toEqual([[false, null], [false, null]])
      expect(states()).toEqual(submitted)
    })

    it('should take the state off a field a button disables with the next change event of the form', () => {
      fixtureEl.innerHTML = `<form data-coreui-validate novalidate>
        <input type="checkbox" id="news">
        <input id="street" required>
      </form>`
      const street = fixtureEl.querySelector('#street')

      submit(fixtureEl.querySelector('form'))
      street.disabled = true
      const disabled = street.classList.contains('is-invalid')
      fixtureEl.querySelector('#news').dispatchEvent(new Event('change', { bubbles: true }))

      expect(disabled).toBeTrue()
      expect(street).not.toHaveClass('is-invalid')
      expect(street).not.toHaveAttribute('aria-invalid')
    })

    it('should show a custom validity the page sets in a change listener', () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      name.addEventListener('change', () => name.setCustomValidity('Taken'))

      submit(form)
      type(name, 'Ada')
      const typed = name.classList.contains('is-invalid')
      name.dispatchEvent(new Event('change', { bubbles: true }))

      expect(typed).toBeFalse()
      expect(name).toHaveClass('is-invalid')
    })
  })

  describe('validate', () => {
    it('should show the state and tell whether the form is valid', () => {
      const form = mountForm()
      const instance = new Form(form)

      expect(instance.validate()).toBeFalse()
      expect(fixtureEl.querySelector('#name')).toHaveClass('is-invalid')

      type(fixtureEl.querySelector('#name'), 'Ada')
      type(fixtureEl.querySelector('#city'), 'Paris')

      expect(instance.validate()).toBeTrue()
    })
  })

  describe('reset', () => {
    it('should clear what the validation added and stop following the input', () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      name.setAttribute('aria-describedby', 'hint')
      const instance = new Form(form)
      instance.validate()

      instance.reset()

      expect(name).not.toHaveClass('is-invalid')
      expect(name.hasAttribute('aria-invalid')).toBeFalse()
      expect(describedBy(name)).toBe('hint')

      type(name, '')

      expect(name).not.toHaveClass('is-invalid')
    })

    it('should follow the input again once the form is validated after a reset', () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      const instance = new Form(form)
      instance.validate()
      instance.reset()
      instance.validate()

      type(name, 'Ada')

      expect(name).not.toHaveClass('is-invalid')
    })

    it('should leave the error a form component drew in a form without data-coreui-validate until its value next changes', () => {
      fixtureEl.innerHTML = `<form>
        <input id="name" required><div class="invalid-feedback">Enter your name.</div>
        <select id="tech" multiple></select><div id="techError" class="invalid-feedback">Pick one.</div>
      </form>`
      const name = fixtureEl.querySelector('#name')
      const select = fixtureEl.querySelector('#tech')
      const multiSelect = new MultiSelect(select, {
        options: [{ value: '1', text: 'Angular' }, { value: '2', text: 'React' }],
        required: true,
        search: true
      })
      const drawn = () => [
        multiSelect._wrapperElement.classList.contains('is-invalid'),
        multiSelect._searchElement.getAttribute('aria-invalid'),
        multiSelect._searchElement.getAttribute('aria-describedby')
      ]
      const instance = new Form(fixtureEl.querySelector('form'))

      instance.validate()

      expect(drawn()).toEqual([true, 'true', 'techError'])

      instance.reset()

      expect(name).not.toHaveClass('is-invalid')
      expect(name.hasAttribute('aria-invalid')).toBeFalse()
      expect(drawn()).toEqual([true, 'true', 'techError'])

      multiSelect._searchElement.focus()
      name.focus()

      expect(drawn()).toEqual([true, 'true', 'techError'])

      select.setCustomValidity('Pick another.')
      multiSelect._optionsElement.querySelector('[data-coreui-value="1"]').click()

      expect(select.validity.valid).toBeFalse()
      expect(drawn()).toEqual([false, null, null])
    })
  })

  describe('the error of a form component after reset()', () => {
    const mount = (Component, markup, options, focusSelector) => {
      fixtureEl.innerHTML = `<form>${markup}<button type="button" id="next">Next</button></form>`
      const element = fixtureEl.querySelector('#field')
      const component = new Component(element, options)
      const form = new Form(fixtureEl.querySelector('form'))

      return {
        component,
        form,
        focusTarget: fixtureEl.querySelector(focusSelector),
        isInvalid: () => Boolean(fixtureEl.querySelector('.is-invalid')) && Boolean(fixtureEl.querySelector('[aria-invalid="true"]')),
        leave: () => fixtureEl.querySelector('#next').focus()
      }
    }

    const otp = value => [OTPInput, `<div id="field" class="otp"><input maxlength="4" name="code" required value="${value}"></div>`, {}, '#field input']
    const date = [DateInput, '<div id="field"></div>', { name: 'day', required: true }, '[role="spinbutton"]']
    const autocomplete = [Autocomplete, '<div id="field"></div>', { name: 'city', options: ['Oslo'], required: true }, 'input:not([tabindex="-1"])']
    const rating = [Rating, '<div id="field"></div>', { allowClear: true, name: 'score', required: true }, 'input[value="3"]']

    it.each([
      ['an empty OTPInput', otp('')],
      ['an incomplete OTPInput', otp('12')],
      ['an empty DateInput', date],
      ['an empty Autocomplete', autocomplete],
      ['an empty Rating', rating]
    ])('should stay on %s the user enters and leaves', (_, args) => {
      const { focusTarget, form, isInvalid, leave } = mount(...args)

      form.validate()
      form.reset()
      focusTarget.focus()
      leave()

      expect(isInvalid()).toBeTrue()
    })

    it('should stay for the value the user left it with before reset()', () => {
      const { focusTarget, form, isInvalid, leave } = mount(...otp(''))

      form.validate()
      type(focusTarget, '1')
      form.reset()
      focusTarget.focus()
      leave()

      expect(isInvalid()).toBeTrue()
    })

    it('should go once the user changes the value, and stay away when the old value is back', () => {
      const { focusTarget, form, isInvalid } = mount(...otp('12'))

      form.validate()
      form.reset()

      expect(isInvalid()).toBeTrue()

      type(focusTarget, '123')

      expect(isInvalid()).toBeFalse()

      type(focusTarget, '12')

      expect(isInvalid()).toBeFalse()
    })

    it('should stay away from a Rating the user picks and clears', () => {
      const { focusTarget, form, isInvalid } = mount(...rating)

      form.validate()
      form.reset()
      focusTarget.click()

      expect(isInvalid()).toBeFalse()

      focusTarget.click()

      expect(fixtureEl.querySelector('input:checked')).toBeNull()
      expect(isInvalid()).toBeFalse()
    })

    it('should go once the user adds an option to a MultiSelect that has one', () => {
      const options = [{ value: '1', text: 'Angular', selected: true }, { value: '2', text: 'React' }]
      const { component, form, isInvalid } = mount(MultiSelect, '<select id="field" multiple></select>', { options, search: true }, 'input')

      fixtureEl.querySelector('#field').setCustomValidity('Pick another.')
      form.validate()
      form.reset()

      expect(isInvalid()).toBeTrue()

      component._optionsElement.querySelector('[data-coreui-value="2"]').click()

      expect(isInvalid()).toBeFalse()
    })
  })

  describe('dispose', () => {
    it('should clear the state and remove the instance', () => {
      const form = mountForm()
      const name = fixtureEl.querySelector('#name')
      const instance = new Form(form)
      instance.validate()

      instance.dispose()

      expect(Form.getInstance(form)).toBeNull()
      expect(name).not.toHaveClass('is-invalid')
      expect(name.hasAttribute('aria-invalid')).toBeFalse()

      type(name, '')

      expect(name).not.toHaveClass('is-invalid')
    })
  })

  describe('jQueryInterface', () => {
    it('should create a form instance and call a method', () => {
      const form = mountForm()

      jQueryMock.fn.form = Form.jQueryInterface
      jQueryMock.elements = [form]

      jQueryMock.fn.form.call(jQueryMock, 'validate')

      expect(Form.getInstance(form)).not.toBeNull()
      expect(fixtureEl.querySelector('#name')).toHaveClass('is-invalid')
    })

    it('should throw an error on an undefined method', () => {
      const form = mountForm()

      jQueryMock.fn.form = Form.jQueryInterface
      jQueryMock.elements = [form]

      expect(() => {
        jQueryMock.fn.form.call(jQueryMock, 'noMethod')
      }).toThrowError(TypeError, 'No method named "noMethod"')
    })
  })

  describe('getInstance', () => {
    it('should return the form instance, or null when there is none', () => {
      const form = mountForm()

      expect(Form.getInstance(form)).toBeNull()

      const instance = new Form(form)

      expect(Form.getInstance(form)).toEqual(instance)
    })
  })

  describe('getOrCreateInstance', () => {
    it('should return the form instance, creating it when there is none', () => {
      const form = mountForm()
      const instance = Form.getOrCreateInstance(form)

      expect(instance).toBeInstanceOf(Form)
      expect(Form.getOrCreateInstance(form)).toEqual(instance)
    })
  })

  function mountFormAfter(element) {
    element.insertAdjacentHTML('afterend', `<form data-coreui-validate novalidate>
      <input id="name" required><div class="invalid-feedback">Enter your name.</div>
    </form>`)

    return fixtureEl.querySelector('form')
  }
})
