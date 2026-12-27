/*!
 * The legend of a form group is spaced like its label. Safari takes a legend out
 * of the grid of its fieldset, so the space cannot come from the grid gap.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const FIELD = '<div class="form-field"><input type="checkbox" class="check" id="field"><label for="field">Field</label></div>'

const mount = html => {
  container = document.createElement('div')
  container.style.width = '320px'
  container.innerHTML = html
  document.body.append(container)

  return container.querySelector('[data-title]')
}

const space = title => container.querySelector('.form-field').getBoundingClientRect().top - title.getBoundingClientRect().bottom

afterEach(() => container?.remove())

describe('form group legend', () => {
  for (const legend of ['<legend data-title>Title</legend>', '<legend class="form-label" data-title>Title</legend>']) {
    it(`should space ${legend.replace(' data-title', '')} like a label, without the grid gap`, () => {
      const label = mount(`<div class="form-group"><div class="form-label" data-title>Title</div>${FIELD}</div>`)
      const expected = space(label)
      container.remove()

      const title = mount(`<fieldset class="form-group">${legend}${FIELD}</fieldset>`)
      const style = getComputedStyle(title)

      expect(space(title)).toBeCloseTo(expected, 1)
      expect(style.float).toBe('none')
      expect(Number.parseFloat(style.marginBottom)).toBeCloseTo(expected, 1)
      expect(title.getBoundingClientRect().width).toBeLessThan(160)
    })
  }

  it('should follow the gap token of the group', () => {
    const title = mount(`<fieldset class="form-group" style="--cui-form-group-gap: 20px"><legend data-title>Title</legend>${FIELD}</fieldset>`)

    expect(space(title)).toBeCloseTo(20, 1)
  })
})
