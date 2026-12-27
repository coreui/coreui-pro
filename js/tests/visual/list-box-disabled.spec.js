/*!
 * A disabled list box can still be scrolled, and its options and select all button take no pointer.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

import { userEvent } from 'vitest/browser'
// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import ListBox from '../../src/list-box.js'
import Transfer from '../../src/transfer.js'

describe('ListBox while disabled', () => {
  const options = Array.from({ length: 40 }, (_, index) => ({ value: String(index), label: `Option ${index}` }))
  let container

  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
  })

  afterEach(() => {
    container.remove()
  })

  const scroll = async list => {
    await userEvent.wheel(list, { delta: { y: 100 } })
    await expect.poll(() => list.scrollTop).toBeGreaterThan(0)
  }

  it('should scroll with the wheel and keep the options out of reach of the pointer', async () => {
    container.innerHTML = '<div class="list-box"><div class="list-box-options" style="max-height: 200px; overflow-y: auto" aria-label="Options"></div></div>'
    const listBox = new ListBox(container.firstElementChild, {
      disabled: true,
      options: [{ label: 'Section', options }],
      sectionsSelectable: true,
      selectionMode: 'multiple'
    })
    const list = container.querySelector('.list-box-options')

    await scroll(list)

    for (const element of list.querySelectorAll('.list-box-option, .list-box-section-label')) {
      expect(getComputedStyle(element).pointerEvents).toEqual('none')
    }

    const { height, left, top } = list.getBoundingClientRect()
    expect(document.elementFromPoint(left + 40, top + (height / 2))).toBe(list)
    listBox.dispose()
  })

  it('should scroll the lists of a disabled transfer', async () => {
    container.innerHTML = [
      '<div class="transfer">',
      '<div class="transfer-list" data-coreui-transfer-list="source"><div class="list-box"><div class="list-box-options" aria-label="Source"></div></div></div>',
      '<div class="transfer-list" data-coreui-transfer-list="target"><div class="list-box"><div class="list-box-options" aria-label="Target"></div></div></div>',
      '</div>'
    ].join('')
    const transfer = new Transfer(container.firstElementChild, { disabled: true, options })

    await scroll(container.querySelector('.list-box-options'))
    transfer.dispose()
  })

  for (const [state, selected] of [['nothing', []], ['every option', options.map(option => option.value)]]) {
    it(`should draw the select all button as disabled and keep it out of reach of the pointer with ${state} selected`, () => {
      container.innerHTML = [
        '<div class="list-box">',
        '<div class="list-box-header"><button type="button" class="list-box-select-all" data-coreui-select-all>Select all</button></div>',
        '<div class="list-box-options" aria-label="Options"></div>',
        '</div>'
      ].join('')
      const listBox = new ListBox(container.firstElementChild, {
        disabled: true,
        options,
        selected,
        selectionMode: 'multiple'
      })
      const button = container.querySelector('.list-box-select-all')
      const { height, left, top } = button.getBoundingClientRect()

      expect(button.disabled).toBe(true)
      expect(button.classList.contains('selected')).toBe(selected.length > 0)
      expect(document.elementFromPoint(left + 20, top + (height / 2))).not.toBe(button)
      expect(getComputedStyle(button).color).toEqual(getComputedStyle(container.querySelector('.list-box-options')).color)
      expect(getComputedStyle(button).backgroundColor).toEqual('rgba(0, 0, 0, 0)')
      listBox.dispose()
    })
  }
})
