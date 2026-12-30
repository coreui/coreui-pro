/*!
 * A toggle button keeps its input inside the `.btn-check` label, so its message
 * follows the label or sits in the `.form-field` around the buttons, never next
 * to the input. Only a real browser with the stylesheet can tell whether it shows.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Form from '../../src/form.js'

const FEEDBACK = '<div class="valid-feedback">Good</div><div class="invalid-feedback">Pick one</div>'

let container

const button = (attributes = 'required') => `<label class="btn-outline theme-primary btn-check"><input type="radio" name="size" value="s" autocomplete="off" ${attributes}>S</label>`
const layouts = {
  'after the label': attributes => `<div>${button(attributes)}${button(attributes)}${FEEDBACK}</div>`,
  'in the form field around a button group': attributes => `<div class="form-field"><div class="btn-group" role="group" aria-label="Size">${button(attributes)}${button(attributes)}</div>${FEEDBACK}</div>`
}

const mount = (html, attributes = '') => {
  container = document.createElement('div')
  container.innerHTML = `<form ${attributes}>${html}<button type="submit">Save</button></form>`
  document.body.append(container)

  const form = container.querySelector('form')
  form.addEventListener('submit', event => event.preventDefault())

  return form
}

const shown = () => [...container.querySelectorAll('.valid-feedback, .invalid-feedback')]
  .filter(feedback => getComputedStyle(feedback).display !== 'none')
  .map(feedback => feedback.textContent)

afterEach(() => container?.remove())

describe('toggle button validation', () => {
  for (const [place, layout] of Object.entries(layouts)) {
    describe(`message ${place}`, () => {
      it('stays hidden until a validation runs', () => {
        mount(layout(), 'data-coreui-validate novalidate')

        expect(shown()).toEqual([])
      })

      it('shows for a state class the page sets', () => {
        mount(layout('class="is-invalid"'))
        expect(shown()).toEqual(['Pick one'])
        container.remove()

        mount(layout('class="is-valid"'))
        expect(shown()).toEqual(['Good'])
      })

      it('shows after a refused submit, describes the buttons and goes once one is picked', () => {
        const form = mount(layout(), 'data-coreui-validate="valid" novalidate')
        const plugin = new Form(form)
        const inputs = [...form.querySelectorAll('input')]
        form.querySelector('[type="submit"]').click()

        expect(shown()).toEqual(['Pick one'])
        expect(inputs.map(input => input.getAttribute('aria-describedby'))).toEqual(inputs.map(() => form.querySelector('.invalid-feedback').id))

        inputs[0].click()

        expect(shown()).toEqual(['Good'])
        expect(inputs.some(input => input.hasAttribute('aria-describedby'))).toBeFalse()
        plugin.dispose()
      })

      it('shows from the state the browser reports without the form plugin', () => {
        const form = mount(layout(), 'data-coreui-validate="valid"')
        form.querySelector('[type="submit"]').click()

        expect(shown()).toEqual(['Pick one'])

        form.querySelector('input').click()

        expect(shown()).toEqual(['Good'])
      })
    })
  }

  it('shows only the error while one checkbox of a group is invalid', () => {
    const form = mount(`<div class="form-field"><div class="btn-group" role="group" aria-label="Topics"><label class="btn-outline btn-check"><input type="checkbox" name="news" required>News</label><label class="btn-outline btn-check"><input type="checkbox" name="offers">Offers</label></div>${FEEDBACK}</div>`, 'data-coreui-validate="valid" novalidate')
    const plugin = new Form(form)
    form.querySelector('[type="submit"]').click()

    expect(shown()).toEqual(['Pick one'])

    form.querySelector('input').click()

    expect(shown()).toEqual(['Good'])
    plugin.dispose()
  })

  it('leaves the message of another button alone', () => {
    mount(`<div class="form-field">${button('class="is-invalid"')}${FEEDBACK}</div><div class="form-field"><label class="btn-outline btn-check"><input type="checkbox" name="other">Other</label>${FEEDBACK}</div>`)

    expect(shown()).toEqual(['Pick one'])
  })
})
