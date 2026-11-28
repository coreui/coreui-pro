/*!
 * A state the page gives from `$validation-states` stays the state the form
 * plugin shows: it adds no success next to it, and marks a value that blocks
 * the submit invalid.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import './fixtures/validation-states.scss'
// eslint-disable-next-line import/no-unassigned-import
import '../../src/form.js'

const FEEDBACK = '<div class="invalid-feedback">Error</div><div class="warning-feedback">Check this</div><div class="valid-feedback">Looks good!</div>'

let container

const submit = (fields, value) => {
  container = document.createElement('div')
  container.style.cssText = 'padding: 1rem; width: 420px;'
  container.innerHTML = `<form data-coreui-validate="valid" novalidate><div class="form-field">${fields}</div></form>`
  document.body.append(container)

  const form = container.querySelector('form')
  form.addEventListener('submit', event => event.preventDefault())
  const control = container.querySelector('input')
  control.value = value
  form.requestSubmit()

  return control
}

const shown = () => ['.invalid-feedback', '.warning-feedback', '.valid-feedback'].filter(selector => getComputedStyle(container.querySelector(selector)).display === 'block')

describe('a custom validation state in a form the plugin validates', () => {
  afterEach(() => {
    container?.remove()
  })

  it('shows only the message of the state for a control the page marked with it that holds a valid value', () => {
    const control = submit(`<input class="form-control is-warning" aria-label="Email" required>${FEEDBACK}`, 'a@b.co')

    expect(control.className).toBe('form-control is-warning')
    expect(shown()).toEqual(['.warning-feedback'])
  })

  it('shows the error for a control the page marked with the state that holds a value blocking the submit', () => {
    const control = submit(`<input class="form-control is-warning" aria-label="Email" required>${FEEDBACK}`, '')

    expect(control).toHaveClass('is-invalid')
    expect(control.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(control)
    expect(shown()).toContain('.invalid-feedback')
    expect(shown()).not.toContain('.valid-feedback')
  })

  it('shows only the message of the state after a frame the page marked with it around a valid value', () => {
    submit(`<div class="form-control-group is-warning"><input class="form-control" aria-label="Email" required></div>${FEEDBACK}`, 'a@b.co')

    expect(shown()).toEqual(['.warning-feedback'])
  })
})
