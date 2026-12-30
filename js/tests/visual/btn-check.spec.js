/*!
 * The input of a toggle button lies transparent over the whole button, so what a
 * page attaches to the input gets the pointer and the box of the button.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

import { userEvent } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const mount = html => {
  container = document.createElement('div')
  container.style.padding = '50px'
  container.innerHTML = html
  document.body.append(container)

  return [...container.querySelectorAll('input')]
}

const elementAtCentre = element => {
  const { left, top, width, height } = element.getBoundingClientRect()

  return document.elementFromPoint(left + (width / 2), top + (height / 2))
}

const box = element => {
  const { left, top, width, height } = element.getBoundingClientRect()

  return [left, top, width, height].map(value => Math.round(value))
}

const paddingBox = element => {
  const { left, top } = element.getBoundingClientRect()

  return [left + element.clientLeft, top + element.clientTop, element.clientWidth, element.clientHeight].map(value => Math.round(value))
}

afterEach(() => container?.remove())

describe('toggle button input', () => {
  it('should cover the whole button and take the pointer', () => {
    const inputs = mount(`<label class="btn-solid theme-primary btn-check"><input type="checkbox">Bold</label>
      <label class="btn-solid btn-check d-block text-start">Text first<input type="checkbox"></label>
      <div class="btn-group">
        <label class="btn-outline btn-check"><input type="radio" name="align">Left</label>
        <label class="btn-outline btn-check"><input type="radio" name="align">Centered</label>
      </div>`)

    for (const input of inputs) {
      expect(box(input)).toEqual(paddingBox(input.parentElement))
      expect(elementAtCentre(input.parentElement)).toBe(input)
    }
  })

  it('should show the button through and keep its cursor', () => {
    const [input] = mount('<label class="btn-solid theme-primary btn-check"><input type="checkbox">Bold</label>')

    expect(getComputedStyle(input).opacity).toBe('0')
    expect(getComputedStyle(input).cursor).toBe(getComputedStyle(input.parentElement).cursor)
  })

  it('should follow the rounded corners of the button', () => {
    const [input] = mount('<label class="btn-solid btn-check rounded-pill"><input type="checkbox">Bold</label>')
    const { left, top } = input.parentElement.getBoundingClientRect()

    expect(elementAtCentre(input.parentElement)).toBe(input)
    expect(document.elementFromPoint(left + 2, top + 2)).toBe(container)
  })

  it.each(['', 'checked'])('should draw the focus ring around the button of a toggle (%s)', async checked => {
    const [input] = mount(`<label class="btn-solid btn-check"><input type="checkbox" ${checked}>Bold</label>`)

    expect(getComputedStyle(input.parentElement).outlineStyle).toBe('none')

    await userEvent.keyboard('{Tab}')

    expect(document.activeElement).toBe(input)
    expect(getComputedStyle(input.parentElement).outlineStyle).toBe('solid')
  })

  it('should not take the pointer when the toggle is disabled', () => {
    const inputs = mount(`<label class="btn-solid btn-check"><input type="checkbox" disabled>Input</label>
      <fieldset disabled><label class="btn-solid btn-check"><input type="checkbox">Fieldset</label></fieldset>
      <label class="btn-solid btn-check disabled"><input type="checkbox">Class</label>`)

    for (const input of inputs) {
      const hit = elementAtCentre(input.parentElement)

      expect(input.parentElement.contains(hit)).toBeFalse()
    }
  })
})
