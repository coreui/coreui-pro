/*!
 * The classes the React and Vue Smart Table render lay out the same as the
 * utilities they replace. Only a browser with the stylesheet can tell.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'

let container

const mount = (html, dir = 'ltr') => {
  container = document.createElement('div')
  container.style.cssText = 'width: 600px;'
  container.dir = dir
  container.innerHTML = html
  document.body.append(container)
}

const style = selector => getComputedStyle(container.querySelector(selector))
const pick = (selector, properties) => Object.fromEntries(properties.map(property => [property, style(selector)[property]]))

afterEach(() => container?.remove())

describe('smart table', () => {
  it('should space the toolbar and the filter like the margin utilities', () => {
    mount(`<div class="row smart-table-toolbar" id="toolbar"></div><div class="row my-3" id="toolbar-utility"></div>
      <div class="row smart-table-filter" id="filter"></div><div class="row mb-3" id="filter-utility"></div>`)

    const margins = ['marginTop', 'marginBottom', 'marginLeft', 'marginRight']
    expect(pick('#toolbar', margins)).toEqual(pick('#toolbar-utility', margins))
    expect(style('#toolbar').marginTop).not.toBe('0px')
    expect(pick('#filter', margins)).toEqual(pick('#filter-utility', margins))
    expect(style('#filter').marginBottom).not.toBe('0px')
  })

  it('should make the content a containing block for the loading cover', () => {
    mount('<div class="smart-table-content" id="content"></div>')

    expect(style('#content').position).toBe('relative')
  })

  for (const dir of ['ltr', 'rtl']) {
    it(`should keep the items per page column at the inline end of a wrapped footer in ${dir}`, () => {
      mount(`<div class="row"><div class="col"><div style="width: 700px; height: 24px"></div></div>
        <div class="col-auto smart-table-items-per-page" id="end"><span style="display: inline-block; width: 100px"></span></div></div>`, dir)

      const row = container.querySelector('.row').getBoundingClientRect()
      const end = container.querySelector('#end').getBoundingClientRect()
      expect(end.top).toBeGreaterThan(row.top)
      expect(dir === 'ltr' ? row.right - end.right : end.left - row.left).toBeLessThan(1)
    })
  }

  for (const dir of ['ltr', 'rtl']) {
    it(`should float the sort icon to the inline end in ${dir}`, () => {
      mount(`<span class="smart-table-sort-icon" id="icon">↑</span><span class="float-end me-1" id="icon-utility"></span>
        <span class="smart-table-sort-icon smart-table-sort-icon-neutral" id="neutral"></span>`, dir)

      const properties = ['float', 'marginLeft', 'marginRight']
      expect(pick('#icon', properties)).toEqual(pick('#icon-utility', properties))
      const box = container.getBoundingClientRect()
      const icon = container.querySelector('#icon').getBoundingClientRect()
      expect(dir === 'ltr' ? box.right - icon.right : icon.left - box.left).toBeLessThan(10)
      expect(style('#neutral').opacity).toBe('0.25')
    })
  }

  for (const table of ['table', 'table table-bordered']) {
    it(`should drop the padding and borders of the details cells in .${table.replaceAll(' ', '.')}`, () => {
      mount(`<table class="${table}"><tbody>
        <tr><td id="cell">Item</td></tr>
        <tr><td class="smart-table-details-spacer" id="spacer"></td></tr>
        <tr><td class="smart-table-details" id="details">Details</td></tr>
      </tbody></table>`)

      expect(style('#cell').paddingTop).not.toBe('0px')
      expect(style('#spacer').paddingTop).toBe('0px')
      expect(style('#spacer').paddingLeft).toBe('0px')
      expect(style('#spacer').borderBottomWidth).toBe('0px')
      expect(style('#details').paddingTop).toBe('0px')
      expect(style('#details').paddingLeft).toBe('0px')
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        expect(style('#details')[`border${side}Width`]).toBe('0px')
      }
    })
  }
})
