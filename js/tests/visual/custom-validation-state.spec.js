/*!
 * A state added to `$validation-states` keeps the built-in ones and, given by
 * the page, wins over the success the browser reports, like `.is-invalid` does.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import './fixtures/validation-states.scss'
import Combobox from '../../src/combobox.js'
import MultiSelect from '../../src/multi-select.js'
import { fieldLayouts } from './fixtures/field-layouts.js'

const FEEDBACK = '<div class="invalid-feedback">Error</div><div class="warning-feedback">Check this</div><div class="valid-feedback">Looks good!</div>'

const LAYOUTS = fieldLayouts(FEEDBACK)

let container

const mount = (fields, formAttributes = '') => {
  container = document.createElement('div')
  container.style.cssText = 'padding: 1rem; width: 420px;'
  container.innerHTML = `<form ${formAttributes}><div class="form-field">${fields}</div></form>`
  document.body.append(container)

  const form = container.querySelector('form')
  form.addEventListener('submit', event => event.preventDefault())

  return form
}

const shown = () => ['.invalid-feedback', '.warning-feedback', '.valid-feedback'].filter(selector => getComputedStyle(container.querySelector(selector)).display === 'block')

const makeValid = control => {
  if (control.type === 'checkbox' || control.type === 'radio') {
    control.checked = true
  } else {
    control.value = control.tagName === 'SELECT' ? 'a' : 'filled'
  }
}

const submitValid = (fields, marked = '[data-test]') => {
  const form = mount(fields, 'data-coreui-validate="valid" novalidate')
  const control = container.querySelector('[data-test]')
  makeValid(control)
  form.requestSubmit()
  container.querySelector(marked).classList.add('is-warning')

  return control
}

describe('a custom validation state', () => {
  afterEach(() => {
    container?.remove()
  })

  for (const [layout, fields] of Object.entries(LAYOUTS)) {
    describe(layout, () => {
      it('shows the message of the state for a control marked with it', () => {
        mount(fields)
        container.querySelector('[data-test]').classList.add('is-warning')

        expect(shown()).toEqual(['.warning-feedback'])
      })

      it('keeps the built-in error and success', () => {
        mount(fields)
        const control = container.querySelector('[data-test]')
        control.classList.add('is-invalid')
        expect(shown()).toEqual(['.invalid-feedback'])

        control.classList.replace('is-invalid', 'is-valid')
        expect(shown()).toEqual(['.valid-feedback'])
      })

      it('shows only the message of the state for a control marked with it that the browser finds valid', () => {
        const control = submitValid(fields)

        expect(control.matches(':user-valid')).toBeTrue()
        expect(shown()).toEqual(['.warning-feedback'])
      })
    })
  }

  for (const [name, fields, marked] of [
    ['a frame', LAYOUTS['after a frame'], '.form-control-group'],
    ['a floating label', LAYOUTS['after a floating label'], '.form-floating'],
    ['a frame holding a floating label', `<div class="form-control-group"><div class="form-floating"><input class="form-control" id="framed" placeholder="Name" data-test required><label for="framed">Name</label></div></div>${FEEDBACK}`, '.form-control-group']
  ]) {
    it(`shows only the message of the state for ${name} marked with it around a control the browser finds valid`, () => {
      const control = submitValid(fields, marked)

      expect(control.matches(':user-valid')).toBeTrue()
      expect(shown()).toEqual(['.warning-feedback'])
    })
  }

  it('shows only the message of the state after a combobox given the state that holds a value the browser finds valid', () => {
    const form = mount(`<label for="role">Role</label><button class="form-control combobox-toggle" type="button" id="role" data-coreui-name="role" data-coreui-validation-state="warning" data-coreui-value="admin"></button><div class="popup combobox-popup"><div class="list-box"><div class="list-box-options" role="listbox" aria-label="Role"><div class="list-box-option" data-coreui-value="admin">Admin</div><div class="list-box-option" data-coreui-value="editor">Editor</div></div></div></div>${FEEDBACK}`, 'data-coreui-validate="valid" novalidate')
    const toggle = container.querySelector('.combobox-toggle')
    const combobox = new Combobox(toggle)
    combobox.setValue('editor')
    form.requestSubmit()

    expect(container.querySelector('.combobox-select').matches(':user-valid')).toBeTrue()
    expect(toggle).toHaveClass('is-warning')
    expect(shown()).toEqual(['.warning-feedback'])

    combobox.dispose()
  })

  it('shows only the message of the state after a multi select given the state that holds a selection the browser finds valid', () => {
    const form = mount(`<select id="tech" name="tech" multiple required><option value="1" selected>Angular</option><option value="2">React</option></select>${FEEDBACK}`, 'data-coreui-validate="valid" novalidate')
    const multiSelect = new MultiSelect(container.querySelector('#tech'), { validationState: 'warning' })
    form.requestSubmit()

    expect(container.querySelector('select').matches(':user-valid')).toBeTrue()
    expect(container.querySelector('.multi-select')).toHaveClass('is-warning')
    expect(shown()).toEqual(['.warning-feedback'])

    multiSelect.dispose()
  })

  for (const [path, formAttributes, prepare] of [
    ['marked with the state', '', control => control.classList.add('is-warning')],
    ['marked with the state that the browser finds valid', 'data-coreui-validate="valid" novalidate', (control, form) => {
      makeValid(control)
      form.requestSubmit()
      control.classList.add('is-warning')
    }]
  ]) {
    it(`shows the border of a control in an input group ${path} on both shared edges`, () => {
      const form = mount(`<div class="input-group"><input class="form-control" id="before" aria-label="Before"><input class="form-control" id="field" aria-label="Field" data-test required><button class="btn btn-outline theme-secondary" id="after" type="button">Go</button></div>${FEEDBACK}`, formAttributes)
      const control = container.querySelector('#field')
      prepare(control, form)
      const rect = control.getBoundingClientRect()
      const y = rect.top + (rect.height / 2)

      expect([document.elementFromPoint(rect.left + 0.5, y).id, document.elementFromPoint(rect.right - 0.5, y).id]).toEqual(['field', 'field'])
    })
  }

  it('colours a control, a frame, an input group, a check, a radio and a switch marked with the state while the browser finds the value valid', () => {
    for (const [markup, framed = 'input'] of [
      ['<input class="form-control" id="t" required><label for="t">Name</label>'],
      ['<label for="g">Name</label><div class="form-control-group"><input class="form-control" id="g" required></div>', '.form-control-group'],
      ['<label for="i">Name</label><div class="input-group"><span class="input-group-text">@</span><input class="form-control" id="i" required></div>'],
      ['<input class="check" type="checkbox" id="c" required><label for="c">Agree</label>'],
      ['<input class="radio" type="radio" name="plan" id="r" required><label for="r">Basic</label>'],
      ['<input class="switch" type="checkbox" role="switch" id="s" required><label for="s">Subscribe</label>']
    ]) {
      const paint = () => [getComputedStyle(container.querySelector(framed)).borderTopColor, getComputedStyle(container.querySelector('label')).color]
      mount(`${markup}${FEEDBACK}`)
      makeValid(container.querySelector('input'))
      container.querySelector('input').classList.add('is-warning')
      const expected = paint()
      container.remove()

      const form = mount(`${markup}${FEEDBACK}`, 'data-coreui-validate="valid" novalidate')
      const control = container.querySelector('input')
      makeValid(control)
      form.requestSubmit()
      control.classList.add('is-warning')

      expect(control.matches(':user-valid'), markup).toBeTrue()
      expect(paint(), markup).toEqual(expected)

      container.remove()
    }
  })
})
