/*!
 * The focus ring of a field in an input group lies above the next field. Only a
 * real browser with the stylesheet can tell, which is why this lives in the
 * visual suite.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import DateInput from '../../src/date-input.js'

let container

const mount = (field, next = '<input class="form-control" value="USD" aria-label="Unit">') => {
  container = document.createElement('div')
  container.innerHTML = `<div class="input-group">${field}${next}</div>`
  document.body.append(container)

  return container.querySelector('.input-group').children
}

const zIndex = element => Number.parseInt(getComputedStyle(element).zIndex, 10) || 0

afterEach(() => container?.remove())

describe('input group focus ring', () => {
  it('should lift a date field above the next field while one of its sections has focus', () => {
    const [field, next] = mount('<div></div>')
    const dateInput = new DateInput(field, { locale: 'en-US' })
    field.querySelector('[role="spinbutton"]').focus()

    expect(field.classList.contains('form-control')).toBe(true)
    expect(zIndex(field)).toBeGreaterThan(zIndex(next))

    next.focus()

    expect(zIndex(next)).toBeGreaterThan(zIndex(field))
    dateInput.dispose()
  })

  it.each(['is-invalid', 'is-valid'])('should lift a date field with .%s above an invalid date field after it', state => {
    const [field, next] = mount('<div></div>', '<div></div>')
    const dateInputs = [field, next].map(element => new DateInput(element, { locale: 'en-US' }))
    field.classList.add(state)
    next.classList.add('is-invalid')

    expect(zIndex(next)).toBeGreaterThan(0)

    field.querySelector('[role="spinbutton"]').focus()

    expect(zIndex(field)).toBeGreaterThan(zIndex(next))

    for (const dateInput of dateInputs) {
      dateInput.dispose()
    }
  })

  it('should lift a plain field above the next field while it has focus', () => {
    const [field, next] = mount('<input class="form-control" aria-label="Amount">')
    field.focus()

    expect(zIndex(field)).toBeGreaterThan(zIndex(next))
  })
})
